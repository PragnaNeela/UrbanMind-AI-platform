from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Notification, User


def create_notification(
    db: Session,
    user_id: str,
    title: str,
    message: str,
    notification_type: str = "info",
    report_id: str | None = None,
) -> Notification:
    notification = Notification(
        user_id=user_id,
        title=title[:180],
        message=message,
        type=notification_type,
        report_id=report_id,
    )
    db.add(notification)
    return notification


def notify_admins_new_report(db: Session, report_reference: str, report_id: str) -> None:
    admins = db.scalars(select(User).where(User.role == "admin", User.is_active.is_(True))).all()
    for admin in admins:
        create_notification(
            db,
            admin.id,
            "New citizen report submitted",
            f"Report {report_reference} is waiting for review.",
            "new_report",
            report_id,
        )


def notify_status_change(
    db: Session,
    citizen_id: str,
    report_reference: str,
    report_id: str,
    new_status: str,
) -> None:
    messages = {
        "under_review": "Your report is now under review by the city team.",
        "verified": "Your report has been verified and added to the action queue.",
        "in_progress": "Work on your reported issue has started.",
        "resolved": "Your reported issue has been marked as resolved. Thank you!",
        "rejected": "Your report was reviewed and could not be verified. You may submit more evidence.",
        "submitted": "Your report was submitted successfully.",
    }
    create_notification(
        db,
        citizen_id,
        f"Report {report_reference}: {new_status.replace('_', ' ').title()}",
        messages.get(new_status, "Your report status has been updated."),
        "status_update" if new_status != "resolved" else "resolution",
        report_id,
    )
