from __future__ import annotations

import hashlib
from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

from app.config import settings
from app.constants import CATEGORIES, CATEGORY_PROMPTS, YOLO_CLASS_HINTS


@lru_cache(maxsize=1)
def _load_clip() -> tuple[Any, Any]:
    try:
        import torch
        from transformers import CLIPModel, CLIPProcessor
    except ImportError as exc:  # pragma: no cover - depends on optional install
        raise RuntimeError(
            "IMAGE_MODEL_MODE=clip requires torch and transformers. "
            "Install requirements-ai.txt or switch to demo mode."
        ) from exc
    processor = CLIPProcessor.from_pretrained(settings.image_model_name)
    model = CLIPModel.from_pretrained(settings.image_model_name)
    model.eval()
    return processor, model, torch  # type: ignore[return-value]


@lru_cache(maxsize=1)
def _load_yolo() -> Any:
    try:
        from ultralytics import YOLO
    except ImportError as exc:  # pragma: no cover - depends on optional install
        raise RuntimeError(
            "IMAGE_MODEL_MODE=yolo requires ultralytics. "
            "Install requirements-ai.txt or switch to demo mode."
        ) from exc
    return YOLO(settings.yolo_model_name)


def _demo_result(file_path: str) -> dict[str, Any]:
    digest = hashlib.sha256(Path(file_path).name.encode("utf-8")).digest()
    category = CATEGORIES[digest[0] % (len(CATEGORIES) - 1)]
    confidence = round(0.42 + (digest[1] % 25) / 100, 3)
    return {
        "predicted_category": category,
        "confidence": confidence,
        "model_name": "demo-heuristic-v1",
        "model_mode": "demo",
        "candidates": {category: confidence},
        "notes": (
            "DEMO MODE: no vision model is loaded. This sample prediction is derived "
            "from the file name hash and MUST NOT be treated as an AI result."
        ),
    }


def _clip_result(file_path: str) -> dict[str, Any]:
    processor, model, torch = _load_clip()
    with Image.open(file_path) as image:
        image = image.convert("RGB")
        prompts: list[str] = []
        prompt_to_category: list[str] = []
        for category in CATEGORIES:
            for prompt in CATEGORY_PROMPTS[category]:
                prompts.append(prompt)
                prompt_to_category.append(category)

        inputs = processor(
            text=prompts,
            images=image,
            return_tensors="pt",
            padding=True,
            truncation=True,
            max_length=77,
        )
        with torch.no_grad():
            outputs = model(**inputs)
        probabilities = outputs.logits_per_image.softmax(dim=1).cpu().numpy()[0]

    scores: dict[str, float] = {category: 0.0 for category in CATEGORIES}
    for category, probability in zip(prompt_to_category, probabilities):
        scores[category] = max(scores[category], float(probability))

    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    best_category, best_score = ranked[0]
    if best_score < settings.image_min_confidence:
        best_category, best_score = "other", best_score
    return {
        "predicted_category": best_category,
        "confidence": round(best_score, 4),
        "model_name": settings.image_model_name,
        "model_mode": "real",
        "candidates": {key: round(value, 4) for key, value in ranked[:4]},
        "notes": "Pretrained CLIP zero-shot classification over civic-problem prompts.",
    }


def _yolo_result(file_path: str) -> dict[str, Any]:
    model = _load_yolo()
    results = model(file_path, verbose=False)
    if not results:
        return {
            "predicted_category": "other",
            "confidence": 0.0,
            "model_name": settings.yolo_model_name,
            "model_mode": "real",
            "candidates": {},
            "notes": "YOLO returned no detections.",
        }

    result = results[0]
    names = result.names or {}
    detected: dict[str, float] = {}
    if result.boxes is not None:
        for box in result.boxes:
            class_id = int(box.cls.item())
            label = str(names.get(class_id, class_id)).lower()
            confidence = float(box.conf.item())
            detected[label] = max(detected.get(label, 0.0), confidence)

    scores: dict[str, float] = {category: 0.0 for category in CATEGORIES}
    for label, confidence in detected.items():
        for category, hints in YOLO_CLASS_HINTS.items():
            if label in hints:
                scores[category] = max(scores[category], confidence)

    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    best_category, best_score = ranked[0]
    if best_score < settings.image_min_confidence:
        best_category, best_score = "other", best_score
    return {
        "predicted_category": best_category,
        "confidence": round(best_score, 4),
        "model_name": settings.yolo_model_name,
        "model_mode": "real",
        "candidates": {key: round(value, 4) for key, value in ranked[:4] if value > 0},
        "detected_objects": detected,
        "notes": "Pretrained YOLO object detection mapped to civic categories via class hints.",
    }


def analyze_image(file_path: str) -> dict[str, Any]:
    """Analyse a stored image. Raises clearly if a configured model is unavailable."""
    mode = settings.image_model_mode
    if mode == "demo":
        return _demo_result(file_path)
    if mode == "clip":
        return _clip_result(file_path)
    return _yolo_result(file_path)


def model_status() -> dict[str, Any]:
    return {
        "image_mode": settings.image_model_mode,
        "image_model": settings.image_model_name
        if settings.image_model_mode == "clip"
        else settings.yolo_model_name
        if settings.image_model_mode == "yolo"
        else "demo-heuristic-v1",
        "is_real_model": settings.image_model_mode != "demo",
        "nlp_model": "tfidf+logistic-regression (trained on curated civic complaint examples)",
    }
