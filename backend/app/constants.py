"""Domain constants shared by API, services and seed data."""

CATEGORIES = (
    "road_damage",
    "garbage",
    "water_leak",
    "drainage",
    "streetlight",
    "traffic",
    "public_infrastructure",
    "other",
)

STATUSES = (
    "submitted",
    "under_review",
    "verified",
    "in_progress",
    "resolved",
    "rejected",
)

ROLES = ("citizen", "admin")

PRIORITIES = ("low", "medium", "high", "critical")

CATEGORY_LABELS = {
    "road_damage": "Road potholes & damage",
    "garbage": "Garbage accumulation",
    "water_leak": "Water leakage",
    "drainage": "Drainage & sewage",
    "streetlight": "Broken streetlights",
    "traffic": "Traffic congestion",
    "public_infrastructure": "Damaged public infrastructure",
    "other": "Other civic problem",
}

STATUS_LABELS = {
    "submitted": "Submitted",
    "under_review": "Under review",
    "verified": "Verified",
    "in_progress": "In progress",
    "resolved": "Resolved",
    "rejected": "Rejected",
}

CATEGORY_COLORS = {
    "road_damage": "#f59e0b",
    "garbage": "#10b981",
    "water_leak": "#38bdf8",
    "drainage": "#8b5cf6",
    "streetlight": "#eab308",
    "traffic": "#ef4444",
    "public_infrastructure": "#6366f1",
    "other": "#94a3b8",
}

# Zero-shot prompts used by CLIP. Kept descriptive so the model can map
# photographs of civic problems to the platform's own category taxonomy.
CATEGORY_PROMPTS = {
    "road_damage": [
        "a photo of a pothole in a road",
        "a photo of cracked and damaged asphalt pavement",
        "a photo of a broken road surface",
    ],
    "garbage": [
        "a photo of a pile of garbage and trash on the street",
        "a photo of an overflowing garbage bin",
        "a photo of litter and waste dumped in public space",
    ],
    "water_leak": [
        "a photo of water leaking from a pipe on the street",
        "a photo of a burst water main flooding the road",
        "a photo of water flowing from a broken municipal pipe",
    ],
    "drainage": [
        "a photo of a blocked drain or sewage overflow",
        "a photo of a flooded street with blocked drainage",
        "a photo of an open clogged storm drain",
    ],
    "streetlight": [
        "a photo of a broken or dark street light pole",
        "a photo of a damaged street lamp on a city road",
        "a photo of a fallen streetlight",
    ],
    "traffic": [
        "a photo of heavy traffic congestion with many cars",
        "a photo of a traffic jam in a city street",
        "a photo of gridlocked vehicles on a road",
    ],
    "public_infrastructure": [
        "a photo of damaged public infrastructure such as a broken sidewalk",
        "a photo of a broken fence or public facility",
        "a photo of damaged city furniture or public property",
    ],
    "other": [
        "a photo of an urban civic problem",
        "a photo of an issue in a city neighborhood",
    ],
}

YOLO_CLASS_HINTS = {
    "traffic": {"car", "truck", "bus", "motorcycle", "traffic light"},
    "garbage": {"bottle", "cup", "bag", "trash bin"},
    "public_infrastructure": {"bench", "stop sign", "fire hydrant"},
    "streetlight": {"traffic light"},
}
