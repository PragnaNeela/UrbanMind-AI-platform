from __future__ import annotations

import secrets
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Report, User
from app.schemas import ReportOut, ReportSummary
from app.services.storage import image_url


def generate_reference(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    prefix = f"UM-{year}-"
    while True:
        candidate = prefix + secrets.token_hex(3).upper()
        exists = db.scalar(select(Report.id).where(Report.reference == candidate))
        if not exists:
            return candidate


def serialize_report(db: Session, report: Report) -> ReportOut:
    citizen = db.get(User, report.citizen_id)
    images = []
    for image in report.images:
        images.append(
            {
                "id": image.id,
                "original_filename": image.original_filename,
                "content_type": image.content_type,
                "size_bytes": image.size_bytes,
                "width": image.width,
                "height": image.height,
                "url": image_url(image.file_path),
            }
        )
    analyses = sorted(report.analyses, key=lambda item: item.created_at, reverse=True)
    return ReportOut(
        id=report.id,
        reference=report.reference,
        title=report.title,
        description=report.description,
        category=report.category,
        status=report.status,
        priority=report.priority,
        citizen_id=report.citizen_id,
        citizen_name=citizen.full_name if citizen else None,
        location=report.location,
        occurred_at=report.occurred_at,
        created_at=report.created_at,
        updated_at=report.updated_at,
        resolved_at=report.resolved_at,
        resolution_notes=report.resolution_notes,
        is_demo_data=report.is_demo_data,
        images=images,
        analyses=analyses,
        status_history=report.status_history,
    )


def serialize_summary(report: Report) -> ReportSummary:
    return ReportSummary(
        id=report.id,
        reference=report.reference,
        title=report.title,
        category=report.category,
        status=report.status,
        priority=report.priority,
        latitude=report.location.latitude,
        longitude=report.location.longitude,
        district=report.location.district,
        is_demo_data=report.is_demo_data,
        created_at=report.created_at,
    )
