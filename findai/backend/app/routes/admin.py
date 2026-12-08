"""Admin routes — analytics, user management, system stats."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, text
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import AuditLog, Camera, CameraAlert, FoundPerson, Match, MissingPerson
from app.models.user import User
from app.services.auth_service import require_admin, require_super_admin

router = APIRouter(prefix="/api/admin", tags=["Admin"])


@router.get("/stats")
def admin_stats(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Extended dashboard stats for admin."""
    total_missing = db.query(func.count(MissingPerson.id)).scalar() or 0
    total_found = db.query(func.count(FoundPerson.id)).scalar() or 0
    potential_matches = db.query(func.count(Match.id)).filter(Match.status == "POTENTIAL").scalar() or 0
    verified_matches = db.query(func.count(Match.id)).filter(Match.status == "VERIFIED").scalar() or 0
    rejected_matches = db.query(func.count(Match.id)).filter(Match.status == "REJECTED").scalar() or 0
    active_cameras = db.query(func.count(Camera.id)).filter(Camera.status.in_(["PROCESSING", "IDLE"])).scalar() or 0
    active_alerts = db.query(func.count(CameraAlert.id)).filter(CameraAlert.status.in_(["NEW", "UNDER_REVIEW"])).scalar() or 0
    resolved_cases = db.query(func.count(MissingPerson.id)).filter(MissingPerson.status == "RESOLVED").scalar() or 0
    total_users = db.query(func.count(User.id)).scalar() or 0

    return {
        "total_missing": total_missing,
        "total_found": total_found,
        "potential_matches": potential_matches,
        "verified_matches": verified_matches,
        "rejected_matches": rejected_matches,
        "active_cameras": active_cameras,
        "active_alerts": active_alerts,
        "resolved_cases": resolved_cases,
        "total_users": total_users,
    }


@router.get("/analytics/status-distribution")
def status_distribution(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Pie chart data: missing person status breakdown."""
    rows = (
        db.query(MissingPerson.status, func.count(MissingPerson.id))
        .group_by(MissingPerson.status)
        .all()
    )
    return [{"name": row[0].replace("_", " ").title(), "value": row[1]} for row in rows]


@router.get("/analytics/timeline")
def reports_timeline(
    days: int = 30,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Line chart: reports per day over the last N days."""
    days = max(1, min(days, 365))
    since = (datetime.now(timezone.utc) - timedelta(days=days)).replace(tzinfo=None)

    # date() works on both SQLite and PostgreSQL (Supabase)
    missing = (
        db.query(func.date(MissingPerson.created_at).label("day"), func.count(MissingPerson.id))
        .filter(MissingPerson.created_at >= since)
        .group_by("day")
        .order_by("day")
        .all()
    )
    found = (
        db.query(func.date(FoundPerson.created_at).label("day"), func.count(FoundPerson.id))
        .filter(FoundPerson.created_at >= since)
        .group_by("day")
        .order_by("day")
        .all()
    )

    # Merge into a combined timeline
    data = {}
    for row in missing:
        day = str(row[0])
        data.setdefault(day, {"date": day, "missing": 0, "found": 0})
        data[day]["missing"] = row[1]
    for row in found:
        day = str(row[0])
        data.setdefault(day, {"date": day, "missing": 0, "found": 0})
        data[day]["found"] = row[1]

    return sorted(data.values(), key=lambda x: x["date"])


@router.get("/analytics/gender-distribution")
def gender_distribution(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Bar chart: gender breakdown of missing persons."""
    rows = (
        db.query(MissingPerson.gender, func.count(MissingPerson.id))
        .group_by(MissingPerson.gender)
        .all()
    )
    return [{"name": row[0] or "Unknown", "value": row[1]} for row in rows]


@router.get("/analytics/city-distribution")
def city_distribution(
    limit: int = 10,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Bar chart: top cities with most missing person reports."""
    rows = (
        db.query(MissingPerson.city, func.count(MissingPerson.id))
        .filter(MissingPerson.city.isnot(None))
        .group_by(MissingPerson.city)
        .order_by(func.count(MissingPerson.id).desc())
        .limit(limit)
        .all()
    )
    return [{"name": row[0] or "Unknown", "value": row[1]} for row in rows]


@router.get("/analytics/age-distribution")
def age_distribution(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Bar chart: age group distribution."""
    ages = db.query(MissingPerson.age).filter(MissingPerson.age.isnot(None)).all()
    groups = {"0-12": 0, "13-17": 0, "18-25": 0, "26-40": 0, "41-60": 0, "60+": 0}
    for (age,) in ages:
        if age <= 12:
            groups["0-12"] += 1
        elif age <= 17:
            groups["13-17"] += 1
        elif age <= 25:
            groups["18-25"] += 1
        elif age <= 40:
            groups["26-40"] += 1
        elif age <= 60:
            groups["41-60"] += 1
        else:
            groups["60+"] += 1
    return [{"name": k, "value": v} for k, v in groups.items()]


@router.get("/analytics/match-scores")
def match_score_distribution(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Histogram data: distribution of match overall scores."""
    scores = (
        db.query(Match.overall_match_score)
        .filter(Match.overall_match_score.isnot(None))
        .all()
    )
    # Bucket into 10% ranges
    buckets = {f"{i*10}-{(i+1)*10}%": 0 for i in range(10)}
    for (s,) in scores:
        idx = min(int(s * 10), 9)
        key = f"{idx*10}-{(idx+1)*10}%"
        buckets[key] += 1
    return [{"name": k, "value": v} for k, v in buckets.items()]


@router.get("/audit-log")
def audit_log(
    entity_id: str | None = None,
    skip: int = 0,
    limit: int = 100,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    """Who changed or deleted what (case edits/deletes, camera changes). Super admin only."""
    limit = max(1, min(limit, 500))
    q = db.query(AuditLog)
    if entity_id:
        q = q.filter(AuditLog.entity_id == entity_id)
    rows = q.order_by(AuditLog.timestamp.desc()).offset(skip).limit(limit).all()
    return [
        {
            "id": r.id, "timestamp": r.timestamp, "actor_id": r.actor_id, "actor_email": r.actor_email,
            "action": r.action, "entity_type": r.entity_type, "entity_id": r.entity_id, "details": r.details,
        }
        for r in rows
    ]