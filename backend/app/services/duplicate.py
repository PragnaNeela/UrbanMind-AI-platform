from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.cluster import DBSCAN
from sklearn.feature_extraction.text import TfidfVectorizer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Report
from app.utils.geo import centroid, haversine_meters, proximity_score

RADIUS_M = 350.0
TEXT_WEIGHT = 0.65
GEO_WEIGHT = 0.35


def _report_text(report: Report) -> str:
    return f"{report.title}. {report.description}"


def _load_reports(db: Session, limit: int = 500) -> list[Report]:
    return list(db.scalars(select(Report).order_by(Report.created_at.desc()).limit(limit)).all())


def _similarity_matrices(reports: list[Report]) -> tuple[np.ndarray, np.ndarray]:
    texts = [_report_text(report) for report in reports]
    if len(reports) < 2:
        return np.zeros((len(reports), len(reports))), np.zeros((len(reports), len(reports)))

    vectorizer = TfidfVectorizer(
        lowercase=True, ngram_range=(1, 2), sublinear_tf=True, strip_accents="unicode"
    )
    matrix = vectorizer.fit_transform(texts)
    text_sim = (matrix @ matrix.T).toarray()

    distances = np.zeros((len(reports), len(reports)), dtype=float)
    for i, first in enumerate(reports):
        for j in range(i + 1, len(reports)):
            second = reports[j]
            distance = haversine_meters(
                first.location.latitude,
                first.location.longitude,
                second.location.latitude,
                second.location.longitude,
            )
            distances[i, j] = distances[j, i] = distance
    return text_sim, distances


def find_similar_reports(db: Session, report: Report, limit: int = 5) -> list[dict[str, Any]]:
    """Return reports that look like duplicates of the given report."""
    others = [item for item in _load_reports(db) if item.id != report.id]
    if not others:
        return []
    reports = [report, *others]
    text_sim, distances = _similarity_matrices(reports)
    results: list[dict[str, Any]] = []
    for index, other in enumerate(others, start=1):
        distance = float(distances[0, index])
        text_score = float(text_sim[0, index])
        geo_score = proximity_score(distance, RADIUS_M)
        score = TEXT_WEIGHT * text_score + GEO_WEIGHT * geo_score
        if score < 0.35:
            continue
        results.append(
            {
                "report_id": other.id,
                "reference": other.reference,
                "title": other.title,
                "score": round(score, 3),
                "text_similarity": round(text_score, 3),
                "distance_meters": round(distance, 1),
                "reason": (
                    f"Text similarity {text_score:.0%}, {distance:.0f} m away"
                    if geo_score > 0
                    else f"Text similarity {text_score:.0%} (far apart geographically)"
                ),
            }
        )
    results.sort(key=lambda item: item["score"], reverse=True)
    return results[:limit]


def build_duplicate_groups(
    db: Session, threshold: float = 0.58, max_groups: int = 6
) -> list[dict[str, Any]]:
    """Group recurring reports using combined text similarity and geographic distance."""
    reports = _load_reports(db)
    if len(reports) < 2:
        return []
    text_sim, distances = _similarity_matrices(reports)
    count = len(reports)
    parent = list(range(count))

    def find(item: int) -> int:
        while parent[item] != item:
            parent[item] = parent[parent[item]]
            item = parent[item]
        return item

    def union(a: int, b: int) -> None:
        root_a, root_b = find(a), find(b)
        if root_a != root_b:
            parent[root_b] = root_a

    for i in range(count):
        for j in range(i + 1, count):
            geo_score = proximity_score(float(distances[i, j]), RADIUS_M)
            score = TEXT_WEIGHT * float(text_sim[i, j]) + GEO_WEIGHT * geo_score
            if score >= threshold:
                union(i, j)

    buckets: dict[int, list[int]] = {}
    for index in range(count):
        buckets.setdefault(find(index), []).append(index)

    groups: list[dict[str, Any]] = []
    for members in buckets.values():
        if len(members) < 2:
            continue
        scores: list[float] = []
        for a_pos, a in enumerate(members):
            for b in members[a_pos + 1 :]:
                scores.append(
                    TEXT_WEIGHT * float(text_sim[a, b])
                    + GEO_WEIGHT * proximity_score(float(distances[a, b]), RADIUS_M)
                )
        points = [
            (reports[index].location.latitude, reports[index].location.longitude)
            for index in members
        ]
        lat, lng = centroid(points)
        categories: dict[str, int] = {}
        for index in members:
            category = reports[index].category
            categories[category] = categories.get(category, 0) + 1
        groups.append(
            {
                "score": round(float(np.mean(scores)), 3) if scores else 0.0,
                "reason": "Recurring/similar complaints detected by TF-IDF similarity and geographic proximity",
                "latitude": round(lat, 6),
                "longitude": round(lng, 6),
                "categories": categories,
                "report_ids": [reports[index].id for index in members],
                "references": [reports[index].reference for index in members],
                "count": len(members),
                "district": reports[members[0]].location.district,
                "is_demo_based": any(reports[index].is_demo_data for index in members),
            }
        )
    groups.sort(key=lambda item: (item["count"], item["score"]), reverse=True)
    return groups[:max_groups]


def cluster_reports(db: Session, radius_m: float = 300.0) -> list[dict[str, Any]]:
    """Spatial DBSCAN clustering of reports (recurring issue hotspots)."""
    reports = _load_reports(db)
    if len(reports) < 2:
        return []
    _, distances = _similarity_matrices(reports)
    labels = DBSCAN(eps=radius_m, min_samples=2, metric="precomputed").fit_predict(distances)
    clusters: dict[int, list[int]] = {}
    for index, label in enumerate(labels):
        if label == -1:
            continue
        clusters.setdefault(int(label), []).append(index)

    result: list[dict[str, Any]] = []
    for members in clusters.values():
        points = [
            (reports[index].location.latitude, reports[index].location.longitude)
            for index in members
        ]
        lat, lng = centroid(points)
        categories: dict[str, int] = {}
        for index in members:
            category = reports[index].category
            categories[category] = categories.get(category, 0) + 1
        result.append(
            {
                "latitude": round(lat, 6),
                "longitude": round(lng, 6),
                "count": len(members),
                "categories": categories,
                "report_ids": [reports[index].id for index in members],
                "district": reports[members[0]].location.district,
            }
        )
    result.sort(key=lambda item: item["count"], reverse=True)
    return result[:10]
