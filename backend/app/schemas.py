from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.constants import CATEGORIES, STATUSES


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ─── Authentication & users ───────────────────────────────────────────────


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=40)

    @field_validator("full_name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        return value.strip()

    @field_validator("password")
    @classmethod
    def strong_password(cls, value: str) -> str:
        if value.strip() != value or " " in value:
            raise ValueError("Password must not contain leading/trailing spaces")
        if value.lower() == value or value.upper() == value:
            raise ValueError("Password must contain both upper and lower case letters")
        if not any(char.isdigit() for char in value):
            raise ValueError("Password must contain at least one digit")
        return value


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserOut(ORMModel):
    id: str
    email: EmailStr
    full_name: str
    role: str
    phone: str | None = None
    avatar_url: str | None = None
    is_active: bool
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut | None = None


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=40)
    avatar_url: str | None = Field(default=None, max_length=500)


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


# ─── Reports ──────────────────────────────────────────────────────────────


class ReportCreate(BaseModel):
    title: str = Field(min_length=5, max_length=180)
    description: str = Field(min_length=10, max_length=5000)
    category: str
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    address: str | None = Field(default=None, max_length=300)
    city: str = Field(default="Sample City", max_length=120)
    district: str | None = Field(default=None, max_length=120)
    landmark: str | None = Field(default=None, max_length=180)
    occurred_at: datetime | None = None
    gps_used: bool = False

    @field_validator("category")
    @classmethod
    def valid_category(cls, value: str) -> str:
        value = value.strip().lower()
        if value not in CATEGORIES:
            raise ValueError(f"Category must be one of: {', '.join(CATEGORIES)}")
        return value

    @field_validator("title", "description")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class LocationOut(ORMModel):
    id: str
    latitude: float
    longitude: float
    address: str | None = None
    city: str
    district: str | None = None
    landmark: str | None = None


class ImageOut(ORMModel):
    id: str
    original_filename: str
    content_type: str
    size_bytes: int
    width: int | None = None
    height: int | None = None
    url: str | None = None


class AnalysisOut(ORMModel):
    id: str
    analysis_type: str
    model_name: str
    model_mode: str
    predicted_category: str | None = None
    confidence: float | None = None
    keywords: list[str] | None = None
    summary: str | None = None
    urgency_score: float | None = None
    is_corrected: bool
    created_at: datetime


class StatusEventOut(ORMModel):
    id: str
    from_status: str | None = None
    to_status: str
    note: str | None = None
    created_at: datetime


class ReportOut(ORMModel):
    id: str
    reference: str
    title: str
    description: str
    category: str
    status: str
    priority: str
    citizen_id: str
    citizen_name: str | None = None
    location: LocationOut
    occurred_at: datetime
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None = None
    resolution_notes: str | None = None
    is_demo_data: bool
    images: list[ImageOut] = []
    analyses: list[AnalysisOut] = []
    status_history: list[StatusEventOut] = []


class ReportSummary(ORMModel):
    id: str
    reference: str
    title: str
    category: str
    status: str
    priority: str
    latitude: float
    longitude: float
    district: str | None = None
    is_demo_data: bool
    created_at: datetime


class PaginatedReports(BaseModel):
    items: list[ReportSummary]
    total: int
    page: int
    page_size: int


class StatusUpdateRequest(BaseModel):
    status: str
    note: str | None = Field(default=None, max_length=1000)

    @field_validator("status")
    @classmethod
    def valid_status(cls, value: str) -> str:
        value = value.strip().lower()
        if value not in STATUSES:
            raise ValueError(f"Status must be one of: {', '.join(STATUSES)}")
        return value


class ResolutionRequest(BaseModel):
    resolution_notes: str = Field(min_length=5, max_length=2000)


class AiCorrectionRequest(BaseModel):
    predicted_category: str
    note: str | None = Field(default=None, max_length=500)

    @field_validator("predicted_category")
    @classmethod
    def valid_category(cls, value: str) -> str:
        value = value.strip().lower()
        if value not in CATEGORIES:
            raise ValueError(f"Category must be one of: {', '.join(CATEGORIES)}")
        return value


class MessageResponse(BaseModel):
    message: str
    data: dict[str, Any] | None = None


# ─── Map ──────────────────────────────────────────────────────────────────


class MapMarker(BaseModel):
    id: str
    reference: str
    title: str
    category: str
    status: str
    latitude: float
    longitude: float
    district: str | None = None
    is_demo_data: bool
    created_at: datetime


class MapCluster(BaseModel):
    latitude: float
    longitude: float
    count: int
    categories: dict[str, int]
    report_ids: list[str]


class MapResponse(BaseModel):
    markers: list[MapMarker]
    clusters: list[MapCluster]
    total: int
    demo_data_present: bool


class DuplicateGroup(BaseModel):
    score: float
    reason: str
    count: int
    categories: dict[str, int]
    references: list[str]
    report_ids: list[str]
    district: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    is_demo_based: bool = False


# ─── Analytics ────────────────────────────────────────────────────────────


class CountPoint(BaseModel):
    key: str
    label: str
    count: int


class TimePoint(BaseModel):
    period: str
    count: int
    predicted: bool = False
    confidence: float | None = None


class AnalyticsSummary(BaseModel):
    total_reports: int
    submitted: int
    under_review: int
    verified: int
    in_progress: int
    resolved: int
    rejected: int
    demo_data_count: int
    real_data_count: int
    avg_resolution_hours: float | None = None
    duplicate_groups: int = 0


class AnalyticsResponse(BaseModel):
    summary: AnalyticsSummary
    by_category: list[CountPoint]
    by_status: list[CountPoint]
    by_district: list[CountPoint]
    monthly: list[TimePoint]
    forecasts: list[TimePoint]
    hotspots: list[dict[str, Any]]
    duplicate_groups: list[DuplicateGroup]
    predictions: list[dict[str, Any]]
    caveats: list[str]
    generated_at: datetime


class PredictionOut(ORMModel):
    id: str
    scope: str
    key: str
    predicted_count: float
    confidence: float | None = None
    horizon_months: int
    model_name: str
    training_samples: int
    notes: str | None = None
    is_demo_based: bool
    generated_at: datetime


# ─── Notifications & audit ────────────────────────────────────────────────


class NotificationOut(ORMModel):
    id: str
    title: str
    message: str
    type: str
    is_read: bool
    report_id: str | None = None
    created_at: datetime


class AdminActionOut(ORMModel):
    id: str
    admin_id: str
    admin_name: str | None = None
    report_id: str | None = None
    action: str
    details: dict[str, Any] | None = None
    created_at: datetime
