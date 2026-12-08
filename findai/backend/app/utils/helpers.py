"""File, image and ID-sequence utility helpers."""

from __future__ import annotations

import secrets
import threading
import uuid
from datetime import datetime
from pathlib import Path

from PIL import Image


def safe_filename(original: str) -> str:
    """Generate a UUID-based safe filename preserving the extension."""
    ext = Path(original).suffix.lower()
    if ext not in (".jpg", ".jpeg", ".png", ".webp"):
        ext = ".jpg"
    return f"{uuid.uuid4().hex}{ext}"


def validate_image_file(content_type: str | None, size: int, max_mb: int, allowed_types: list[str]) -> str | None:
    """Return an error message string if the file is invalid, else None."""
    if not content_type or content_type not in allowed_types:
        return f"Invalid file type '{content_type}'. Allowed: {', '.join(allowed_types)}"
    max_bytes = max_mb * 1024 * 1024
    if size > max_bytes:
        return f"File too large ({size / 1024 / 1024:.1f} MB). Maximum: {max_mb} MB"
    return None


def resize_image(image_path: str | Path, max_size: int = 800) -> None:
    """Resize image in-place if larger than max_size on any side."""
    img = Image.open(image_path)
    if img.width > max_size or img.height > max_size:
        img.thumbnail((max_size, max_size), Image.LANCZOS)
        img.save(image_path)


# Serialises "generate ID -> insert -> commit" so two simultaneous reports in
# this process can never receive the same case ID. (The UNIQUE constraint on
# case_id still protects against collisions across multiple processes.)
id_lock = threading.Lock()

_TRACKING_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O/1/I confusion


def generate_case_id(db_session) -> str:
    """Generate the next sequential internal case ID like MP-0001.

    Uses a single indexed query (longest, then highest) instead of loading every
    row. Call while holding `id_lock` and commit before releasing it.
    """
    from sqlalchemy import func
    from app.models.models import MissingPerson

    last = (
        db_session.query(MissingPerson.case_id)
        .filter(MissingPerson.case_id.like("MP-%"))
        .order_by(func.length(MissingPerson.case_id).desc(), MissingPerson.case_id.desc())
        .first()
    )
    highest = 0
    if last and last[0][3:].isdigit():
        highest = int(last[0][3:])
    return f"MP-{highest + 1:04d}"


def generate_tracking_id(db_session, prefix: str) -> str:
    """Generate a random, non-guessable public tracking ID like MIS-2026-7K3QX9PA.

    Random (not sequential) so complaints cannot be enumerated by counting up.
    prefix: "MIS" for missing-person complaints, "FND" for found-person complaints.
    """
    from app.models.models import FoundPerson, MissingPerson

    model = MissingPerson if prefix == "MIS" else FoundPerson
    for _ in range(10):
        code = "".join(secrets.choice(_TRACKING_ALPHABET) for _ in range(8))
        tid = f"{prefix}-{datetime.now().year}-{code}"
        if not db_session.query(model.id).filter(model.tracking_id == tid).first():
            return tid
    raise RuntimeError("Could not allocate a unique tracking ID.")