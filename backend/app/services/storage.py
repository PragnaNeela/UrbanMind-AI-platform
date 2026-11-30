from __future__ import annotations

import io
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

from app.config import settings


def _safe_extension(content_type: str) -> str:
    return {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
    }.get(content_type, ".img")


async def save_upload(image: UploadFile) -> dict:
    """Validate, sanitise (strip EXIF), and persist an uploaded photo."""
    content_type = (image.content_type or "").lower().split(";")[0].strip()
    if content_type not in settings.allowed_mime_types:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported image type. Allowed: {', '.join(sorted(settings.allowed_mime_types))}",
        )

    payload = await image.read(settings.max_upload_bytes + 1)
    if len(payload) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image exceeds {settings.max_upload_mb} MB limit",
        )
    if not payload:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    try:
        with Image.open(io.BytesIO(payload)) as opened:
            opened.verify()
        with Image.open(io.BytesIO(payload)) as opened:
            # EXIF/GPS metadata is intentionally discarded for privacy.
            cleaned = ImageOps.exif_transpose(opened).convert("RGB")
            size = cleaned.size
            filename = f"{uuid.uuid4().hex}{_safe_extension(content_type)}"
            destination: Path = settings.upload_path / filename
            destination.parent.mkdir(parents=True, exist_ok=True)
            if content_type == "image/png":
                cleaned.save(destination, format="PNG", optimize=True)
            elif content_type == "image/webp":
                cleaned.save(destination, format="WEBP", quality=88)
            else:
                cleaned.save(destination, format="JPEG", quality=88, optimize=True)
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise HTTPException(status_code=400, detail="File is not a valid image") from exc

    try:
        relative_path = destination.relative_to(settings.upload_path.parent.parent)
    except ValueError:
        relative_path = Path("storage/uploads") / filename

    return {
        "file_path": str(relative_path),
        "original_filename": (image.filename or "upload")[:255],
        "content_type": content_type,
        "size_bytes": len(payload),
        "width": size[0],
        "height": size[1],
        "url": f"/uploads/{filename}",
    }


def image_url(file_path: str) -> str:
    return "/uploads/" + Path(file_path).name
