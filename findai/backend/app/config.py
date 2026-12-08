"""Application configuration loaded from environment variables / .env file."""

from __future__ import annotations

import json
import secrets
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # ── Database ──────────────────────────────────────────────
    database_url: str = "sqlite:///./findai.db"

    # ── Server ────────────────────────────────────────────────
    host: str = "0.0.0.0"
    port: int = 8000

    # ── CORS ──────────────────────────────────────────────────
    cors_origins: str = '["http://localhost:5173","http://localhost:3000"]'

    @property
    def cors_origin_list(self) -> List[str]:
        try:
            return json.loads(self.cors_origins)
        except (json.JSONDecodeError, TypeError):
            return ["http://localhost:5173", "http://localhost:3000"]

    # ── Storage ───────────────────────────────────────────────
    storage_provider: str = "local"  # "local" | "supabase" | "oss"

    # ── Supabase Storage (STORAGE_PROVIDER=supabase) ─────────
    supabase_url: str = ""          # https://<project-ref>.supabase.co
    supabase_service_key: str = ""  # service_role key (server only!)
    supabase_bucket: str = "findai"

    # ── Reverse proxy ────────────────────────────────────────
    # true when running behind Vercel/Render proxies: use the real client IP
    # from X-Forwarded-For for rate limiting (otherwise everyone shares one IP).
    trust_proxy_headers: bool = False
    upload_dir: str = "./uploads"
    snapshot_dir: str = "./snapshots"

    # ── Alibaba Cloud OSS (optional) ─────────────────────────
    oss_access_key_id: str = ""
    oss_access_key_secret: str = ""
    oss_bucket: str = ""
    oss_endpoint: str = ""

    # ── Alibaba Qwen / DashScope (optional) ──────────────────
    dashscope_api_key: str = ""
    qwen_model: str = "qwen-plus"

    # ── Face Recognition ──────────────────────────────────────
    face_provider: str = "insightface"  # "insightface" | "deepface"
    face_detection_threshold: float = 0.5
    face_match_threshold: float = 0.65
    # Stricter bar for the anonymous public live scan (display similarity 0-1).
    public_scan_min_similarity: float = 0.72

    # ── Video Processing ──────────────────────────────────────
    video_frame_skip: int = 5

    # ── Matching Weights ──────────────────────────────────────
    # Composite = face + age only (location removed: found places differ).
    weight_face: float = 0.90
    weight_age: float = 0.10

    # ── File Upload Limits ────────────────────────────────────
    max_upload_size_mb: int = 10
    allowed_image_types: str = "image/jpeg,image/png,image/webp"

    # ── JWT / Auth ───────────────────────────────────────────
    # Leave blank to auto-generate a random secret stored in .jwt_secret
    # (kept across restarts). Set explicitly in production / multi-instance setups.
    jwt_secret_key: str = ""

    # ── Security switches ────────────────────────────────────
    # DEV_MODE=true returns password-reset codes in the API response when SMTP
    # is not configured. Never enable in production.
    dev_mode: bool = False
    rate_limit_enabled: bool = True

    # ── Camera simulation ────────────────────────────────────
    # Camera video sources must be files inside this folder (no URLs/other paths).
    video_dir: str = "./videos"

    @property
    def video_path(self) -> Path:
        p = Path(self.video_dir)
        p.mkdir(parents=True, exist_ok=True)
        return p

    # ── Email / SMTP (Gmail) — password reset OTP delivery ───
    # SMTP_PASSWORD must be a Gmail App Password (2-Step Verification required).
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_user: str = ""  # e.g. findai.alerts@gmail.com
    smtp_password: str = ""  # Gmail App Password, never the account password
    mail_from_name: str = "FindAI"
    reset_otp_expiry_minutes: int = 10

    @property
    def smtp_configured(self) -> bool:
        return bool(self.smtp_user and self.smtp_password)

    @property
    def allowed_mime_types(self) -> List[str]:
        return [t.strip() for t in self.allowed_image_types.split(",")]

    @property
    def upload_path(self) -> Path:
        p = Path(self.upload_dir)
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def snapshot_path(self) -> Path:
        p = Path(self.snapshot_dir)
        p.mkdir(parents=True, exist_ok=True)
        return p


def _resolve_jwt_secret(s: Settings) -> None:
    """Use the configured secret, or a persistent random one — never a public default."""
    if s.jwt_secret_key:
        if len(s.jwt_secret_key) < 32:
            raise RuntimeError("JWT_SECRET_KEY must be at least 32 characters long.")
        return
    secret_file = Path(".jwt_secret")
    if secret_file.exists() and len(secret_file.read_text().strip()) >= 32:
        s.jwt_secret_key = secret_file.read_text().strip()
        return
    s.jwt_secret_key = secrets.token_urlsafe(48)
    secret_file.write_text(s.jwt_secret_key)


settings = Settings()
_resolve_jwt_secret(settings)
