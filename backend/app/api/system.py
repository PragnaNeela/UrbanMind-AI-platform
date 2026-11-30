from __future__ import annotations

from fastapi import APIRouter

from app import __version__
from app.config import settings
from app.services.image_analysis import model_status

router = APIRouter(tags=["system"])


@router.get("/health")
def health() -> dict:
    return {
        "status": "healthy",
        "app": settings.app_name,
        "version": __version__,
        "environment": settings.environment,
        "database": "postgresql" if settings.is_postgres else "sqlite",
    }


@router.get("/system/model-status")
def get_model_status() -> dict:
    """Transparency endpoint: tells clients whether AI results are real or demo."""
    return model_status()
