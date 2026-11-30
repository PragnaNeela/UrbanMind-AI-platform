from __future__ import annotations

import os
import tempfile

TEST_ROOT = tempfile.mkdtemp(prefix="urbanmind-test-")
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(TEST_ROOT, 'test.db')}"
os.environ["SEED_DEMO_DATA"] = "false"
os.environ["DEBUG"] = "true"
os.environ["IMAGE_MODEL_MODE"] = "demo"
os.environ["RATE_LIMIT_PER_MINUTE"] = "5000"
os.environ["SECRET_KEY"] = "test-secret-key"

import io  # noqa: E402
import uuid  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

from app.database import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.models import User  # noqa: E402


@pytest.fixture
def client() -> TestClient:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session


def make_admin(email: str = "admin@example.com") -> None:
    with SessionLocal() as session:
        user = session.query(User).filter(User.email == email).first()
        if user:
            user.role = "admin"
            session.commit()


@pytest.fixture
def citizen_token(client: TestClient) -> dict[str, str]:
    email = f"citizen-{uuid.uuid4().hex[:8]}@example.com"
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "CitizenPass123",
            "full_name": "Test Citizen",
        },
    )
    assert response.status_code == 201, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture
def admin_token(client: TestClient) -> dict[str, str]:
    email = f"admin-{uuid.uuid4().hex[:8]}@example.com"
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "AdminPass123",
            "full_name": "Test Admin",
        },
    )
    assert response.status_code == 201, response.text
    make_admin(email)
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "AdminPass123"},
    )
    assert login.status_code == 200, login.text
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def sample_image() -> tuple[tuple[str, tuple[str, bytes, str]], ...]:
    buffer = io.BytesIO()
    Image.new("RGB", (120, 90), (30, 90, 160)).save(buffer, format="PNG")
    return (("files", ("pothole.png", buffer.getvalue(), "image/png")),)
