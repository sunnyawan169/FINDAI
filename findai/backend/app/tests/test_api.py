"""API tests: security fixes + core use cases. Run:  cd backend && python -m pytest -q"""

from __future__ import annotations

import base64
import re
import threading

import numpy as np
import pytest

from app.tests.conftest import BLUE, GREY, RED, make_jpeg

JPEG = "image/jpeg"


def _register_missing(client, headers, color, name="Person", age="30"):
    return client.post(
        "/api/missing", headers=headers,
        data={"name": name, "age": age, "gender": "Male", "city": "Lahore"},
        files={"photo": ("p.jpg", make_jpeg(color), JPEG)},
    )


# ── Authentication ──────────────────────────────────────────────

def test_login_success_and_failure(client):
    assert client.post("/api/auth/login", json={"email": "user@test.com", "password": "userpass1"}).status_code == 200
    assert client.post("/api/auth/login", json={"email": "user@test.com", "password": "nope"}).status_code == 401


def test_login_is_rate_limited(client, rate_limited):
    codes = [client.post("/api/auth/login", json={"email": "x@test.com", "password": "wrongpass"}).status_code
             for _ in range(12)]
    assert 429 in codes


def test_failed_public_submissions_do_not_use_up_the_limit(client, rate_limited):
    # 25 failed submissions (no face in photo) must not lock the citizen out
    for _ in range(25):
        r = client.post("/api/public/missing",
                        data={"cnic": "3520211111111", "phone": "3001112222", "complainant_name": "A", "name": "B"},
                        files={"photo": ("g.jpg", make_jpeg(GREY), JPEG)})
        assert r.status_code == 400, r.text
    r = client.post("/api/public/missing",
                    data={"cnic": "3520211111111", "phone": "3001112222", "complainant_name": "A", "name": "B"},
                    files={"photo": ("ok.jpg", make_jpeg((150, 60, 200)), JPEG)})
    assert r.status_code == 201, r.text


def test_rate_limit_message_is_human_readable(client, rate_limited):
    for _ in range(10):
        client.post("/api/auth/login", json={"email": "y@test.com", "password": "wrongpass"})
    r = client.post("/api/auth/login", json={"email": "y@test.com", "password": "wrongpass"})
    assert r.status_code == 429 and "minute" in r.json()["detail"]


def test_jwt_secret_is_not_the_old_public_default():
    from app.config import settings
    assert settings.jwt_secret_key != "findai-dev-secret-change-in-production-2026"
    assert len(settings.jwt_secret_key) >= 32


def test_short_password_rejected(client, super_h):
    r = client.post("/api/auth/users", headers=super_h,
                    json={"email": "short@test.com", "name": "S", "password": "1234567", "role": "USER"})
    assert r.status_code == 422


def test_password_reset_dev_mode_flow(client):
    r = client.post("/api/auth/forgot-password", json={"email": "other@test.com"})
    otp = r.json()["dev_otp"]
    r = client.post("/api/auth/verify-reset-otp", json={"email": "other@test.com", "otp": otp})
    token = r.json()["reset_token"]
    assert client.post("/api/auth/reset-password", json={"reset_token": token, "new_password": "otherpass1"}).status_code == 200


def test_password_reset_without_smtp_or_dev_mode_does_not_leak_code(client, monkeypatch):
    from app.config import settings
    monkeypatch.setattr(settings, "dev_mode", False)
    r = client.post("/api/auth/forgot-password", json={"email": "other@test.com"})
    assert r.status_code == 503
    assert "dev_otp" not in r.text


# ── Access control ──────────────────────────────────────────────

@pytest.mark.parametrize("method,url", [
    ("get", "/api/missing"), ("get", "/api/missing/x"), ("put", "/api/missing/x"), ("delete", "/api/missing/x"),
    ("get", "/api/found"), ("get", "/api/found/x"),
    ("get", "/api/matches"), ("get", "/api/matches/x"),
    ("get", "/api/alerts"), ("get", "/api/alerts/x"),
    ("get", "/api/dashboard/stats"),
    ("get", "/api/cameras"), ("post", "/api/cameras"), ("post", "/api/cameras/x/start"), ("post", "/api/cameras/x/stop"),
    ("post", "/api/notifications/x/read"),
])
def test_anonymous_requests_are_rejected(client, method, url):
    kwargs = {"json": {}} if method in ("put", "post") else {}
    assert getattr(client, method)(url, **kwargs).status_code == 401


def test_anonymous_cannot_register_missing_or_found(client):
    files = {"photo": ("p.jpg", make_jpeg(RED), JPEG)}
    assert client.post("/api/missing", data={"name": "x"}, files=files).status_code == 401
    assert client.post("/api/found", files={"photo": ("p.jpg", make_jpeg(RED), JPEG)}).status_code == 401


def test_normal_user_cannot_edit_or_delete_cases(client, user_h, admin_h):
    mp = _register_missing(client, user_h, (200, 120, 40), name="Edit Target").json()["data"]
    assert client.put(f"/api/missing/{mp['id']}", headers=user_h, json={"status": "RESOLVED"}).status_code == 403
    assert client.delete(f"/api/missing/{mp['id']}", headers=user_h).status_code == 403
    assert client.get(f"/api/missing/{mp['id']}", headers=user_h).status_code == 200


def test_normal_user_blocked_from_admin_areas(client, user_h):
    for url in ("/api/matches", "/api/admin/stats", "/api/auth/users", "/api/admin/audit-log", "/api/live-camera/history"):
        assert client.get(url, headers=user_h).status_code == 403, url
    assert client.post("/api/cameras", headers=user_h, json={"camera_name": "x"}).status_code == 403


def test_admin_edit_and_delete_are_audited(client, admin_h, super_h, user_h):
    mp = _register_missing(client, user_h, (40, 200, 120), name="Audit Me").json()["data"]
    r = client.put(f"/api/missing/{mp['id']}", headers=admin_h, json={"city": "Karachi"})
    assert r.status_code == 200 and r.json()["data"]["city"] == "Karachi"
    assert client.delete(f"/api/missing/{mp['id']}", headers=admin_h).status_code == 200

    assert client.get("/api/admin/audit-log", headers=admin_h).status_code == 403  # super admin only
    log = client.get(f"/api/admin/audit-log?entity_id={mp['id']}", headers=super_h).json()
    actions = {row["action"] for row in log}
    assert {"MISSING_UPDATE", "MISSING_DELETE"} <= actions
    assert all(row["actor_email"] == "admin@test.com" for row in log)


def test_users_cannot_mark_other_users_notifications(client, super_h, user_h):
    # Trigger a notification addressed to the super admin
    client.post("/api/auth/request-admin", json={"email": "wannabe@test.com", "name": "W", "password": "wannabe123"})
    notifs = client.get("/api/notifications", headers=super_h).json()
    target = next(n for n in notifs if "wannabe" in (n["message"] or ""))
    assert client.post(f"/api/notifications/{target['id']}/read", headers=user_h).status_code == 404
    assert client.post(f"/api/notifications/{target['id']}/read", headers=super_h).status_code == 200


# ── Cameras: video source must be a file in the videos folder ───

@pytest.mark.parametrize("source", [
    "http://169.254.169.254/latest/meta-data", "rtsp://10.0.0.5/stream", "C:\\Windows\\win.ini",
    "../findai.db", "/etc/passwd", "missing.mp4", "notes.txt",
])
def test_camera_rejects_unsafe_video_sources(client, admin_h, source):
    r = client.post("/api/cameras", headers=admin_h, json={"camera_name": "bad", "video_source": source})
    assert r.status_code == 400, (source, r.text)


def test_camera_accepts_file_in_videos_folder(client, admin_h, user_h, video_dir):
    (video_dir / "demo.mp4").write_bytes(b"\x00" * 64)
    r = client.post("/api/cameras", headers=admin_h, json={"camera_name": "ok", "video_source": "demo.mp4"})
    assert r.status_code == 201, r.text
    assert any(c["camera_name"] == "ok" for c in client.get("/api/cameras", headers=user_h).json())


# ── Face matching flows (fake engine) ───────────────────────────

def test_register_requires_a_face(client, user_h):
    r = _register_missing(client, user_h, GREY)
    assert r.status_code == 400 and "face" in r.json()["detail"].lower()


def test_found_person_matches_and_admins_are_notified(client, user_h, admin_h, super_h):
    mp = _register_missing(client, user_h, RED, name="Ahmed Test", age="10").json()["data"]

    r = client.post("/api/found", headers=user_h, data={"age_estimate": "10", "gender": "Male"},
                    files={"photo": ("f.jpg", make_jpeg(RED), JPEG)})
    assert r.status_code == 201, r.text
    data = r.json()["data"]
    assert data["found_person"]["status"] == "MATCHED"
    assert data["matches"][0]["missing_person_id"] == mp["id"]
    assert data["matches"][0]["face_similarity"] > 0.99
    match_id = data["matches"][0]["match_id"]

    # Bug fix: SUPER_ADMIN (not only ADMIN) receives the match alert
    for h in (super_h, admin_h):
        assert any(n["type"] == "MATCH" and "Ahmed Test" in n["title"]
                   for n in client.get("/api/notifications", headers=h).json())

    # Human verification
    assert client.get(f"/api/matches/{match_id}", headers=admin_h).status_code == 200
    assert client.post(f"/api/matches/{match_id}/verify", headers=admin_h, json={"notes": "confirmed"}).status_code == 200
    assert client.get(f"/api/missing/{mp['id']}", headers=user_h).json()["status"] != "MISSING"


def test_unmatched_found_person_stays_pending(client, user_h):
    r = client.post("/api/found", headers=user_h, files={"photo": ("f.jpg", make_jpeg(BLUE), JPEG)})
    assert r.status_code == 201
    assert r.json()["data"]["matches"] == []
    assert r.json()["data"]["found_person"]["status"] == "PENDING"


def test_search_skips_embeddings_from_a_different_model(client):
    from app.database import SessionLocal
    from app.models.models import MissingPerson
    from app.services.matching_service import search_candidates

    db = SessionLocal()
    db.add(MissingPerson(case_id="MP-9999", name="Old Model", status="MISSING",
                         face_embedding=np.ones(128, dtype=np.float32).tobytes()))
    db.commit()
    q = np.ones(512, dtype=np.float32)
    results = search_candidates(db, q, threshold=0.0, top_n=1000)
    assert all(r["missing_person"].name != "Old Model" for r in results)
    db.close()


def test_case_ids_are_unique_under_concurrency(client, user_h):
    colors = [(10 + i * 9, 200 - i * 7, 90 + i * 5) for i in range(8)]
    results = []

    def worker(c):
        results.append(_register_missing(client, user_h, c, name=f"Concurrent {c}"))

    threads = [threading.Thread(target=worker, args=(c,)) for c in colors]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert all(r.status_code == 201 for r in results), [r.text for r in results if r.status_code != 201]
    ids = [r.json()["data"]["case_id"] for r in results]
    assert len(ids) == len(set(ids))


# ── Public citizen endpoints ────────────────────────────────────

CNIC, PHONE = "3520212345671", "3001234567"


@pytest.fixture(scope="module")
def public_complaint(client):
    r = client.post(
        "/api/public/missing",
        data={"cnic": CNIC, "phone": PHONE, "complainant_name": "Citizen Ali", "father_name": "Ahmed",
              "name": "Public Missing", "age": "40"},
        files={"photo": ("p.jpg", make_jpeg((90, 160, 30)), JPEG)},
    )
    assert r.status_code == 201, r.text
    return r.json()["data"]


def test_tracking_ids_are_random_not_sequential(public_complaint):
    assert re.fullmatch(r"MIS-\d{4}-[A-Z2-9]{8}", public_complaint["tracking_id"])


def test_track_requires_phone_with_cnic(client, public_complaint):
    assert client.post("/api/public/track", json={"cnic": CNIC}).status_code == 400
    r = client.post("/api/public/track", json={"cnic": CNIC, "phone": PHONE})
    assert r.status_code == 200 and r.json()["count"] >= 1
    r = client.post("/api/public/track", json={"tracking_id": public_complaint["tracking_id"]})
    assert r.json()["count"] == 1


def test_citizen_suggest_needs_exact_cnic_and_hides_contact(client, public_complaint):
    assert client.get(f"/api/public/citizen-suggest?cnic={CNIC[:6]}").json()["suggestions"] == []
    s = client.get(f"/api/public/citizen-suggest?cnic={CNIC}").json()["suggestions"]
    assert len(s) == 1 and s[0]["name"] == "Citizen Ali"
    assert s[0]["phone"] == "" and s[0]["email"] == ""


def test_public_form_validates_cnic(client):
    r = client.post("/api/public/missing", data={"cnic": "123", "phone": PHONE, "complainant_name": "x", "name": "y"},
                    files={"photo": ("p.jpg", make_jpeg(RED), JPEG)})
    assert r.status_code == 400


def test_public_live_scan_returns_at_most_one_strong_candidate(client, public_complaint):
    frame = "data:image/jpeg;base64," + base64.b64encode(make_jpeg((90, 160, 30))).decode()
    r = client.post("/api/public/live-scan", json={"frame": frame})
    assert r.status_code == 200
    assert len(r.json()["candidates"]) <= 1


def test_complainant_details_hidden_from_non_admins(client, user_h, admin_h):
    from app.database import SessionLocal
    from app.models.models import MissingPerson

    db = SessionLocal()
    mp = MissingPerson(case_id="MP-8888", name="Redact", status="MISSING",
                       description="Lost near bazaar.\n\n--- Complainant Profile (Public) ---\nCNIC: 3520299999999\nPhone: +923001112223")
    db.add(mp); db.commit(); pid = mp.id; db.close()

    as_user = client.get(f"/api/missing/{pid}", headers=user_h).json()["description"]
    as_admin = client.get(f"/api/missing/{pid}", headers=admin_h).json()["description"]
    assert "3520299999999" not in as_user and as_user == "Lost near bazaar."
    assert "3520299999999" in as_admin


# ── Read-only use cases still work ──────────────────────────────

def test_dashboards_and_analytics(client, user_h, admin_h):
    assert client.get("/api/dashboard/stats", headers=user_h).status_code == 200
    for ep in ("stats", "analytics/status-distribution", "analytics/timeline", "analytics/gender-distribution",
               "analytics/city-distribution", "analytics/age-distribution", "analytics/match-scores"):
        assert client.get(f"/api/admin/{ep}", headers=admin_h).status_code == 200, ep


def test_ai_case_assistant_fallback(client, admin_h, user_h):
    mp = _register_missing(client, user_h, (5, 250, 250), name="AI Case").json()["data"]
    for kind in ("summary", "priority", "checklist"):
        r = client.post("/api/ai/case-summary", headers=admin_h, json={"case_id": mp["id"], "request_type": kind})
        assert r.status_code == 200, kind
