from __future__ import annotations

import random
import uuid
from datetime import timedelta
from pathlib import Path

from PIL import Image, ImageDraw
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.constants import CATEGORY_COLORS, CATEGORIES, CATEGORY_LABELS
from app.models import (
    AiAnalysis,
    Location,
    Report,
    ReportImage,
    ReportStatusHistory,
    User,
    utcnow,
)
from app.security import hash_password
from app.services import nlp

DEMO_PASSWORD = "DemoPass123!"

DISTRICTS = {
    "Central": (28.6139, 77.2090),
    "North Ridge": (28.6800, 77.2200),
    "West Gate": (28.5900, 77.1200),
    "East Lake": (28.6200, 77.3200),
    "South Bank": (28.5100, 77.2100),
    "River Side": (28.6550, 77.2750),
}

DESCRIPTIONS = {
    "road_damage": [
        "There is a deep pothole on the main road near the market. Two-wheelers are swerving to avoid it and it is very dangerous during rain.",
        "The road surface is cracked and broken after last week's rain. Please repair it before more vehicles are damaged.",
        "Multiple potholes have appeared on the cycle lane. Cyclists are forced onto the busy carriageway.",
    ],
    "garbage": [
        "A large pile of garbage has not been collected for several days. It smells bad and stray animals are scattering waste everywhere.",
        "The dustbin outside the shopping centre is overflowing and bags are lying on the footpath.",
        "Household waste is being dumped illegally in the alley behind the school. Please arrange cleanup.",
    ],
    "water_leak": [
        "Water is leaking continuously from a pipe onto the pavement. It is wasting water and making the walkway slippery.",
        "A burst water main has flooded the residential street. Residents cannot reach their homes easily.",
        "There is a broken municipal pipe near the apartment block leaking water all night.",
    ],
    "drainage": [
        "The storm drain is completely blocked and sewage is overflowing onto the road after light rain.",
        "Rainwater cannot drain away because the drain is clogged with debris. The junction is flooded.",
        "There is a strong sewage smell and stagnant water in the lane. It is a health concern for nearby families.",
    ],
    "streetlight": [
        "The streetlight outside our building has been out for two weeks. The area is completely dark and feels unsafe at night.",
        "A streetlight pole is broken and the lamp is hanging loose near the park entrance.",
        "Several lamps on this avenue are flickering and one is sparking. This needs urgent attention.",
    ],
    "traffic": [
        "There is heavy traffic congestion at this junction every morning. The signal timing seems wrong and queues stretch for a kilometre.",
        "Cars and buses are stuck in a traffic jam for over an hour because of illegal parking on the main road.",
        "The traffic light is not working, causing long delays and unsafe crossings for pedestrians.",
    ],
    "public_infrastructure": [
        "The bench and railing in the public park are broken. Children play here and could get hurt on the sharp edges.",
        "Sidewalk tiles are damaged and uneven outside the government office. It is difficult for elderly residents to walk.",
        "The bus shelter glass is cracked and the fence around the playground is loose. Please repair this public property.",
    ],
    "other": [
        "There is an unusual smell near the community centre that needs municipal attention.",
        "A general civic issue in this neighbourhood needs inspection by the city team.",
        "Request for information about waste collection schedules in this area.",
    ],
}

TITLES = {
    "road_damage": ["Deep pothole on main road", "Broken road surface", "Damaged cycle lane"],
    "garbage": ["Garbage pile not collected", "Overflowing dustbin", "Illegal waste dumping"],
    "water_leak": ["Water leaking from pipe", "Burst water main", "Leaking municipal pipe"],
    "drainage": ["Blocked drain overflow", "Flooded junction", "Sewage smell in lane"],
    "streetlight": ["Streetlight not working", "Broken light pole", "Flickering street lamps"],
    "traffic": ["Traffic jam at junction", "Severe congestion", "Faulty traffic signal"],
    "public_infrastructure": ["Broken park railing", "Damaged sidewalk", "Cracked bus shelter"],
    "other": ["Unusual smell reported", "Civic issue needs review", "Service information request"],
}

STATUS_WEIGHTS = [
    ("submitted", 0.18),
    ("under_review", 0.15),
    ("verified", 0.20),
    ("in_progress", 0.15),
    ("resolved", 0.27),
    ("rejected", 0.05),
]


def _pick_status(rng: random.Random) -> str:
    value = rng.random()
    cumulative = 0.0
    for status, weight in STATUS_WEIGHTS:
        cumulative += weight
        if value <= cumulative:
            return status
    return "submitted"


def _make_demo_image(destination: Path, category: str, index: int) -> None:
    color = CATEGORY_COLORS.get(category, "#94a3b8")
    rgb = tuple(int(color[i : i + 2], 16) for i in (1, 3, 5))
    image = Image.new("RGB", (640, 420), (242, 247, 252))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((30, 30, 610, 390), radius=24, fill=rgb, outline=(15, 43, 76), width=3)
    draw.rectangle((80, 300, 560, 340), fill=(255, 255, 255))
    draw.ellipse((140 + (index % 5) * 40, 120, 220 + (index % 5) * 40, 200), fill=(255, 255, 255))
    draw.text((80, 70), f"SYNTHETIC DEMO IMAGE - {CATEGORY_LABELS[category].upper()}", fill=(255, 255, 255))
    image.save(destination, format="JPEG", quality=85)


def seed_demo_data(db: Session) -> dict:
    """Populate a clearly-labelled synthetic demonstration dataset."""
    if db.scalar(select(User.id).limit(1)):
        return {"seeded": False, "reason": "database already has users"}

    rng = random.Random(20261130)
    now = utcnow()

    admin = User(
        email="admin@urbanmind.demo",
        full_name="Demo City Administrator",
        hashed_password=hash_password(DEMO_PASSWORD),
        role="admin",
        phone="+91 00000 00001",
    )
    citizens = [
        User(
            email=f"citizen{index}@urbanmind.demo",
            full_name=f"Demo Citizen {index}",
            hashed_password=hash_password(DEMO_PASSWORD),
            role="citizen",
        )
        for index in range(1, 6)
    ]
    db.add_all([admin, *citizens])
    db.flush()

    reports: list[Report] = []
    for index in range(180):
        category = CATEGORIES[index % len(CATEGORIES)]
        district = rng.choice(list(DISTRICTS))
        base_lat, base_lng = DISTRICTS[district]
        # Recurring hotspots: some reports deliberately share a small area.
        hotspot = rng.random() < 0.35
        lat = base_lat + rng.uniform(-0.006, 0.006) if hotspot else base_lat + rng.uniform(-0.045, 0.045)
        lng = base_lng + rng.uniform(-0.006, 0.006) if hotspot else base_lng + rng.uniform(-0.045, 0.045)
        created_at = now - timedelta(days=rng.randint(0, 360), hours=rng.randint(0, 23))
        status = _pick_status(rng)
        description = rng.choice(DESCRIPTIONS[category])
        title = rng.choice(TITLES[category])

        location = Location(
            latitude=round(lat, 6),
            longitude=round(lng, 6),
            address=f"{rng.randint(1, 120)} Demo Street, {district}",
            city="Sample City",
            district=district,
            landmark="Synthetic demonstration location",
        )
        report = Report(
            reference=f"UM-DEMO-{index + 1:04d}",
            title=title,
            description=description,
            category=category,
            status=status,
            priority=rng.choice(["low", "medium", "medium", "high"]),
            citizen_id=rng.choice(citizens).id,
            location=location,
            occurred_at=created_at - timedelta(hours=rng.randint(1, 48)),
            created_at=created_at,
            updated_at=created_at,
            resolved_at=created_at + timedelta(days=rng.randint(1, 12)) if status == "resolved" else None,
            resolution_notes="Synthetic demonstration resolution note." if status == "resolved" else None,
            is_demo_data=True,
        )
        db.add(report)
        reports.append(report)

    db.flush()

    for report in reports:
        db.add(
            ReportStatusHistory(
                report_id=report.id,
                from_status=None,
                to_status="submitted",
                note="Synthetic demonstration record",
                created_at=report.created_at,
            )
        )
        result = nlp.analyze_text(report.title, report.description)
        db.add(
            AiAnalysis(
                report_id=report.id,
                analysis_type="nlp",
                model_name=result["model_name"],
                model_mode=result["model_mode"],
                analyzed_text=f"{report.title}. {report.description}",
                predicted_category=result["predicted_category"],
                confidence=result["confidence"],
                keywords=result["keywords"],
                summary=result["summary"],
                urgency_score=result["urgency_score"],
                raw_result=result,
                created_at=report.created_at,
            )
        )

    upload_dir = settings.upload_path
    upload_dir.mkdir(parents=True, exist_ok=True)
    for index, report in enumerate(reports[:16]):
        filename = f"demo-{uuid.uuid4().hex[:12]}.jpg"
        destination = upload_dir / filename
        _make_demo_image(destination, report.category, index)
        db.add(
            ReportImage(
                report_id=report.id,
                file_path=f"storage/uploads/{filename}",
                original_filename=f"synthetic_demo_{report.category}.jpg",
                content_type="image/jpeg",
                size_bytes=destination.stat().st_size,
                width=640,
                height=420,
            )
        )
        db.add(
            AiAnalysis(
                report_id=report.id,
                analysis_type="image",
                model_name="demo-heuristic-v1",
                model_mode="demo",
                predicted_category=report.category,
                confidence=round(0.45 + (index % 10) / 100, 3),
                summary="Synthetic demonstration image prediction — not a real model result.",
                raw_result={
                    "notes": "DEMO MODE: sample prediction for a synthetic image.",
                    "predicted_category": report.category,
                },
                created_at=report.created_at,
            )
        )

    db.commit()
    return {
        "seeded": True,
        "reports": len(reports),
        "users": len(citizens) + 1,
        "note": "All seeded records are synthetic demonstration data and flagged is_demo_data=True.",
    }
