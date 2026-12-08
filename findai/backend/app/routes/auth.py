"""Authentication routes — register, login, profile management."""

from __future__ import annotations

import logging
import re
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from jose import JWTError, jwt
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session
from typing import Optional

from app.config import settings
from app.database import get_db
from app.models.user import PasswordResetOtp, User
from app.services.auth_service import (
    ALGORITHM,
    SECRET_KEY,
    create_access_token,
    get_current_user,
    hash_password,
    require_super_admin,
    verify_password,
)
from app.services.email_service import send_password_reset_otp
from app.services.notification_service import create_notification
from app.utils.rate_limit import rate_limit

router = APIRouter(prefix="/api/auth", tags=["Auth"])

logger = logging.getLogger(__name__)


# ── Schemas ────────────────────────────────────────────────────

class CreateUserRequest(BaseModel):
    email: str = Field(..., max_length=255)
    name: str = Field(..., max_length=200)
    password: str = Field(..., min_length=8, max_length=100)
    role: str = "USER"  # USER | ADMIN (SUPER_ADMIN cannot be created)
    phone: Optional[str] = None
    cnic: Optional[str] = None

class LoginRequest(BaseModel):
    email: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict

class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    bio: Optional[str] = None

class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8, max_length=100)

class UserRoleUpdate(BaseModel):
    role: str  # "USER" | "ADMIN" (SUPER_ADMIN cannot be granted)


class AdminRequest(BaseModel):
    email: str = Field(..., max_length=255)
    name: str = Field(..., max_length=200)
    password: str = Field(..., min_length=8, max_length=100)
    phone: Optional[str] = None
    cnic: Optional[str] = None


class ForgotPasswordRequest(BaseModel):
    email: str


class VerifyResetOtpRequest(BaseModel):
    email: str
    otp: str = Field(..., min_length=6, max_length=6)


class ResetPasswordRequest(BaseModel):
    reset_token: str
    new_password: str = Field(..., min_length=8, max_length=100)


def _user_to_dict(u: User) -> dict:
    return {
        "id": u.id,
        "email": u.email,
        "name": u.name,
        "role": u.role,
        "phone": u.phone,
        "bio": u.bio,
        "avatar_url": u.avatar_url,
        "is_active": u.is_active,
        "approval_status": u.approval_status,
        "cnic": u.cnic,
        "created_at": u.created_at,
    }


# ── Public Routes ──────────────────────────────────────────────

@router.post("/login")
def login(data: LoginRequest, db: Session = Depends(get_db), _rl=Depends(rate_limit("login", 10, 300, refund_failures=False))):
    """Authenticate user and return JWT token."""
    user = db.query(User).filter(User.email == data.email.lower().strip()).first()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated.")
    # Admin accounts must be approved by the super admin before first sign-in
    if user.role == "ADMIN" and user.approval_status == "PENDING":
        raise HTTPException(
            status_code=403,
            detail="Your admin account is awaiting super admin approval. You can sign in once it is approved.",
        )
    if user.role == "ADMIN" and user.approval_status == "REJECTED":
        raise HTTPException(
            status_code=403,
            detail="Your admin account request was rejected. Contact the super admin.",
        )

    token = create_access_token(user.id, user.role)
    return {
        "success": True,
        "access_token": token,
        "token_type": "bearer",
        "user": _user_to_dict(user),
    }


@router.post("/request-admin", status_code=201)
def request_admin_account(data: AdminRequest, db: Session = Depends(get_db), _rl=Depends(rate_limit("request-admin", 5, 3600))):
    """Request an ADMIN account. The account is created as PENDING and can only
    sign in after the super admin approves it."""
    import re as _re
    if not _re.match(r'^[\w\.\-]+@[\w\.\-]+\.\w+$', data.email):
        raise HTTPException(status_code=400, detail="Invalid email format.")
    if data.cnic and not _re.match(r'^\d{13}$', data.cnic):
        raise HTTPException(status_code=400, detail="CNIC must be exactly 13 digits without dashes.")
    existing = db.query(User).filter(User.email == data.email.lower().strip()).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered.")

    user = User(
        email=data.email.lower().strip(),
        name=data.name.strip(),
        password_hash=hash_password(data.password),
        role="ADMIN",
        approval_status="PENDING",
        phone=data.phone,
        cnic=data.cnic,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # Notify every super admin that a new admin account awaits approval
    super_admins = db.query(User).filter(User.role == "SUPER_ADMIN").all()
    for sa in super_admins:
        create_notification(
            db,
            type="INFO",
            title=f"New Admin Account Request — {user.name}",
            message=(
                f"{user.email} has requested an ADMIN account.\n"
                f"CNIC: {user.cnic or 'Not provided'}\n"
                f"Phone: {user.phone or 'Not provided'}\n\n"
                f"Open Admin Approvals to approve or reject this request."
            ),
            reference_id=user.id,
            user_id=sa.id,
        )
    db.commit()

    return {
        "success": True,
        "message": "Admin account request submitted. You can sign in once the super admin approves it.",
        "approval_status": "PENDING",
    }


# ── Password reset via emailed OTP (Gmail SMTP) ───────────────

RESET_TOKEN_EXPIRE_MINUTES = 15
MAX_OTP_ATTEMPTS = 5


def _naive_utcnow() -> datetime:
    """Naive UTC now — SQLite stores/returns naive datetimes."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _issue_reset_token(user_id: str) -> str:
    """Short-lived JWT that authorises exactly one password reset."""
    expire = datetime.now(timezone.utc) + timedelta(minutes=RESET_TOKEN_EXPIRE_MINUTES)
    return jwt.encode(
        {"sub": user_id, "purpose": "password_reset", "exp": expire},
        SECRET_KEY,
        algorithm=ALGORITHM,
    )


@router.post("/forgot-password")
def forgot_password(data: ForgotPasswordRequest, db: Session = Depends(get_db), _rl=Depends(rate_limit("forgot", 5, 900, refund_failures=False))):
    """Step 1: email a single-use 6-digit OTP to the account owner (Gmail SMTP)."""
    email = data.email.lower().strip()
    generic = {
        "success": True,
        "message": "If an account exists for that email, a 6-digit reset code has been sent. Check your inbox.",
        "expires_in_minutes": settings.reset_otp_expiry_minutes,
    }
    user = db.query(User).filter(User.email == email).first()
    if not user or not user.is_active:
        # Same response whether or not the address is registered (no enumeration).
        return generic

    # A new request invalidates any earlier unused code for this address.
    db.query(PasswordResetOtp).filter(
        PasswordResetOtp.email == email, PasswordResetOtp.used_at == None
    ).delete(synchronize_session=False)

    otp = f"{secrets.randbelow(1_000_000):06d}"
    db.add(PasswordResetOtp(
        email=email,
        otp_hash=hash_password(otp),
        expires_at=_naive_utcnow() + timedelta(minutes=settings.reset_otp_expiry_minutes),
    ))
    db.commit()

    if not settings.smtp_configured:
        if settings.dev_mode:
            # DEV-ONLY convenience (DEV_MODE=true): return the code so the flow is
            # testable without Gmail credentials. Never enable in production.
            logger.warning("SMTP not configured - returning reset OTP in response (DEV_MODE).")
            return {**generic, "dev_otp": otp}
        logger.error("Password reset requested but SMTP is not configured.")
        raise HTTPException(status_code=503, detail="Password reset by email is not configured. Contact the administrator.")

    if not send_password_reset_otp(email, otp, user.name):
        raise HTTPException(status_code=502, detail="Email service is unavailable right now. Please try again.")
    return generic


@router.post("/verify-reset-otp")
def verify_reset_otp(data: VerifyResetOtpRequest, db: Session = Depends(get_db), _rl=Depends(rate_limit("verify-otp", 10, 900, refund_failures=False))):
    """Step 2: validate the emailed OTP and issue a 15-minute reset token."""
    email = data.email.lower().strip()
    row = (
        db.query(PasswordResetOtp)
        .filter(PasswordResetOtp.email == email, PasswordResetOtp.used_at == None)
        .order_by(PasswordResetOtp.created_at.desc())
        .first()
    )
    if not row or row.expires_at < _naive_utcnow():
        raise HTTPException(status_code=400, detail="Invalid or expired reset code. Request a new one.")

    row.attempts = (row.attempts or 0) + 1
    if row.attempts > MAX_OTP_ATTEMPTS:
        db.delete(row)
        db.commit()
        raise HTTPException(status_code=400, detail="Too many incorrect attempts. Request a new code.")
    if not verify_password(data.otp, row.otp_hash):
        db.commit()
        raise HTTPException(status_code=400, detail="Incorrect reset code. Check the email and try again.")

    row.used_at = _naive_utcnow()  # single use
    db.commit()
    user = db.query(User).filter(User.email == email, User.is_active == True).first()
    if not user:
        raise HTTPException(status_code=400, detail="Account is not active.")
    return {
        "success": True,
        "reset_token": _issue_reset_token(user.id),
        "expires_in_minutes": RESET_TOKEN_EXPIRE_MINUTES,
    }


@router.post("/reset-password")
def reset_password(data: ResetPasswordRequest, db: Session = Depends(get_db), _rl=Depends(rate_limit("reset", 10, 900))):
    """Step 3: set a new password using the token issued after OTP verification."""
    try:
        payload = jwt.decode(data.reset_token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=401, detail="Reset session expired. Verify your email code again.")
    if payload.get("purpose") != "password_reset":
        raise HTTPException(status_code=401, detail="Invalid reset token.")
    user = db.query(User).filter(User.id == payload.get("sub")).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=404, detail="Account not found.")

    user.password_hash = hash_password(data.new_password)
    db.query(PasswordResetOtp).filter(PasswordResetOtp.email == user.email).delete(
        synchronize_session=False
    )
    db.commit()
    return {"success": True, "message": "Password updated. You can now sign in with your new password."}


# ── Authenticated Routes ──────────────────────────────────────

@router.get("/me")
def get_me(user: User = Depends(get_current_user)):
    """Get current authenticated user profile."""
    return _user_to_dict(user)


@router.put("/profile")
def update_profile(
    data: ProfileUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update current user's profile."""
    if data.name is not None:
        user.name = data.name.strip()
    if data.phone is not None:
        user.phone = data.phone
    if data.bio is not None:
        user.bio = data.bio
    db.commit()
    db.refresh(user)
    return {"success": True, "user": _user_to_dict(user)}


@router.post("/change-password")
def change_password(
    data: PasswordChange,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Change current user's password."""
    if not verify_password(data.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    user.password_hash = hash_password(data.new_password)
    db.commit()
    return {"success": True, "message": "Password changed successfully."}


# ── Super Admin Routes (user management) ─────────────────────

@router.get("/pending-admins")
def list_pending_admins(
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    """Super admin: list admin account requests awaiting approval."""
    users = (
        db.query(User)
        .filter(User.role == "ADMIN", User.approval_status == "PENDING")
        .order_by(User.created_at.desc())
        .all()
    )
    return [_user_to_dict(u) for u in users]


@router.post("/pending-admins/{user_id}/approve")
def approve_admin(
    user_id: str,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    """Super admin: approve a pending admin account so it can sign in."""
    user = db.query(User).filter(User.id == user_id, User.role == "ADMIN").first()
    if not user:
        raise HTTPException(status_code=404, detail="Pending admin request not found.")
    if user.approval_status == "APPROVED":
        raise HTTPException(status_code=400, detail="This admin account is already approved.")
    user.approval_status = "APPROVED"
    create_notification(
        db,
        type="SUCCESS",
        title="Your Admin Account Was Approved",
        message=(
            f"Your admin account ({user.email}) has been approved by the super admin.\n"
            f"You can now sign in and access the admin panel."
        ),
        reference_id=user.id,
        user_id=user.id,
    )
    db.commit()
    db.refresh(user)
    return {"success": True, "user": _user_to_dict(user)}


@router.post("/pending-admins/{user_id}/reject")
def reject_admin(
    user_id: str,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    """Super admin: reject a pending admin account request."""
    user = db.query(User).filter(User.id == user_id, User.role == "ADMIN").first()
    if not user:
        raise HTTPException(status_code=404, detail="Pending admin request not found.")
    if user.approval_status != "PENDING":
        raise HTTPException(status_code=400, detail="This request is not pending anymore.")
    user.approval_status = "REJECTED"
    create_notification(
        db,
        type="INFO",
        title="Your Admin Account Request Was Rejected",
        message=(
            f"Your admin account request ({user.email}) was rejected by the super admin.\n"
            f"Contact the super admin if you believe this is a mistake."
        ),
        reference_id=user.id,
        user_id=user.id,
    )
    db.commit()
    db.refresh(user)
    return {"success": True, "user": _user_to_dict(user)}


@router.get("/users")
def list_users(
    skip: int = 0,
    limit: int = 50,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    """Super admin: list all users."""
    users = db.query(User).order_by(User.created_at.desc()).offset(skip).limit(limit).all()
    return [_user_to_dict(u) for u in users]


@router.post("/users", status_code=201)
def create_user_account(
    data: CreateUserRequest,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    """Super admin: create a new account directly (USER or ADMIN).

    Public self-registration is disabled — accounts can only be created by an
    admin. Admins created here are pre-approved (the super admin is the approver).
    """
    if data.role not in ("USER", "ADMIN"):
        raise HTTPException(status_code=400, detail="Invalid role. Must be USER or ADMIN.")
    if not re.match(r'^[\w\.\-]+@[\w\.\-]+\.\w+$', data.email):
        raise HTTPException(status_code=400, detail="Invalid email format.")
    if data.cnic and not re.match(r'^\d{13}$', data.cnic):
        raise HTTPException(status_code=400, detail="CNIC must be exactly 13 digits without dashes.")
    existing = db.query(User).filter(User.email == data.email.lower().strip()).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered.")

    user = User(
        email=data.email.lower().strip(),
        name=data.name.strip(),
        password_hash=hash_password(data.password),
        role=data.role,
        approval_status="APPROVED",
        phone=data.phone,
        cnic=data.cnic,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"success": True, "user": _user_to_dict(user)}


@router.put("/users/{user_id}/role")
def update_user_role(
    user_id: str,
    data: UserRoleUpdate,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    """Super admin: promote a user to admin or demote an admin back to user."""
    if data.role not in ("USER", "ADMIN"):
        raise HTTPException(status_code=400, detail="Invalid role. Must be USER or ADMIN.")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot change your own role.")
    if user.role == "SUPER_ADMIN":
        raise HTTPException(status_code=400, detail="The super admin account cannot be modified.")
    user.role = data.role
    db.commit()
    db.refresh(user)
    return {"success": True, "user": _user_to_dict(user)}


@router.put("/users/{user_id}/toggle-active")
def toggle_user_active(
    user_id: str,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    """Super admin: activate/deactivate a user (including admins)."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate yourself.")
    if user.role == "SUPER_ADMIN":
        raise HTTPException(status_code=400, detail="The super admin account cannot be modified.")
    user.is_active = not user.is_active
    db.commit()
    db.refresh(user)
    return {"success": True, "user": _user_to_dict(user)}
