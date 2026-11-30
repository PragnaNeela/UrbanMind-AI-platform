from fastapi import APIRouter

from app.api import admin, analytics, auth, map, notifications, reports, system
from app.config import settings

api_router = APIRouter(prefix=settings.api_prefix)
api_router.include_router(auth.router)
api_router.include_router(reports.router)
api_router.include_router(map.router)
api_router.include_router(analytics.router)
api_router.include_router(admin.router)
api_router.include_router(notifications.router)
api_router.include_router(system.router)
