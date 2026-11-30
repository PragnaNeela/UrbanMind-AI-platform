from __future__ import annotations

import logging
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import BaseHTTPMiddleware

from app import __version__
from app.api.router import api_router
from app.config import settings
from app.database import SessionLocal, init_db
from app.services.analytics import generate_predictions
from app.utils.demo_data import seed_demo_data

logger = logging.getLogger("urbanmind")


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        settings.upload_path.mkdir(parents=True, exist_ok=True)
        init_db()
        with SessionLocal() as db:
            if settings.seed_demo_data:
                result = seed_demo_data(db)
                if result.get("seeded"):
                    logger.info("Seeded demonstration data: %s", result)
            if not settings.debug:
                generate_predictions(db)
    except Exception as exc:  # keep the API reachable for debugging/migrations
        logger.exception("Startup initialisation warning: %s", exc)
    yield


app = FastAPI(
    title="UrbanMind AI API",
    description=(
        "Intelligent City Problem Prediction Platform. "
        "All AI outputs are advisory; demonstration data and demo models are clearly labelled."
    ),
    version=__version__,
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Simple in-process fixed-window limiter (use Redis for multi-worker production)."""

    def __init__(self, app, limit: int, window: int = 60):
        super().__init__(app)
        self.limit = limit
        self.window = window
        self.hits: dict[str, deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next):
        if request.url.path.startswith("/api/"):
            client = request.client.host if request.client else "unknown"
            key = f"{client}:{request.url.path.split('/')[3] if len(request.url.path.split('/')) > 3 else 'root'}"
            now = time.monotonic()
            bucket = self.hits[key]
            while bucket and bucket[0] <= now - self.window:
                bucket.popleft()
            if len(bucket) >= self.limit:
                return JSONResponse(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    content={"detail": "Rate limit exceeded. Please try again shortly."},
                    headers={"Retry-After": "60"},
                )
            bucket.append(now)
        return await call_next(request)


app.add_middleware(RateLimitMiddleware, limit=settings.rate_limit_per_minute)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("X-XSS-Protection", "1; mode=block")
    return response


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Validation failed",
            "errors": [
                {
                    "field": ".".join(str(part) for part in error.get("loc", [])[1:]),
                    "message": error.get("msg", "Invalid value"),
                }
                for error in exc.errors()
            ],
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s: %s", request.url.path, exc)
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Internal server error",
            "message": str(exc) if settings.debug else "Please contact support",
        },
    )


settings.upload_path.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(settings.upload_path)), name="uploads")
app.include_router(api_router)


@app.get("/", tags=["system"])
def root() -> dict:
    return {
        "name": settings.app_name,
        "tagline": "Turning City Problems into Intelligent Solutions.",
        "api_docs": "/docs",
        "version": __version__,
    }
