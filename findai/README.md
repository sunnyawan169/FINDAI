# FindAI

> **"Every Face Matters. Every Second Counts."**

AI-powered humanitarian missing-person detection and recovery platform.

**Live demo:** https://findai-app.vercel.app (admin: `admin@findai.com` / `admin123`)

## Quick Start

### Backend

```bash
cd findai/backend

# Create virtual environment (recommended)
python -m venv venv
venv\Scripts\activate       # Windows
# source venv/bin/activate  # Linux/Mac

# Install dependencies
pip install -r requirements.txt

# Start backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Backend will be at http://localhost:8000
API docs at http://localhost:8000/docs

### Frontend

```bash
cd findai/frontend

# Install dependencies
npm install

# Start dev server
npm run dev
```

Frontend will be at http://localhost:5173

### Seed Demo Data

```bash
cd findai/backend
python ../scripts/seed_demo.py
```

## Environment Variables

Copy `.env.example` to `backend/.env`:

```bash
cp .env.example backend/.env
```

Key variables:
- `JWT_SECRET_KEY` — login-token signing secret. Leave blank locally (a random one is generated and saved in `backend/.jwt_secret`); **set a long random value in production**.
- `DEV_MODE` — `true` only for local testing: returns password-reset codes in the API response when Gmail SMTP is not configured.
- `SMTP_USER` / `SMTP_PASSWORD` — required for password reset in production.
- `DASHSCOPE_API_KEY` — Alibaba Qwen API key (optional)
- `FACE_PROVIDER` — `insightface` (default) or `deepface`
- `FACE_MATCH_THRESHOLD`, `PUBLIC_SCAN_MIN_SIMILARITY`, `WEIGHT_FACE`, `WEIGHT_AGE` — matching configuration

> **Face engine:** by default the OpenCV engine (`FACE_PROVIDER=opencv`) is used — no compiler needed; its two models (~39 MB) download automatically on first use. The optional InsightFace engine is installed with `pip install -r requirements-insightface.txt` (on Windows this needs "Microsoft C++ Build Tools").
>
> **Deployment:** see [DEPLOY.md](DEPLOY.md) (Vercel + Render + Supabase).

### Camera simulation videos

Put demo videos in `backend/videos/` and create cameras with `video_source` set to the **file name only** (e.g. `market.mp4`). URLs and other paths are rejected for security.

### Running the tests

```bash
cd findai/backend
pip install -r requirements-dev.txt
python -m pytest -q
```

The tests use a temporary database and a fake face engine, so they run without InsightFace.

## Security model

| Area | Access |
|------|--------|
| Public complaint / track pages | No login; rate-limited; tracking needs a random tracking ID or CNIC **+** phone |
| Cases, found persons, alerts, dashboard, camera list | Logged-in users |
| Edit/delete cases, cameras, matches, live camera, analytics | Admins |
| User management, admin approvals, audit log | Super admin |

Complainant CNIC/phone details are visible only to admins. Case edits/deletes and camera changes are recorded in the audit log (`GET /api/admin/audit-log`).

## Architecture

```
Frontend (React + TypeScript + Tailwind)
    ↓ Axios
FastAPI Backend (Python)
    ↓
Services: Face Recognition, Matching, Video, Storage, Qwen, Notification
    ↓
SQLite → (Future: PostgreSQL + Vector DB)
```

See [docs/architecture.md](docs/architecture.md) for details.

## Demo Workflow

### Camera Detection
1. Register missing person "Ahmed Khan" with photo
2. System generates face embedding
3. Start camera simulation with video
4. System detects face, generates embedding, searches DB
5. Ahmed appears as top candidate
6. Camera alert created with snapshot
7. Open Verification Center → Verify match

### Found Person Matching
1. Report found person with photo
2. System generates embedding and searches
3. Top 5 candidates displayed with scores
4. Open candidate → Compare photos → Verify

### AI Case Assistant
1. Open missing person case
2. Click AI Case Assistant
3. Generate summary, priority, or checklist

## Documentation

- [API Reference](docs/api.md)
- [Architecture](docs/architecture.md)
- [Responsible AI](docs/responsible_ai.md)

## Responsible AI

AI results are candidate matches, not proof of identity. Authorized personnel must verify every match.

The system never:
- Automatically declares identity
- Contacts families without authorization
- Triggers enforcement actions
- Scrapes unauthorized cameras

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, TypeScript, Tailwind CSS, Leaflet |
| Backend | Python 3.11+, FastAPI, SQLAlchemy, SQLite |
| CV | InsightFace, ONNX Runtime, OpenCV |
| AI | Alibaba Qwen (DashScope) |
| Cloud | Alibaba Cloud OSS (adapter ready) |

## Known Limitations

- SQLite (WAL mode) suits a single server; set `DATABASE_URL` to PostgreSQL for production
- Embedding search is a vectorised in-memory scan — fast to ~100k cases; use pgvector/FAISS beyond that
- Rate limiting is in-memory (per server process); use Redis-backed limits when running several instances
- Uploaded photos are served from unguessable random URLs but without login checks; use signed URLs / OSS private buckets in production
- Face-recognition accuracy has not been measured on children/elderly or across skin tones — evaluate before real deployment
- Camera simulation only (no live RTSP in MVP)
- Face recognition depends on InsightFace model download
- Qwen requires API credentials for full functionality
