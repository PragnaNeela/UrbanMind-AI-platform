from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]
# Vercel functions have a read-only bundle; only /tmp is writable and it is
# ephemeral. Defaults below keep a demo deployment bootable. Production must
# supply a managed DATABASE_URL (Postgres) and object storage.
ON_VERCEL = bool(os.environ.get("VERCEL"))


def _find_env_file() -> Path:
    candidates = [Path.cwd() / ".env", PROJECT_ROOT / ".env", PROJECT_ROOT.parent / ".env"]
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    return PROJECT_ROOT / ".env"


class Settings(BaseSettings):
    app_name: str = "UrbanMind AI"
    environment: str = "development"
    debug: bool = True
    api_prefix: str = "/api/v1"
    secret_key: str = "dev-only-change-me-before-production"
    access_token_expire_minutes: int = 1440
    frontend_origin: str = "http://localhost:3000"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    database_url: str = (
        "sqlite:////tmp/urbanmind.db" if ON_VERCEL else "sqlite:///./urbanmind.db"
    )
    upload_dir: str = "/tmp/urbanmind/uploads" if ON_VERCEL else "./storage/uploads"
    max_upload_mb: int = 8
    allowed_image_types: str = "image/jpeg,image/png,image/webp"

    cookie_secure: bool = ON_VERCEL
    cookie_samesite: str = "none" if ON_VERCEL else "lax"

    image_model_mode: str = "demo"
    image_model_name: str = "openai/clip-vit-base-patch32"
    yolo_model_name: str = "yolov8n.pt"
    image_min_confidence: float = 0.35
    nlp_model_mode: str = "sklearn"

    forecast_months: int = 3
    min_training_samples: int = 12
    rate_limit_per_minute: int = 120
    seed_demo_data: bool = True

    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_from: str = "UrbanMind AI <noreply@urbanmind.local>"

    model_config = SettingsConfigDict(
        env_file=str(_find_env_file()),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @field_validator("image_model_mode")
    @classmethod
    def validate_image_mode(cls, value: str) -> str:
        value = value.lower().strip()
        if value not in {"demo", "clip", "yolo"}:
            raise ValueError("IMAGE_MODEL_MODE must be demo, clip or yolo")
        return value

    @field_validator("cookie_samesite")
    @classmethod
    def validate_cookie_samesite(cls, value: str) -> str:
        value = value.lower().strip()
        if value not in {"lax", "strict", "none"}:
            raise ValueError("COOKIE_SAMESITE must be lax, strict or none")
        return value

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def allowed_mime_types(self) -> set[str]:
        return {item.strip() for item in self.allowed_image_types.split(",") if item.strip()}

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def upload_path(self) -> Path:
        path = Path(self.upload_dir)
        if not path.is_absolute():
            path = PROJECT_ROOT / path
        return path.resolve()

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith("postgresql")


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
