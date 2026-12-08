"""Test setup: isolated temp database + folders, and a fake face engine.

The fake engine maps an image's average colour to a deterministic embedding,
so "same colour" = same person and a plain grey image = "no face". This lets
the full register -> match -> verify flow run without InsightFace installed.
"""

from __future__ import annotations

import io
import os
import secrets
import tempfile
from pathlib import Path

import numpy as np
import pytest

# ── Environment MUST be set before the app is imported ───────────
_TMP = Path(tempfile.mkdtemp(prefix="findai-test-"))
os.environ.update({
    "DATABASE_URL": f"sqlite:///{(_TMP / 'test.db').as_posix()}",
    "UPLOAD_DIR": str(_TMP / "uploads"),
    "SNAPSHOT_DIR": str(_TMP / "snapshots"),
    "VIDEO_DIR": str(_TMP / "videos"),
    "JWT_SECRET_KEY": secrets.token_urlsafe(48),
    "DEV_MODE": "true",
    "RATE_LIMIT_ENABLED": "false",
    "SMTP_USER": "",
    "SMTP_PASSWORD": "",
    "DASHSCOPE_API_KEY": "",
})

from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

from app.database import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.models.user import User  # noqa: E402
from app.services import face_service as fs_module  # noqa: E402
from app.services.auth_service import hash_password  # noqa: E402
from app.utils.rate_limit import reset_rate_limits  # noqa: E402


class FakeFaceService(fs_module.FaceService):
    def __init__(self):  # skip real model loading
        pass

    available = True
    provider_name = "fake"

    @staticmethod
    def _rgb(img: np.ndarray | Image.Image) -> tuple[int, int, int]:
        arr = np.asarray(img.convert("RGB") if isinstance(img, Image.Image) else img, dtype=np.float32)
        return tuple(int(round(v / 32)) for v in arr.reshape(-1, 3).mean(axis=0))

    def _is_face(self, rgb) -> bool:
        return not (rgb[0] == rgb[1] == rgb[2])  # grey = no face

    def detect_faces(self, image_path):
        rgb = self._rgb(Image.open(image_path))
        return [{"bbox": [0, 0, 10, 10], "det_score": 0.99}] if self._is_face(rgb) else []

    def generate_embedding(self, image_path):
        return self._embed(self._rgb(Image.open(image_path)))

    def generate_embedding_from_face(self, face_image):
        return self._embed(self._rgb(face_image))

    def _embed(self, rgb):
        if not self._is_face(rgb):
            return None
        rng = np.random.default_rng(abs(hash(rgb)) % (2**32))
        v = rng.normal(size=512).astype(np.float32)
        return v / np.linalg.norm(v)


def make_jpeg(color: tuple[int, int, int]) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (200, 200), color).save(buf, "JPEG", quality=95)
    return buf.getvalue()


RED, BLUE, GREY = (220, 30, 30), (30, 30, 220), (128, 128, 128)


@pytest.fixture(scope="session")
def client():
    fs_module._face_service_instance = FakeFaceService()
    with TestClient(app) as c:
        db = SessionLocal()
        for email, name, role, pw in [
            ("super@test.com", "Super Admin", "SUPER_ADMIN", "superpass1"),
            ("admin@test.com", "Admin", "ADMIN", "adminpass1"),
            ("user@test.com", "User", "USER", "userpass1"),
            ("other@test.com", "Other", "USER", "otherpass1"),
        ]:
            db.add(User(email=email, name=name, role=role, password_hash=hash_password(pw)))
        db.commit()
        db.close()
        yield c


def _token(client, email, pw):
    r = client.post("/api/auth/login", json={"email": email, "password": pw})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(scope="session")
def super_h(client):
    return _token(client, "super@test.com", "superpass1")


@pytest.fixture(scope="session")
def admin_h(client):
    return _token(client, "admin@test.com", "adminpass1")


@pytest.fixture(scope="session")
def user_h(client):
    return _token(client, "user@test.com", "userpass1")


@pytest.fixture(scope="session")
def other_h(client):
    return _token(client, "other@test.com", "otherpass1")


@pytest.fixture
def rate_limited(monkeypatch):
    from app.config import settings
    reset_rate_limits()
    monkeypatch.setattr(settings, "rate_limit_enabled", True)
    yield
    reset_rate_limits()


@pytest.fixture
def video_dir():
    from app.config import settings
    return settings.video_path
