from __future__ import annotations

from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.deps import CurrentUser, DbSession
from app.models import Notification
from app.schemas import MessageResponse, NotificationOut

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationOut])
def list_notifications(db: DbSession, current_user: CurrentUser, limit: int = 50) -> list[NotificationOut]:
    rows = db.scalars(
        select(Notification)
        .where(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(limit)
    ).all()
    return [NotificationOut.model_validate(row) for row in rows]


@router.get("/unread-count")
def unread_count(db: DbSession, current_user: CurrentUser) -> dict:
    count = db.scalar(
        select(Notification).where(
            Notification.user_id == current_user.id, Notification.is_read.is_(False)
        )
    )
    from sqlalchemy import func

    total = db.scalar(
        select(func.count(Notification.id)).where(
            Notification.user_id == current_user.id, Notification.is_read.is_(False)
        )
    )
    return {"count": total or 0}


@router.patch("/{notification_id}/read", response_model=NotificationOut)
def mark_read(notification_id: str, db: DbSession, current_user: CurrentUser) -> NotificationOut:
    notification = db.get(Notification, notification_id)
    if not notification or notification.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Notification not found")
    notification.is_read = True
    db.commit()
    db.refresh(notification)
    return NotificationOut.model_validate(notification)


@router.patch("/read-all", response_model=MessageResponse)
def mark_all_read(db: DbSession, current_user: CurrentUser) -> MessageResponse:
    rows = db.scalars(
        select(Notification).where(
            Notification.user_id == current_user.id, Notification.is_read.is_(False)
        )
    ).all()
    for row in rows:
        row.is_read = True
    db.commit()
    return MessageResponse(message=f"Marked {len(rows)} notification(s) as read")
