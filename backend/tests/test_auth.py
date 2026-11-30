from __future__ import annotations

import uuid

from fastapi.testclient import TestClient


def test_health_and_model_transparency(client: TestClient) -> None:
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["status"] == "healthy"

    status = client.get("/api/v1/system/model-status")
    assert status.status_code == 200
    body = status.json()
    assert body["image_mode"] == "demo"
    assert body["is_real_model"] is False


def test_registration_login_and_profile(client: TestClient) -> None:
    email = f"new-{uuid.uuid4().hex[:8]}@example.com"
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "StrongPass123", "full_name": "New User"},
    )
    assert response.status_code == 201
    token = response.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == email
    assert me.json()["role"] == "citizen"

    duplicate = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "StrongPass123", "full_name": "Duplicate"},
    )
    assert duplicate.status_code == 409

    weak = client.post(
        "/api/v1/auth/register",
        json={"email": f"weak-{uuid.uuid4().hex[:8]}@example.com", "password": "alllowercase", "full_name": "Weak"},
    )
    assert weak.status_code == 422

    wrong = client.post("/api/v1/auth/login", json={"email": email, "password": "WrongPass123"})
    assert wrong.status_code == 401

    updated = client.patch(
        "/api/v1/auth/me", headers=headers, json={"full_name": "Renamed User"}
    )
    assert updated.status_code == 200
    assert updated.json()["full_name"] == "Renamed User"


def test_logout_and_protected_routes(client: TestClient) -> None:
    protected = client.get("/api/v1/reports")
    assert protected.status_code == 401
    logout = client.post("/api/v1/auth/logout")
    assert logout.status_code == 200
