from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.constants import CATEGORY_LABELS, STATUS_LABELS
from app.models import Location, PredictionResult, Report, utcnow
from app.services.duplicate import build_duplicate_groups, cluster_reports

MODEL_TREND = "linear-trend-seasonal-v1"
MODEL_RISK = "random-forest-weekly-risk-v1"
MODEL_HOTSPOT = "dbscan-haversine-v1"


def _frame(db: Session) -> pd.DataFrame:
    rows = db.execute(
        select(
            Report.id,
            Report.reference,
            Report.title,
            Report.description,
            Report.category,
            Report.status,
            Report.priority,
            Report.created_at,
            Report.resolved_at,
            Report.is_demo_data,
            Location.district,
            Location.city,
            Location.latitude,
            Location.longitude,
        ).join(Location, Report.location_id == Location.id)
    ).all()
    columns = [
        "id", "reference", "title", "description", "category", "status", "priority",
        "created_at", "resolved_at", "is_demo_data", "district", "city", "latitude", "longitude",
    ]
    frame = pd.DataFrame(rows, columns=columns)
    if frame.empty:
        return frame
    frame["created_at"] = pd.to_datetime(frame["created_at"])
    frame["resolved_at"] = pd.to_datetime(frame["resolved_at"])
    frame["period"] = frame["created_at"].dt.to_period("M").astype(str)
    frame["area"] = frame["district"].fillna(frame["city"]).fillna("Unknown")
    return frame


def _count_points(series: pd.Series, labels: dict[str, str] | None = None) -> list[dict[str, Any]]:
    counts = series.fillna("Unknown").value_counts()
    return [
        {"key": str(key), "label": (labels or {}).get(str(key), str(key)), "count": int(value)}
        for key, value in counts.items()
    ]


def _monthly_series(frame: pd.DataFrame) -> pd.Series:
    if frame.empty:
        return pd.Series(dtype=int)
    return frame.groupby("period").size().sort_index()


def forecast_series(series: pd.Series, months: int) -> list[dict[str, Any]]:
    """Trend + month-of-year adjustment forecast with an explicit confidence estimate."""
    if months <= 0:
        return []
    if len(series) == 0:
        start = pd.Timestamp.now().to_period("M")
        return [
            {
                "period": str(start + i),
                "count": 0,
                "predicted": True,
                "confidence": 0.05,
            }
            for i in range(1, months + 1)
        ]

    values = series.astype(float).to_numpy()
    x = np.arange(len(values), dtype=float)
    if len(values) >= 3:
        model = LinearRegression().fit(x.reshape(-1, 1), values)
        fitted = model.predict(x.reshape(-1, 1))
        score = float(r2_score(values, fitted)) if len(values) > 2 else 0.0
    else:
        model = LinearRegression()
        constant = float(np.mean(values))
        fitted = np.full(len(values), constant)
        score = 0.0
        model.coef_ = np.array([0.0])
        model.intercept_ = constant

    residuals = values - fitted
    month_effects: dict[int, float] = {}
    for timestamp, residual in zip(series.index, residuals):
        month = pd.Period(timestamp).month
        month_effects.setdefault(month, []).append(float(residual))
    month_effects = {key: float(np.mean(items)) for key, items in month_effects.items()}

    confidence = float(np.clip(max(score, 0.0), 0.05, 0.9))
    last_period = pd.Period(series.index[-1])
    predictions: list[dict[str, Any]] = []
    for step in range(1, months + 1):
        period = last_period + step
        trend = float(model.intercept_ + model.coef_[0] * (len(values) - 1 + step))
        seasonal = month_effects.get(period.month, 0.0)
        prediction = max(0, int(round(trend + seasonal)))
        predictions.append(
            {
                "period": str(period),
                "count": prediction,
                "predicted": True,
                "confidence": round(confidence, 3),
            }
        )
    return predictions


def _weekly_risk_model(frame: pd.DataFrame) -> dict[str, Any]:
    """Train a Random Forest to flag unusually busy weeks; returns risk probability."""
    if frame.empty:
        return {"model": MODEL_RISK, "probability": None, "trained_samples": 0}
    weekly = (
        frame.set_index("created_at")
        .resample("W")
        .size()
        .rename("count")
        .to_frame()
    )
    if len(weekly) < 10:
        return {"model": MODEL_RISK, "probability": None, "trained_samples": len(weekly)}

    weekly["lag1"] = weekly["count"].shift(1).fillna(weekly["count"].mean())
    weekly["lag2"] = weekly["count"].shift(2).fillna(weekly["count"].mean())
    weekly["rolling"] = weekly["count"].shift(1).rolling(3, min_periods=1).mean().fillna(0)
    weekly["week"] = np.arange(len(weekly))
    threshold = weekly["count"].mean() + weekly["count"].std(ddof=0)
    weekly["high"] = (weekly["count"] > threshold).astype(int)
    if weekly["high"].nunique() < 2:
        return {"model": MODEL_RISK, "probability": None, "trained_samples": len(weekly)}

    features = ["lag1", "lag2", "rolling", "week"]
    classifier = RandomForestClassifier(
        n_estimators=80, min_samples_leaf=2, random_state=42, class_weight="balanced"
    )
    classifier.fit(weekly[features], weekly["high"])
    next_row = pd.DataFrame(
        [
            {
                "lag1": weekly["count"].iloc[-1],
                "lag2": weekly["count"].iloc[-2],
                "rolling": weekly["count"].iloc[-3:].mean(),
                "week": len(weekly),
            }
        ]
    )
    probability = float(classifier.predict_proba(next_row)[0][list(classifier.classes_).index(1)])
    return {
        "model": MODEL_RISK,
        "probability": round(probability, 3),
        "trained_samples": int(len(weekly)),
        "feature_importance": dict(zip(features, [round(float(v), 3) for v in classifier.feature_importances_])),
    }


def generate_predictions(db: Session) -> list[PredictionResult]:
    """Train forecasting models on current DB records and persist their outputs."""
    frame = _frame(db)
    generated_at = utcnow()
    monthly = _monthly_series(frame)
    horizon = max(1, settings.forecast_months)
    overall_forecast = forecast_series(monthly, 1)
    risk = _weekly_risk_model(frame)
    demo_based = bool(len(frame) > 0 and frame["is_demo_data"].all())
    records: list[PredictionResult] = []

    records.append(
        PredictionResult(
            scope="city",
            key="all_categories",
            predicted_count=overall_forecast[0]["count"] if overall_forecast else 0,
            confidence=overall_forecast[0]["confidence"] if overall_forecast else 0.05,
            horizon_months=1,
            model_name=MODEL_TREND,
            training_samples=int(len(monthly)),
            notes="Forecast, not a confirmed future event. Based on historical report counts.",
            is_demo_based=demo_based,
            payload={"forecast": forecast_series(monthly, horizon), "risk": risk},
            generated_at=generated_at,
        )
    )

    for category in sorted(frame["category"].unique()) if not frame.empty else []:
        category_series = _monthly_series(frame[frame["category"] == category])
        forecast = forecast_series(category_series, 1)
        records.append(
            PredictionResult(
                scope="category",
                key=str(category),
                predicted_count=forecast[0]["count"] if forecast else 0,
                confidence=forecast[0]["confidence"] if forecast else 0.05,
                horizon_months=1,
                model_name=MODEL_TREND,
                training_samples=int(len(category_series)),
                notes="Indicative forecast from historical counts; verify with field data.",
                is_demo_based=demo_based,
                payload={"forecast": forecast_series(category_series, horizon)},
                generated_at=generated_at,
            )
        )

    for area, count in (frame["area"].value_counts().head(5).items() if not frame.empty else []):
        area_series = _monthly_series(frame[frame["area"] == area])
        forecast = forecast_series(area_series, 1)
        records.append(
            PredictionResult(
                scope="area",
                key=str(area),
                predicted_count=forecast[0]["count"] if forecast else 0,
                confidence=forecast[0]["confidence"] if forecast else 0.05,
                horizon_months=1,
                model_name=MODEL_TREND,
                training_samples=int(len(area_series)),
                notes="Area-level forecast for proactive attention; not a verified problem.",
                is_demo_based=demo_based,
                payload={"forecast": forecast_series(area_series, horizon)},
                generated_at=generated_at,
            )
        )

    db.add_all(records)
    db.commit()
    return records


def compute_analytics(db: Session) -> dict[str, Any]:
    """Aggregate real database records into dashboard-ready analytics."""
    frame = _frame(db)
    monthly = _monthly_series(frame)
    horizon = max(1, settings.forecast_months)
    forecasts = forecast_series(monthly, horizon)
    duplicate_groups = build_duplicate_groups(db)
    hotspots = cluster_reports(db)
    risk = _weekly_risk_model(frame)

    if frame.empty:
        summary = {
            "total_reports": 0,
            "submitted": 0, "under_review": 0, "verified": 0,
            "in_progress": 0, "resolved": 0, "rejected": 0,
            "demo_data_count": 0, "real_data_count": 0,
            "avg_resolution_hours": None,
            "duplicate_groups": 0,
        }
    else:
        status_counts = frame["status"].value_counts().to_dict()
        resolution_times = (
            (frame["resolved_at"] - frame["created_at"]).dropna().dt.total_seconds() / 3600
        )
        summary = {
            "total_reports": int(len(frame)),
            **{
                status: int(status_counts.get(status, 0))
                for status in ("submitted", "under_review", "verified", "in_progress", "resolved", "rejected")
            },
            "demo_data_count": int(frame["is_demo_data"].sum()),
            "real_data_count": int((~frame["is_demo_data"]).sum()),
            "avg_resolution_hours": round(float(resolution_times.mean()), 1) if len(resolution_times) else None,
            "duplicate_groups": len(duplicate_groups),
        }

    stored_predictions = list(
        db.scalars(select(PredictionResult).order_by(PredictionResult.generated_at.desc()).limit(20)).all()
    )
    caveats = [
        "Forecasts are statistical estimates, not verified future events.",
        "Confidence values reflect historical fit and are lower when little data is available.",
    ]
    if summary["demo_data_count"] > 0:
        caveats.append(
            f"{summary['demo_data_count']} demonstration records are included and clearly flagged as synthetic data."
        )
    if risk.get("probability") is not None:
        caveats.append(
            f"Weekly high-volume risk model probability: {risk['probability']:.0%} (Random Forest, {risk['trained_samples']} weeks)."
        )

    return {
        "summary": summary,
        "by_category": _count_points(frame["category"] if not frame.empty else pd.Series(dtype=str), CATEGORY_LABELS),
        "by_status": _count_points(frame["status"] if not frame.empty else pd.Series(dtype=str), STATUS_LABELS),
        "by_district": _count_points(frame["area"] if not frame.empty else pd.Series(dtype=str)),
        "monthly": [
            {"period": str(period), "count": int(value), "predicted": False, "confidence": None}
            for period, value in monthly.items()
        ],
        "forecasts": forecasts,
        "hotspots": hotspots,
        "duplicate_groups": duplicate_groups,
        "predictions": [
            {
                "id": item.id,
                "scope": item.scope,
                "key": item.key,
                "predicted_count": item.predicted_count,
                "confidence": item.confidence,
                "horizon_months": item.horizon_months,
                "model_name": item.model_name,
                "training_samples": item.training_samples,
                "generated_at": item.generated_at.isoformat() + "Z",
                "is_demo_based": item.is_demo_based,
                "notes": item.notes,
            }
            for item in stored_predictions
        ],
        "caveats": caveats,
        "generated_at": datetime.now(timezone.utc).replace(tzinfo=None),
    }
