"""Camera routes — CRUD + start/stop simulation.

Security: viewing requires login; creating/starting/stopping requires an admin.
A camera's video source must be a video file inside settings.video_dir — URLs
and arbitrary server paths are rejected, so the server can't be made to read
local files or connect to internal network addresses.
"""

from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.models import Camera
from app.schemas.schemas import CameraCreate
from app.services.audit_service import record_audit
from app.services.auth_service import get_current_user, require_admin
from app.services.video_service import is_camera_processing, start_camera_processing, stop_camera_processing

router = APIRouter(prefix="/api/cameras", tags=["Cameras"])

ALLOWED_VIDEO_EXT = {".mp4", ".avi", ".mov", ".mkv", ".webm"}


def resolve_video_source(name: str | None) -> Path | None:
    """Map a stored video name to a file inside video_dir, or raise 400."""
    if not name:
        return None
    base = settings.video_path.resolve()
    candidate = (base / Path(name).name).resolve()  # strip any directories
    if Path(name).name != name or "://" in name:
        raise HTTPException(status_code=400, detail="Video source must be a file name inside the videos folder (no paths or URLs).")
    if candidate.parent != base:
        raise HTTPException(status_code=400, detail="Invalid video source.")
    if candidate.suffix.lower() not in ALLOWED_VIDEO_EXT:
        raise HTTPException(status_code=400, detail=f"Video must be one of: {', '.join(sorted(ALLOWED_VIDEO_EXT))}.")
    if not candidate.is_file():
        raise HTTPException(status_code=400, detail=f"Video file '{name}' not found in the videos folder.")
    return candidate


def _cam_to_dict(c: Camera) -> dict:
    return {
        "id": c.id, "camera_name": c.camera_name, "location": c.location,
        "latitude": c.latitude, "longitude": c.longitude, "status": c.status,
        "source_type": c.source_type, "video_source": c.video_source, "created_at": c.created_at,
        "is_processing": is_camera_processing(c.id),
    }


@router.post("", status_code=201)
def create_camera(data: CameraCreate, db: Session = Depends(get_db), admin=Depends(require_admin)):
    resolve_video_source(data.video_source)  # validates; raises 400 if unsafe
    cam = Camera(
        camera_name=data.camera_name,
        location=data.location,
        latitude=data.latitude,
        longitude=data.longitude,
        source_type="SIMULATED",
        video_source=data.video_source,
        status="IDLE",
    )
    db.add(cam)
    db.flush()
    record_audit(db, admin, "CAMERA_CREATE", "camera", cam.id,
                 {"camera_name": cam.camera_name, "video_source": cam.video_source})
    db.commit()
    db.refresh(cam)
    return {"success": True, "data": _cam_to_dict(cam)}


@router.get("")
def list_cameras(skip: int = 0, limit: int = 100, db: Session = Depends(get_db), user=Depends(get_current_user)):
    limit = max(1, min(limit, 500))
    cameras = db.query(Camera).order_by(Camera.created_at.desc()).offset(skip).limit(limit).all()
    return [_cam_to_dict(c) for c in cameras]


@router.get("/{camera_id}")
def get_camera(camera_id: str, db: Session = Depends(get_db), user=Depends(get_current_user)):
    cam = db.query(Camera).filter(Camera.id == camera_id).first()
    if not cam:
        raise HTTPException(status_code=404, detail="Camera not found.")
    return _cam_to_dict(cam)


@router.post("/{camera_id}/start")
def start_camera(camera_id: str, db: Session = Depends(get_db), admin=Depends(require_admin)):
    cam = db.query(Camera).filter(Camera.id == camera_id).first()
    if not cam:
        raise HTTPException(status_code=404, detail="Camera not found.")
    if not cam.video_source:
        raise HTTPException(status_code=400, detail="No video source configured for this camera.")
    if is_camera_processing(camera_id):
        raise HTTPException(status_code=400, detail="Camera is already processing.")

    video_file = resolve_video_source(cam.video_source)
    started = start_camera_processing(camera_id, str(video_file))
    if not started:
        raise HTTPException(status_code=500, detail="Failed to start camera processing.")

    cam.status = "PROCESSING"
    record_audit(db, admin, "CAMERA_START", "camera", cam.id, {"camera_name": cam.camera_name})
    db.commit()
    return {"success": True, "message": f"Camera {cam.camera_name} started processing."}


@router.post("/{camera_id}/stop")
def stop_camera(camera_id: str, db: Session = Depends(get_db), admin=Depends(require_admin)):
    cam = db.query(Camera).filter(Camera.id == camera_id).first()
    if not cam:
        raise HTTPException(status_code=404, detail="Camera not found.")

    stop_camera_processing(camera_id)
    cam.status = "IDLE"
    record_audit(db, admin, "CAMERA_STOP", "camera", cam.id, {"camera_name": cam.camera_name})
    db.commit()
    return {"success": True, "message": f"Camera {cam.camera_name} stopped."}
