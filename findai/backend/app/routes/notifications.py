"""Notification routes — in-app notifications for MVP."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import Notification
from app.models.user import User
from app.services.auth_service import get_current_user
from app.services.notification_service import get_unread_notifications, mark_all_read, mark_read

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


def _to_dict(n: Notification) -> dict:
    return {
        "id": n.id, "type": n.type, "title": n.title, "message": n.message,
        "reference_id": n.reference_id, "read": n.read, "created_at": n.created_at,
    }


@router.get("")
def list_notifications(
    unread_only: bool = False,
    limit: int = 50,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Notifications addressed to the current user plus global broadcasts."""
    limit = max(1, min(limit, 200))
    if unread_only:
        notifs = get_unread_notifications(db, limit=limit, user_id=user.id)
    else:
        notifs = (
            db.query(Notification)
            .filter(or_(Notification.user_id == user.id, Notification.user_id.is_(None)))
            .order_by(Notification.created_at.desc())
            .limit(limit)
            .all()
        )
    return [_to_dict(n) for n in notifs]


@router.post("/{notification_id}/read")
def mark_notification_read(notification_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    # Users may only mark their own (or broadcast) notifications as read.
    owned = db.query(Notification).filter(
        Notification.id == notification_id,
        or_(Notification.user_id == user.id, Notification.user_id.is_(None)),
    ).first()
    n = mark_read(db, notification_id) if owned else None
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found.")
    return {"success": True}


@router.post("/read-all")
def mark_all_as_read(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    mark_all_read(db, user_id=user.id)
    return {"success": True, "message": "All notifications marked as read."}
