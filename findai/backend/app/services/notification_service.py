"""In-app notification service for MVP."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.models.models import Notification


def create_notification(
    db: Session,
    type: str,
    title: str,
    message: str = "",
    reference_id: str | None = None,
    user_id: str | None = None,
) -> Notification:
    """Create an in-app notification record.

    ``user_id=None`` creates a broadcast notification visible to every user;
    passing a ``user_id`` targets a single recipient.
    """
    notif = Notification(
        user_id=user_id,
        type=type,
        title=title,
        message=message,
        reference_id=reference_id,
    )
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return notif


def get_unread_notifications(db: Session, limit: int = 50, user_id: str | None = None):
    q = db.query(Notification).filter(Notification.read == False)  # noqa: E712
    if user_id:
        q = q.filter(_ownership_filter(user_id))
    return q.order_by(Notification.created_at.desc()).limit(limit).all()


def _ownership_filter(user_id: str):
    """Notifications addressed to this user plus global broadcasts."""
    from sqlalchemy import or_
    return or_(Notification.user_id == user_id, Notification.user_id.is_(None))


def mark_read(db: Session, notification_id: str):
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if notif:
        notif.read = True
        db.commit()
    return notif


def mark_all_read(db: Session, user_id: str | None = None):
    q = db.query(Notification).filter(Notification.read == False)  # noqa: E712
    if user_id:
        q = q.filter(_ownership_filter(user_id))
    q.update({Notification.read: True})
    db.commit()
