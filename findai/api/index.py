"""Vercel serverless entry point for the FindAI FastAPI backend.

Vercel's filesystem is read-only except /tmp, so the database, uploads,
snapshots and downloaded face models live there. /tmp is per-instance and
temporary: this is a demo deployment — data resets when an instance is
recycled, and the demo accounts/cases are re-seeded automatically.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / "backend"
TMP = Path(os.environ.get("FINDAI_TMP", "/tmp/findai"))
TMP.mkdir(parents=True, exist_ok=True)

for key, value in {
    "DATABASE_URL": f"sqlite:///{TMP / 'findai.db'}",
    "UPLOAD_DIR": str(TMP / "uploads"),
    "SNAPSHOT_DIR": str(TMP / "snapshots"),
    "VIDEO_DIR": str(TMP / "videos"),
    "FACE_MODEL_DIR": str(TMP / "models"),
    "FACE_PROVIDER": "opencv",
    "STORAGE_PROVIDER": "local",
    "TRUST_PROXY_HEADERS": "true",
    "DEV_MODE": "false",
}.items():
    os.environ.setdefault(key, value)

os.chdir(TMP)  # any relative-path writes (e.g. .jwt_secret fallback) land in /tmp
sys.path.insert(0, str(BACKEND))
sys.path.insert(0, str(ROOT / "scripts"))

from app.database import SessionLocal, init_db  # noqa: E402
from app.main import app  # noqa: E402,F401  (Vercel serves this ASGI app)
from app.models.user import User  # noqa: E402

# Vercel does not run ASGI lifespan events reliably — initialise on import.
init_db()
_db = SessionLocal()
try:
    _empty = _db.query(User).count() == 0
finally:
    _db.close()
if _empty:
    from seed_demo import seed  # noqa: E402

    seed()
