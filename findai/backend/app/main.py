"""FindAI — FastAPI application entry point.

Start:
    cd findai/backend
    uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.database import init_db

# Configure logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown hooks."""
    logger.info("Initializing database...")
    init_db()
    logger.info("Database ready.")
    yield
    logger.info("Shutting down FindAI backend.")


app = FastAPI(
    title="FindAI API",
    description="AI-powered missing-person detection and recovery platform.",
    version="1.0.0",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Static files (uploads + snapshots) ────────────────────────
app.mount("/uploads", StaticFiles(directory=settings.upload_path), name="uploads")
app.mount("/snapshots", StaticFiles(directory=settings.snapshot_path), name="snapshots")

# ── Routes ────────────────────────────────────────────────────
from app.routes.auth import router as auth_router
from app.routes.admin import router as admin_router
from app.routes.missing import router as missing_router
from app.routes.found import router as found_router
from app.routes.matches import router as matches_router
from app.routes.cameras import router as cameras_router
from app.routes.alerts import router as alerts_router
from app.routes.dashboard import router as dashboard_router
from app.routes.ai import router as ai_router
from app.routes.notifications import router as notifications_router
from app.routes.live_camera import router as live_camera_router
from app.routes.public import router as public_router

app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(missing_router)
app.include_router(found_router)
app.include_router(matches_router)
app.include_router(cameras_router)
app.include_router(alerts_router)
app.include_router(dashboard_router)
app.include_router(ai_router)
app.include_router(notifications_router)
app.include_router(live_camera_router)
app.include_router(public_router)


# ── Health check ──────────────────────────────────────────────
@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "FindAI",
        "version": "1.0.0",
        "storage": settings.storage_provider,
        "face_provider": settings.face_provider,
    }


@app.get("/")
def root():
    return {
        "name": "FindAI",
        "tagline": "Every Face Matters. Every Second Counts.",
        "docs": "/docs",
    }
