"""AI Case Assistant routes — Qwen integration."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import MissingPerson
from app.models.user import User
from app.services.auth_service import require_admin
from app.schemas.schemas import AIRequest, AIResponse
from app.services.qwen_service import call_qwen

router = APIRouter(prefix="/api/ai", tags=["AI"])


@router.post("/case-summary")
async def case_summary(
    data: AIRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """AI Case Assistant — ADMIN-ONLY (removed from the regular user experience)."""
    mp = db.query(MissingPerson).filter(MissingPerson.case_id == data.case_id).first()
    if not mp:
        # Also try by ID
        mp = db.query(MissingPerson).filter(MissingPerson.id == data.case_id).first()
    if not mp:
        raise HTTPException(status_code=404, detail="Case not found.")

    case_data = {
        "name": mp.name,
        "age": mp.age,
        "gender": mp.gender,
        "last_seen_location": mp.last_seen_location,
        "last_seen_time": mp.last_seen_time,
        "city": mp.city,
        "description": mp.description,
        "status": mp.status,
    }

    result = await call_qwen(case_data, request_type=data.request_type)
    return {
        "case_id": data.case_id,
        "request_type": data.request_type,
        "content": result["content"],
        "model_used": result.get("model_used"),
        "error": result.get("error"),
        "fallback": result.get("fallback", False),
    }
