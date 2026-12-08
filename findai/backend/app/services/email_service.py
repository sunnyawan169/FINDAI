"""Email delivery service — Gmail SMTP (STARTTLS) for password reset OTPs.

Credentials come from settings (SMTP_USER / SMTP_PASSWORD). Gmail requires an
*App Password* (Google Account → Security → 2-Step Verification → App
passwords); the regular account password is always rejected by SMTP.
"""

from __future__ import annotations

import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from app.config import settings

logger = logging.getLogger(__name__)


def send_password_reset_otp(to_email: str, otp: str, recipient_name: str) -> bool:
    """Email a 6-digit password-reset OTP. Returns True on successful hand-off.

    Never raises: SMTP/network/auth failures are logged and reported as False
    so the calling route can respond with a clean 502 instead of crashing.
    """
    msg = MIMEMultipart("alternative")
    msg["Subject"] = "FindAI — your password reset code"
    msg["From"] = f"{settings.mail_from_name} <{settings.smtp_user}>"
    msg["To"] = to_email

    plain = (
        f"Hello {recipient_name},\n\n"
        f"Your FindAI password reset code is: {otp}\n\n"
        f"This code expires in {settings.reset_otp_expiry_minutes} minutes and can be used once.\n"
        "If you did not request a password reset, you can safely ignore this email.\n\n"
        "FindAI — Missing Persons Unit\n"
        "AI results are candidate matches, not proof of identity."
    )

    html = f"""
<div style="margin:0;padding:0;background:#f4f6f8;font-family:'Segoe UI',Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="480" cellpadding="0" cellspacing="0"
             style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e3e8ec;">
        <tr><td style="background:#08111a;padding:18px 28px;">
          <span style="color:#fbbf24;font-size:18px;font-weight:700;">FindAI</span>
          <span style="color:#8fb0bf;font-size:11px;letter-spacing:2px;">&nbsp;&middot;&nbsp; MISSING PERSONS UNIT</span>
        </td></tr>
        <tr><td style="padding:28px;">
          <h2 style="margin:0 0 8px;color:#0f172a;font-size:20px;">Password reset request</h2>
          <p style="margin:0 0 20px;color:#475569;font-size:14px;line-height:1.6;">
            Hello {recipient_name}, use the one-time code below to choose a new
            password for your FindAI account.
          </p>
          <div style="background:#f1f5f9;border:1px dashed #94a3b8;border-radius:10px;padding:16px;text-align:center;">
            <span style="font-family:Consolas,Menlo,monospace;font-size:28px;letter-spacing:8px;color:#0f172a;font-weight:700;">{otp}</span>
          </div>
          <p style="margin:20px 0 0;color:#64748b;font-size:13px;line-height:1.6;">
            This code expires in {settings.reset_otp_expiry_minutes} minutes and can be used once.
            If you did not request a reset, ignore this email and your password will remain unchanged.
          </p>
        </td></tr>
        <tr><td style="background:#f8fafc;border-top:1px solid #e3e8ec;padding:14px 28px;">
          <p style="margin:0;color:#94a3b8;font-size:11px;letter-spacing:1px;">
            AI RESULTS ARE CANDIDATE MATCHES, NOT PROOF OF IDENTITY.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</div>
"""
    msg.attach(MIMEText(plain, "plain"))
    msg.attach(MIMEText(html, "html"))

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(settings.smtp_user, settings.smtp_password)
            server.sendmail(settings.smtp_user, [to_email], msg.as_string())
        logger.info("Password reset OTP emailed to %s", to_email)
        return True
    except smtplib.SMTPAuthenticationError as exc:
        logger.error("SMTP authentication failed (use a Gmail App Password): %s", exc)
        return False
    except Exception as exc:
        logger.error("SMTP send failed: %s", exc)
        return False
