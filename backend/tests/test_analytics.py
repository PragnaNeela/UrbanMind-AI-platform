from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import sample_image


def submit(client: TestClient, headers: dict[str, str], title: str, description: str) -> str:
    response = client.post(
        "/api/v1/reports",
        headers=headers,
        data={
            "title": title,
            "description": description,
            "category": "garbage",
            "latitude": "28.6139",
            "longitude": "77.2090",
            "district": "Central",
        },
        files=sample_image(),
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_map_is_public_and_privacy_preserving(client: TestClient, citizen_token: dict[str, str]) -> None:
    submit(client, citizen_token, "Garbage pile not collected", "Garbage has been lying here for days near the market.")
    response = client.get("/api/v1/map/reports")
    assert response.status_code == 200
    body = response.json()
    assert body["total"] >= 1
    marker = body["markers"][0]
    assert set(marker.keys()).isdisjoint({"email", "citizen_name", "full_name", "hashed_password"})
    assert "clusters" in body

    detail = client.get(f"/api/v1/map/reports/{marker['id']}")
    assert detail.status_code == 200
    assert "email" not in detail.json()


def test_analytics_forecasts_and_duplicate_detection(
    client: TestClient, citizen_token: dict[str, str], admin_token: dict[str, str]
) -> None:
    submit(client, citizen_token, "Garbage pile not collected", "Garbage has been lying here for days near the market.")
    submit(client, citizen_token, "Garbage pile not collected", "Garbage has been lying here for days near the market.")

    analytics = client.get("/api/v1/analytics/dashboard")
    assert analytics.status_code == 200
    body = analytics.json()
    assert body["summary"]["total_reports"] >= 2
    assert any(item["key"] == "garbage" for item in body["by_category"])
    assert len(body["monthly"]) >= 1
    assert all(point["predicted"] is False for point in body["monthly"])
    assert all(point["predicted"] is True for point in body["forecasts"])
    assert any("not verified" in caveat.lower() or "estimates" in caveat.lower() for caveat in body["caveats"])
    assert len(body["duplicate_groups"]) >= 1

    predictions = client.post("/api/v1/analytics/predictions/generate", headers=admin_token)
    assert predictions.status_code == 200, predictions.text
    assert predictions.json()["records"] >= 1


def test_admin_exports(client: TestClient, citizen_token: dict[str, str], admin_token: dict[str, str]) -> None:
    submit(client, citizen_token, "Garbage pile not collected", "Garbage has been lying here for days near the market.")
    csv = client.get("/api/v1/analytics/export/csv", headers=admin_token)
    assert csv.status_code == 200
    assert "reference,title,category" in csv.text
    assert "garbage" in csv.text

    pdf = client.get("/api/v1/analytics/export/pdf", headers=admin_token)
    assert pdf.status_code == 200
    assert pdf.content.startswith(b"%PDF")

    denied = client.get("/api/v1/analytics/export/csv", headers=citizen_token)
    assert denied.status_code == 403
