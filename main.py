"""Vercel/serverless entrypoint for the UrbanMind AI FastAPI backend.

Vercel auto-detects a root-level ``main.py`` and serves the exported ``app``.
The backend itself lives in ``backend/app`` and uses absolute imports such as
``from app.config import settings`` (so it can be run with ``uvicorn app.main:app``
from the ``backend`` directory). Adding ``backend`` to ``sys.path`` here keeps
those imports working without changing the application layout.
"""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402

__all__ = ["app"]
