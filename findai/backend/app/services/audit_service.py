"""Audit trail + privacy helpers."""

from __future__ import annotations

import json
import re
from typing import Any, Optional

from sqlalchemy.orm import Session

from app.models.models import AuditLog


def record_audit(
    db: Session,
    actor,
    action: str,
    entity_type: str,
    entity_id: Optional[str],
    details: Optional[dict[str, Any]] = None,
) -> None:
    """Add an audit row to the session (committed by the caller)."""
    db.add(AuditLog(
        actor_id=getattr(actor, "id", None),
        actor_email=getattr(actor, "email", None),
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=json.dumps(details, default=str) if details else None,
    ))


def is_admin(user) -> bool:
    return bool(user) and getattr(user, "role", None) in ("ADMIN", "SUPER_ADMIN")


# Public complaints append a "--- Complainant Profile ---" / "--- Finder Profile ---"
# block (CNIC, phone, email) to the description. Only admins may see it.
_PROFILE_RE = re.compile(r"\n*-{3}\s*(Complainant|Finder) Profile.*", re.DOTALL)


def redact_description(description: Optional[str], viewer) -> Optional[str]:
    if description is None or is_admin(viewer):
        return description
    return _PROFILE_RE.sub("", description).rstrip() or None
