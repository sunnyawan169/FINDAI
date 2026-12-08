"""Video processing service — camera simulation and frame analysis.

Processes prerecorded video files, detects faces, generates embeddings,
and creates camera alerts when matches exceed threshold.
"""

from __future__ import annotations

import logging
import tempfile
import threading
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import cv2
import numpy as np

from app.config import settings
from app.database import SessionLocal
from app.models.models import Camera, CameraAlert, MissingPerson
from app.services.face_service import FaceService, get_face_service
from app.services.matching_service import calculate_face_similarity, calculate_overall_score, calculate_age_compatibility
from app.services.notification_service import create_notification
from app.services.storage_service import get_storage
from app.utils.helpers import safe_filename

logger = logging.getLogger(__name__)

# ─── Active processing registry ──────────────────────────────

_active_cameras: dict[str, threading.Event] = {}


class VideoSource(ABC):
    """Base interface for video input."""

    @abstractmethod
    def open(self) -> cv2.VideoCapture:
        ...

    @abstractmethod
    def close(self):
        ...


class CameraSimulator(VideoSource):
    """MVP — processes a prerecorded video file."""

    def __init__(self, video_path: str):
        self.video_path = video_path
        self._cap: Optional[cv2.VideoCapture] = None

    def open(self) -> cv2.VideoCapture:
        self._cap = cv2.VideoCapture(self.video_path)
        return self._cap

    def close(self):
        if self._cap and self._cap.isOpened():
            self._cap.release()


class RTSPCameraSource(VideoSource):
    """Placeholder for future authorized RTSP camera integration."""

    def __init__(self, rtsp_url: str):
        self.rtsp_url = rtsp_url

    def open(self) -> cv2.VideoCapture:
        raise NotImplementedError("RTSP camera integration is not yet available.")

    def close(self):
        pass


def process_camera(camera_id: str, video_path: str, stop_event: threading.Event):
    """Background thread: process video frames and detect matches."""
    db = SessionLocal()
    try:
        camera = db.query(Camera).filter(Camera.id == camera_id).first()
        if not camera:
            logger.error(f"Camera {camera_id} not found")
            return

        camera.status = "PROCESSING"
        db.commit()

        source = CameraSimulator(video_path)
        cap = source.open()

        if not cap.isOpened():
            logger.error(f"Cannot open video: {video_path}")
            camera.status = "ERROR"
            db.commit()
            return

        frame_idx = 0
        frame_skip = max(1, settings.video_frame_skip)

        while not stop_event.is_set():
            ret, frame = cap.read()
            if not ret:
                break

            frame_idx += 1
            if frame_idx % frame_skip != 0:
                continue

            # Detect faces in frame
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            temp_path = Path(tempfile.gettempdir()) / f"cam_{camera_id}_frame_{frame_idx}.jpg"
            cv2.imwrite(str(temp_path), frame)

            fs = get_face_service()
            faces = fs.detect_faces(str(temp_path))
            if not faces:
                temp_path.unlink(missing_ok=True)
                continue

            # Process each detected face
            for face_info in faces:
                embedding = fs.generate_embedding(str(temp_path))
                if embedding is None:
                    continue

                # Search against missing persons
                missing_persons = db.query(MissingPerson).filter(
                    MissingPerson.face_embedding.isnot(None),
                    MissingPerson.status.in_(["MISSING", "POTENTIAL_MATCH"]),
                ).all()

                for mp in missing_persons:
                    mp_emb = FaceService.bytes_to_embedding(mp.face_embedding)
                    face_sim = calculate_face_similarity(embedding, mp_emb)

                    if face_sim < settings.face_match_threshold:
                        continue

                    age_sc = calculate_age_compatibility(None, mp.age)
                    overall = calculate_overall_score(face_sim, age_sc)

                    # Save snapshot
                    snap_filename = safe_filename(f"alert_{camera_id}_{frame_idx}.jpg")
                    snap_url = get_storage().upload_snapshot(str(temp_path), snap_filename)

                    # Create alert
                    alert = CameraAlert(
                        camera_id=camera_id,
                        missing_person_id=mp.id,
                        snapshot_url=snap_url,
                        similarity_score=round(overall, 4),
                        latitude=camera.latitude,
                        longitude=camera.longitude,
                        detected_at=datetime.now(timezone.utc),
                        status="NEW",
                    )
                    db.add(alert)

                    if mp.status == "MISSING":
                        mp.status = "POTENTIAL_MATCH"

                    # Create notification
                    create_notification(
                        db,
                        type="ALERT",
                        title=f"Potential Match: {mp.name}",
                        message=f"Camera {camera.camera_name} at {camera.location}. "
                                f"Match Score: {overall * 100:.1f}%. "
                                f"HUMAN VERIFICATION REQUIRED.",
                        reference_id=mp.id,
                    )
                    db.commit()
                    logger.info(f"Alert created for {mp.name} on camera {camera.camera_name}")

            temp_path.unlink(missing_ok=True)

        source.close()
        camera.status = "IDLE"
        db.commit()

    except Exception as e:
        logger.error(f"Camera processing error: {e}")
        try:
            cam = db.query(Camera).filter(Camera.id == camera_id).first()
            if cam:
                cam.status = "ERROR"
                db.commit()
        except Exception:
            pass
    finally:
        db.close()
        _active_cameras.pop(camera_id, None)


def start_camera_processing(camera_id: str, video_path: str) -> bool:
    """Start background video processing for a camera. Returns True if started."""
    if camera_id in _active_cameras:
        return False  # Already running

    stop_event = threading.Event()
    _active_cameras[camera_id] = stop_event
    thread = threading.Thread(
        target=process_camera,
        args=(camera_id, video_path, stop_event),
        daemon=True,
    )
    thread.start()
    return True


def stop_camera_processing(camera_id: str) -> bool:
    """Stop background video processing for a camera."""
    stop_event = _active_cameras.get(camera_id)
    if stop_event:
        stop_event.set()
        return True
    return False


def is_camera_processing(camera_id: str) -> bool:
    return camera_id in _active_cameras
