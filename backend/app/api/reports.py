from __future__ import annotations

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile, status
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.crud import generate_reference, serialize_report, serialize_summary
from app.deps import AdminUser, CurrentUser, DbSession
from app.models import AiAnalysis, Location, Report, ReportImage, ReportStatusHistory, utcnow
from app.schemas import (
    AiCorrectionRequest,
    MessageResponse,
    PaginatedReports,
    ReportCreate,
    ReportOut,
    ResolutionRequest,
    StatusUpdateRequest,
)
from app.services import image_analysis, nlp
from app.services.duplicate import find_similar_reports
from app.services.notifications import create_notification, notify_admins_new_report, notify_status_change
from app.services.storage import save_upload

router = APIRouter(prefix="/reports", tags=["reports"])

MAX_PHOTOS = 5


def _parse_occurred_at(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).replace(tzinfo=None)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="occurred_at must be an ISO datetime") from exc


@router.post("", response_model=ReportOut, status_code=status.HTTP_201_CREATED)
async def create_report(
    title: Annotated[str, Form(min_length=5, max_length=180)],
    description: Annotated[str, Form(min_length=10, max_length=5000)],
    category: Annotated[str, Form()],
    latitude: Annotated[float, Form(ge=-90, le=90)],
    longitude: Annotated[float, Form(ge=-180, le=180)],
    address: Annotated[str | None, Form(max_length=300)] = None,
    city: Annotated[str, Form(max_length=120)] = "Sample City",
    district: Annotated[str | None, Form(max_length=120)] = None,
    landmark: Annotated[str | None, Form(max_length=180)] = None,
    occurred_at: Annotated[str | None, Form()] = None,
    gps_used: Annotated[bool, Form()] = False,
    files: Annotated[list[UploadFile], File()] = [],  # noqa: B006
    db: DbSession = None,
    current_user: CurrentUser = None,
) -> ReportOut:
    try:
        payload = ReportCreate(
            title=title,
            description=description,
            category=category,
            latitude=latitude,
            longitude=longitude,
            address=address,
            city=city,
            district=district,
            landmark=landmark,
            occurred_at=_parse_occurred_at(occurred_at),
            gps_used=gps_used,
        )
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail=exc.errors(include_url=False)) from exc

    if len(files) > MAX_PHOTOS:
        raise HTTPException(status_code=400, detail=f"Maximum {MAX_PHOTOS} photographs per report")

    location = Location(
        latitude=payload.latitude,
        longitude=payload.longitude,
        address=payload.address,
        city=payload.city,
        district=payload.district,
        landmark=payload.landmark,
    )
    report = Report(
        reference=generate_reference(db),
        title=payload.title,
        description=payload.description,
        category=payload.category,
        status="submitted",
        priority="medium",
        citizen_id=current_user.id,
        location=location,
        occurred_at=payload.occurred_at or utcnow(),
        is_demo_data=False,
    )
    db.add(report)
    db.flush()

    db.add(
        ReportStatusHistory(
            report_id=report.id,
            from_status=None,
            to_status="submitted",
            changed_by=current_user.id,
            note="Report submitted by citizen",
        )
    )

    saved_files: list[dict] = []
    for upload in files:
        saved = await save_upload(upload)
        saved_files.append(saved)
        db.add(ReportImage(report_id=report.id, **{k: v for k, v in saved.items() if k != "url"}))

    nlp_result = nlp.analyze_text(payload.title, payload.description)
    db.add(
        AiAnalysis(
            report_id=report.id,
            analysis_type="nlp",
            model_name=nlp_result["model_name"],
            model_mode=nlp_result["model_mode"],
            analyzed_text=f"{payload.title}. {payload.description}",
            predicted_category=nlp_result["predicted_category"],
            confidence=nlp_result["confidence"],
            keywords=nlp_result["keywords"],
            summary=nlp_result["summary"],
            urgency_score=nlp_result["urgency_score"],
            raw_result=nlp_result,
        )
    )

    from pathlib import Path

    from app.config import settings

    for saved in saved_files:
        stored = saved["file_path"]
        try:
            result = image_analysis.analyze_image(str(settings.upload_path / Path(stored).name))
        except RuntimeError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Image analysis model unavailable: {exc}",
            ) from exc
        db.add(
            AiAnalysis(
                report_id=report.id,
                analysis_type="image",
                model_name=result["model_name"],
                model_mode=result["model_mode"],
                predicted_category=result["predicted_category"],
                confidence=result["confidence"],
                raw_result=result,
            )
        )

    similar = find_similar_reports(db, report, limit=5)
    db.add(
        AiAnalysis(
            report_id=report.id,
            analysis_type="duplicate",
            model_name="tfidf+haversine-v1",
            model_mode="statistical",
            confidence=max((item["score"] for item in similar), default=0.0),
            summary=f"{len(similar)} potentially similar report(s) found.",
            raw_result={"similar": similar},
        )
    )

    db.commit()
    notify_admins_new_report(db, report.reference, report.id)
    create_notification(
        db,
        current_user.id,
        "Report submitted",
        f"Your report {report.reference} has been received and queued for review.",
        "submission",
        report.id,
    )
    db.commit()
    db.refresh(report)
    return serialize_report(db, report)


@router.get("", response_model=PaginatedReports)
def list_reports(
    db: DbSession,
    current_user: CurrentUser,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    report_status: str | None = Query(None, alias="status"),
    category: str | None = Query(None),
) -> PaginatedReports:
    filters = []
    if current_user.role != "admin":
        filters.append(Report.citizen_id == current_user.id)
    if report_status:
        filters.append(Report.status == report_status)
    if category:
        filters.append(Report.category == category)

    total = db.scalar(select(func.count(Report.id)).where(*filters)) or 0
    rows = db.scalars(
        select(Report)
        .where(*filters)
        .order_by(Report.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return PaginatedReports(
        items=[serialize_summary(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{report_id}", response_model=ReportOut)
def get_report(report_id: str, db: DbSession, current_user: CurrentUser) -> ReportOut:
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if current_user.role != "admin" and report.citizen_id != current_user.id:
        raise HTTPException(status_code=403, detail="You cannot view this report")
    return serialize_report(db, report)


@router.patch("/{report_id}/status", response_model=ReportOut)
def update_status(
    report_id: str,
    payload: StatusUpdateRequest,
    db: DbSession,
    admin: AdminUser,
) -> ReportOut:
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    previous = report.status
    report.status = payload.status
    report.updated_at = utcnow()
    if payload.status == "resolved":
        report.resolved_at = utcnow()
    db.add(
        ReportStatusHistory(
            report_id=report.id,
            from_status=previous,
            to_status=payload.status,
            changed_by=admin.id,
            note=payload.note,
        )
    )
    from app.models import AdminAction

    db.add(
        AdminAction(
            admin_id=admin.id,
            report_id=report.id,
            action="status_change",
            details={"from": previous, "to": payload.status, "note": payload.note},
        )
    )
    notify_status_change(db, report.citizen_id, report.reference, report.id, payload.status)
    db.commit()
    db.refresh(report)
    return serialize_report(db, report)


@router.patch("/{report_id}/resolution", response_model=ReportOut)
def update_resolution(
    report_id: str,
    payload: ResolutionRequest,
    db: DbSession,
    admin: AdminUser,
) -> ReportOut:
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    report.resolution_notes = payload.resolution_notes
    report.updated_at = utcnow()
    from app.models import AdminAction

    db.add(
        AdminAction(
            admin_id=admin.id,
            report_id=report.id,
            action="resolution_notes",
            details={"notes": payload.resolution_notes},
        )
    )
    db.commit()
    db.refresh(report)
    return serialize_report(db, report)


@router.post("/{report_id}/ai-correction", response_model=ReportOut)
def correct_ai_prediction(
    report_id: str,
    payload: AiCorrectionRequest,
    db: DbSession,
    admin: AdminUser,
) -> ReportOut:
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    analyses = [item for item in report.analyses if item.analysis_type == "image"]
    if not analyses:
        raise HTTPException(status_code=404, detail="No image analysis found for this report")
    analysis = analyses[0]
    analysis.predicted_category = payload.predicted_category
    analysis.is_corrected = True
    analysis.reviewed_by = admin.id
    analysis.reviewed_at = utcnow()
    if payload.note:
        analysis.summary = f"{analysis.summary or ''} Corrected by admin: {payload.note}".strip()
    report.category = payload.predicted_category
    from app.models import AdminAction

    db.add(
        AdminAction(
            admin_id=admin.id,
            report_id=report.id,
            action="ai_correction",
            details={"category": payload.predicted_category, "note": payload.note},
        )
    )
    db.commit()
    db.refresh(report)
    return serialize_report(db, report)


@router.get("/{report_id}/similar")
def similar_reports(report_id: str, db: DbSession, admin: AdminUser) -> dict:
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return {"report_id": report_id, "similar": find_similar_reports(db, report, limit=10)}


@router.delete("/{report_id}", response_model=MessageResponse)
def delete_report(report_id: str, db: DbSession, admin: AdminUser) -> MessageResponse:
    """Admin-only removal of spam/duplicate records. Never triggered automatically."""
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    from app.models import AdminAction

    db.add(
        AdminAction(
            admin_id=admin.id,
            report_id=None,
            action="delete_report",
            details={"reference": report.reference, "title": report.title},
        )
    )
    db.delete(report)
    db.commit()
    return MessageResponse(message=f"Report {report.reference} deleted")
