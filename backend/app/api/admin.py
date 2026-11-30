from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.crud import serialize_summary
from app.deps import AdminUser, DbSession
from app.models import AdminAction, Report, User, utcnow
from app.schemas import AdminActionOut, PaginatedReports, UserOut

router = APIRouter(prefix="/admin", tags=["administration"])


class UserPatch(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    role: str | None = Field(default=None, pattern="^(citizen|admin)$")
    is_active: bool | None = None


@router.get("/users", response_model=list[UserOut])
def list_users(db: DbSession, admin: AdminUser, limit: int = Query(200, ge=1, le=500)) -> list[UserOut]:
    users = db.scalars(select(User).order_by(User.created_at.desc()).limit(limit)).all()
    return [UserOut.model_validate(user) for user in users]


@router.patch("/users/{user_id}", response_model=UserOut)
def patch_user(user_id: str, payload: UserPatch, db: DbSession, admin: AdminUser) -> UserOut:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == admin.id and payload.is_active is False:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own account")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(user, field, value)
    user.updated_at = utcnow()
    db.add(
        AdminAction(
            admin_id=admin.id,
            action="user_update",
            details={"user_id": user_id, "changes": payload.model_dump(exclude_unset=True)},
        )
    )
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.get("/actions", response_model=list[AdminActionOut])
def list_actions(db: DbSession, admin: AdminUser, limit: int = Query(100, ge=1, le=500)) -> list[AdminActionOut]:
    rows = db.execute(
        select(AdminAction, User.full_name)
        .join(User, AdminAction.admin_id == User.id)
        .order_by(AdminAction.created_at.desc())
        .limit(limit)
    ).all()
    return [
        AdminActionOut(
            id=action.id,
            admin_id=action.admin_id,
            admin_name=name,
            report_id=action.report_id,
            action=action.action,
            details=action.details,
            created_at=action.created_at,
        )
        for action, name in rows
    ]


@router.get("/reports", response_model=PaginatedReports)
def all_reports(
    db: DbSession,
    admin: AdminUser,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
) -> PaginatedReports:
    total = db.scalar(select(func.count(Report.id))) or 0
    rows = db.scalars(
        select(Report).order_by(Report.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return PaginatedReports(
        items=[serialize_summary(row) for row in rows], total=total, page=page, page_size=page_size
    )
