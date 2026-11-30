from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import sample_image


def create_report(client: TestClient, headers: dict[str, str], title: str = "Deep pothole on main road") -> dict:
    data = {
        "title": title,
        "description": "There is a deep pothole on the main road near the market. It is very dangerous for cyclists.",
        "category": "road_damage",
        "latitude": "28.6139",
        "longitude": "77.2090",
        "address": "12 Test Street",
        "city": "Sample City",
        "district": "Central",
        "gps_used": "true",
    }
    response = client.post(
        "/api/v1/reports", headers=headers, data=data, files=sample_image()
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_report_creation_with_image_and_ai(client: TestClient, citizen_token: dict[str, str]) -> None:
    report = create_report(client, citizen_token)
    assert report["reference"].startswith("UM-")
    assert report["status"] == "submitted"
    assert report["is_demo_data"] is False
    assert len(report["images"]) == 1
    assert report["images"][0]["url"].startswith("/uploads/")

    types = {item["analysis_type"] for item in report["analyses"]}
    assert {"nlp", "image", "duplicate"}.issubset(types)
    image_analysis = next(item for item in report["analyses"] if item["analysis_type"] == "image")
    assert image_analysis["model_mode"] == "demo"
    assert image_analysis["predicted_category"] in {
        "road_damage", "garbage", "water_leak", "drainage", "streetlight",
        "traffic", "public_infrastructure", "other",
    }

    nlp_analysis = next(item for item in report["analyses"] if item["analysis_type"] == "nlp")
    assert nlp_analysis["keywords"]
    assert nlp_analysis["summary"]
    assert 0 <= nlp_analysis["urgency_score"] <= 1


def test_report_validation_and_ownership(client: TestClient, citizen_token: dict[str, str]) -> None:
    response = client.post(
        "/api/v1/reports",
        headers=citizen_token,
        data={
            "title": "Short",
            "description": "too short",
            "category": "not_a_category",
            "latitude": "28.6",
            "longitude": "77.2",
        },
    )
    assert response.status_code == 422

    other_email = "other@example.com"
    client.post(
        "/api/v1/auth/register",
        json={"email": other_email, "password": "OtherPass123", "full_name": "Other User"},
    )
    login = client.post("/api/v1/auth/login", json={"email": other_email, "password": "OtherPass123"})
    other_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    report = create_report(client, citizen_token)
    denied = client.get(f"/api/v1/reports/{report['id']}", headers=other_headers)
    assert denied.status_code == 403


def test_admin_status_update_notifications_and_ai_correction(
    client: TestClient, citizen_token: dict[str, str], admin_token: dict[str, str]
) -> None:
    report = create_report(client, citizen_token)
    updated = client.patch(
        f"/api/v1/reports/{report['id']}/status",
        headers=admin_token,
        json={"status": "verified", "note": "Confirmed by field team"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "verified"

    history = updated.json()["status_history"]
    assert any(item["to_status"] == "verified" for item in history)

    corrected = client.post(
        f"/api/v1/reports/{report['id']}/ai-correction",
        headers=admin_token,
        json={"predicted_category": "drainage", "note": "Photo shows a blocked drain"},
    )
    assert corrected.status_code == 200
    assert corrected.json()["category"] == "drainage"

    notifications = client.get("/api/v1/notifications", headers=citizen_token)
    assert notifications.status_code == 200
    assert any(item["type"] == "status_update" for item in notifications.json())
