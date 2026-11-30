from __future__ import annotations

import re
from functools import lru_cache

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from app.constants import CATEGORIES

# Curated, synthetic training examples. These are demonstration examples used to
# fit a real classifier at runtime; they are not claims about any real city.
TRAINING_EXAMPLES: list[tuple[str, str]] = [
    ("deep pothole on the main road near the market", "road_damage"),
    ("large pothole causing damage to car tyres", "road_damage"),
    ("road surface is cracked and broken after the rain", "road_damage"),
    ("asphalt is crumbling and uneven on the bypass", "road_damage"),
    ("several potholes on the cycle lane, very dangerous", "road_damage"),
    ("broken pavement slabs on the pedestrian crossing", "road_damage"),
    ("garbage pile has not been collected for days", "garbage"),
    ("overflowing dustbin outside the shopping centre", "garbage"),
    ("illegal dumping of household waste in the alley", "garbage"),
    ("smelly trash bags accumulating near the school gate", "garbage"),
    ("street corner full of litter and plastic bottles", "garbage"),
    ("municipal bin is full and waste is on the ground", "garbage"),
    ("water is leaking from a pipe onto the pavement", "water_leak"),
    ("burst water main flooding the residential street", "water_leak"),
    ("continuous water flow from a damaged municipal pipe", "water_leak"),
    ("water supply pipe leaking at the apartment block", "water_leak"),
    ("water seeping through the road near the hydrant", "water_leak"),
    ("leaking pipeline wasting water all night", "water_leak"),
    ("drain is completely blocked and sewage is overflowing", "drainage"),
    ("storm drain clogged, rainwater cannot drain away", "drainage"),
    ("sewage smell and stagnant water in the lane", "drainage"),
    ("manhole overflowing after heavy rainfall", "drainage"),
    ("stormwater channel blocked with debris and mud", "drainage"),
    ("flooding because the drainage system is blocked", "drainage"),
    ("streetlight pole is broken and the light is out", "streetlight"),
    ("dark street at night because lamps are not working", "streetlight"),
    ("street lamp flickering and sparking near the park", "streetlight"),
    ("fallen light pole blocking the footpath", "streetlight"),
    ("broken lamp outside the bus stop, very unsafe", "streetlight"),
    ("street lights out along the entire avenue", "streetlight"),
    ("heavy traffic jam at the junction every morning", "traffic"),
    ("gridlocked vehicles on the ring road due to signals", "traffic"),
    ("severe congestion near the bridge during rush hour", "traffic"),
    ("traffic light not working causing long queues", "traffic"),
    ("cars parked illegally narrowing the main road", "traffic"),
    ("buses and cars stuck in traffic for over an hour", "traffic"),
    ("broken bench and damaged railing in the public park", "public_infrastructure"),
    ("damaged sidewalk tiles near the government office", "public_infrastructure"),
    ("broken fence around the children's playground", "public_infrastructure"),
    ("collapsed bus shelter glass at the transit stop", "public_infrastructure"),
    ("public footbridge has loose panels and is unsafe", "public_infrastructure"),
    ("damaged sign board and broken city furniture", "public_infrastructure"),
    ("unusual smell reported near the community centre", "other"),
    ("general civic issue that needs municipal attention", "other"),
    ("request for information about city services", "other"),
    ("noise complaint that does not fit other categories", "other"),
]

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "been", "but", "by", "for", "from",
    "has", "have", "in", "is", "it", "its", "near", "of", "on", "or", "that", "the",
    "their", "there", "this", "to", "was", "were", "with", "very", "after", "all",
    "not", "our", "over", "out", "up", "down", "all", "for", "days", "issue", "problem",
}

URGENCY_PATTERNS = (
    r"\burgent(?:ly)?\b", r"\bemergency\b", r"\bimmediately\b", r"\basap\b",
    r"\bdanger(?:ous)?\b", r"\bunsafe\b", r"\bsevere\b", r"\bcritical\b",
    r"\baccident\b", r"\binjur(?:ed|y)\b", r"\bflood(?:ing|ed)?\b", r"\bcollaps(?:e|ed|ing)\b",
    r"\bblocked\b", r"\bsparking\b", r"\bfire\b", r"\bbroken\b", r"\bburst\b",
)


@lru_cache(maxsize=1)
def get_classifier() -> Pipeline:
    texts = [text for text, _ in TRAINING_EXAMPLES]
    labels = [label for _, label in TRAINING_EXAMPLES]
    pipeline = Pipeline(
        [
            (
                "tfidf",
                TfidfVectorizer(
                    lowercase=True,
                    ngram_range=(1, 2),
                    sublinear_tf=True,
                    min_df=1,
                    strip_accents="unicode",
                ),
            ),
            ("clf", LogisticRegression(max_iter=2000, class_weight="balanced", C=2.0)),
        ]
    )
    pipeline.fit(texts, labels)
    return pipeline


def _keywords(text: str, limit: int = 8) -> list[str]:
    pipeline = get_classifier()
    vectorizer: TfidfVectorizer = pipeline.named_steps["tfidf"]
    matrix = vectorizer.transform([text])
    feature_names = vectorizer.get_feature_names_out()
    scores = matrix.toarray()[0]
    ranked = sorted(zip(feature_names, scores), key=lambda item: item[1], reverse=True)
    keywords: list[str] = []
    for word, score in ranked:
        clean = word.strip()
        if score <= 0 or len(clean) < 3 or clean in STOPWORDS or clean.isdigit():
            continue
        if any(clean.startswith(existing) or existing.startswith(clean) for existing in keywords):
            continue
        keywords.append(clean)
        if len(keywords) >= limit:
            break
    return keywords


def _urgency(text: str) -> tuple[float, str]:
    lowered = text.lower()
    matches = sum(len(re.findall(pattern, lowered)) for pattern in URGENCY_PATTERNS)
    exclamations = min(text.count("!"), 4)
    letters = [char for char in text if char.isalpha()]
    upper_ratio = sum(char.isupper() for char in letters) / len(letters) if letters else 0
    score = min(1.0, 0.14 * matches + 0.08 * exclamations + max(0.0, upper_ratio - 0.4) * 0.5)
    level = "high" if score >= 0.6 else "medium" if score >= 0.3 else "low"
    return round(score, 3), level


def _summary(text: str, max_length: int = 240) -> str:
    clean = re.sub(r"\s+", " ", text).strip()
    sentences = re.split(r"(?<=[.!?])\s+", clean)
    summary = sentences[0]
    if len(summary) < 90 and len(sentences) > 1:
        summary = f"{summary} {sentences[1]}"
    if len(summary) > max_length:
        summary = summary[: max_length - 1].rstrip() + "…"
    return summary


def analyze_text(title: str, description: str) -> dict:
    """Run TF-IDF + logistic-regression classification and extract NLP signals."""
    text = f"{title}. {description}".strip()
    pipeline = get_classifier()
    probabilities = pipeline.predict_proba([text])[0]
    classes = list(pipeline.classes_)
    ranked = sorted(zip(classes, probabilities), key=lambda item: item[1], reverse=True)
    predicted = ranked[0][0]
    confidence = float(ranked[0][1])
    urgency_score, urgency_level = _urgency(text)
    return {
        "predicted_category": predicted,
        "confidence": round(confidence, 4),
        "keywords": _keywords(text),
        "urgency_score": urgency_score,
        "urgency_level": urgency_level,
        "summary": _summary(description or text),
        "model_name": "tfidf-logreg-civic-v1",
        "model_mode": "statistical",
        "category_probabilities": {key: round(float(value), 4) for key, value in ranked},
        "notes": (
            "Trained classifier (not a hosted LLM). Predictions are advisory and "
            "subject to human review."
        ),
    }
