from __future__ import annotations

from datetime import datetime
from typing import Any

import numpy as np
from fastapi import APIRouter, HTTPException, Query
from sklearn.cluster import DBSCAN
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.constants import CATEGORY_COLORS, CATEGORY_LABELS, CATEGORIES, STATUS_LABELS, STATUSES
from app.deps import DbSession
from app.models import Location, Report
from app.schemas import MapCluster, MapMarker, MapResponse
from app.utils.geo import centroid, haversine_meters

router = APIRouter(prefix="/map", tags=["map"])


def _parse_date(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).replace(tzinfo=None)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="Date filter must be ISO formatted") from exc


def _cluster(markers: list[MapMarker], radius_m: float = 300.0) -> list[MapCluster]:
    if len(markers) < 2:
        return []
    distances = np.zeros((len(markers), len(markers)), dtype=float)
    for i, first in enumerate(markers):
        for j in range(i + 1, len(markers)):
            second = markers[j]
            distance = haversine_meters(
                first.latitude, first.longitude, second.latitude, second.longitude
            )
            distances[i, j] = distances[j, i] = distance
    labels = DBSCAN(eps=radius_m, min_samples=2, metric="precomputed").fit_predict(distances)
    buckets: dict[int, list[int]] = {}
    for index, label in enumerate(labels):
        if label != -1:
            buckets.setdefault(int(label), []).append(index)

    clusters: list[MapCluster] = []
    for members in buckets.values():
        lat, lng = centroid([(markers[i].latitude, markers[i].longitude) for i in members])
        categories: dict[str, int] = {}
        for index in members:
            category = markers[index].category
            categories[category] = categories.get(category, 0) + 1
        clusters.append(
            MapCluster(
                latitude=round(lat, 6),
                longitude=round(lng, 6),
                count=len(members),
                categories=categories,
                report_ids=[markers[index].id for index in members],
            )
        )
    clusters.sort(key=lambda item: item.count, reverse=True)
    return clusters[:12]


@router.get("/reports", response_model=MapResponse)
def map_reports(
    db: DbSession,
    category: str | None = Query(None),
    report_status: str | None = Query(None, alias="status"),
    date_from: str | None = Query(None),
    date_to: str | None = Query(None),
    district: str | None = Query(None),
    limit: int = Query(1000, ge=1, le=2000),
) -> MapResponse:
    """Public, privacy-conscious map markers. Citizen identity is never exposed."""
    filters = []
    if category:
        filters.append(Report.category == category)
    if report_status:
        filters.append(Report.status == report_status)
    start, end = _parse_date(date_from), _parse_date(date_to)
    if start:
        filters.append(Report.created_at >= start)
    if end:
        filters.append(Report.created_at <= end)
    if district:
        filters.append(Location.district.ilike(f"%{district}%"))

    rows = db.execute(
        select(Report, Location)
        .join(Location, Report.location_id == Location.id)
        .where(*filters)
        .order_by(Report.created_at.desc())
        .limit(limit)
    ).all()

    markers = [
        MapMarker(
            id=report.id,
            reference=report.reference,
            title=report.title,
            category=report.category,
            status=report.status,
            latitude=location.latitude,
            longitude=location.longitude,
            district=location.district,
            is_demo_data=report.is_demo_data,
            created_at=report.created_at,
        )
        for report, location in rows
    ]
    return MapResponse(
        markers=markers,
        clusters=_cluster(markers),
        total=len(markers),
        demo_data_present=any(marker.is_demo_data for marker in markers),
    )


@router.get("/reports/{report_id}", response_model=dict[str, Any])
def public_report_detail(report_id: str, db: DbSession) -> dict[str, Any]:
    """Sanitised public details for a map marker (no citizen data)."""
    result = db.execute(
        select(Report, Location).join(Location, Report.location_id == Location.id).where(Report.id == report_id)
    ).first()
    if not result:
        raise HTTPException(status_code=404, detail="Report not found")
    report, location = result
    return {
        "reference": report.reference,
        "title": report.title,
        "category": report.category,
        "category_label": CATEGORY_LABELS.get(report.category, report.category),
        "status": report.status,
        "created_at": report.created_at.isoformat() + "Z",
        "area": location.district or location.city,
        "latitude": location.latitude,
        "longitude": location.longitude,
        "is_demo_data": report.is_demo_data,
        "resolution_notes": report.resolution_notes if report.status == "resolved" else None,
    }


@router.get("/config")
def map_config() -> dict[str, Any]:
    return {
        "categories": [
            {"key": key, "label": CATEGORY_LABELS[key], "color": CATEGORY_COLORS[key]}
            for key in CATEGORIES
        ],
        "statuses": [
            {"key": key, "label": STATUS_LABELS[key]} for key in STATUSES
        ],
        "tile_url": "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        "attribution": "© OpenStreetMap contributors",
        "default_center": [77.2090, 28.6139],
        "default_zoom": 11,
    }
