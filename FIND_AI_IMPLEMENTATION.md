# FindAI — Implementation Document

> **"Every Face Matters. Every Second Counts."**
>
> AI-powered humanitarian platform for missing-person detection and recovery.

## Project Status: COMPLETE

All 6 phases have been implemented and verified.

---

## Overview

FindAI is a full-stack AI-powered missing-person detection platform with two roles:

| Role | Capabilities |
|------|-------------|
| **User** | Register, login, manage profile, report missing persons, report found persons, view own reports, track alerts |
| **Admin** | Full system access — analytics dashboard (charts/graphs), live camera face detection, user management, verification center |

## Architecture

```
Frontend (React 18 + TypeScript + Tailwind CSS + Recharts)
    ↓ Axios + JWT Bearer Token + WebSocket
FastAPI Backend (Python 3.11+)
    ├── Auth Service (JWT + bcrypt + role-based access control)
    ├── User Service (profiles, roles, account management)
    ├── Face Recognition Service (InsightFace + ONNX Runtime)
    ├── Matching Service (weighted composite scoring: face 70%, age 15%, location 10%, gender 5%)
    ├── Live Camera Service (browser webcam → frame capture → backend analysis → DB storage)
    ├── Video Service (camera stream simulation)
    ├── Storage Service (Local filesystem / Alibaba OSS adapter)
    ├── Qwen AI Service (case summary assistant via DashScope)
    └── Notification Service (in-app notifications with read/unread tracking)
    ↓
SQLite Database (via SQLAlchemy ORM)
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite 5, TypeScript 5.6, Tailwind CSS 3, Recharts 2, Lucide React Icons |
| Backend | Python 3.11+, FastAPI, SQLAlchemy 2, Pydantic v2, python-jose (JWT), bcrypt |
| CV/AI | InsightFace (buffalo_l), ONNX Runtime, OpenCV |
| AI Assistant | Alibaba Qwen via DashScope API |
| Storage | Local filesystem (production-ready OSS adapter) |
| Database | SQLite (swap-ready for PostgreSQL/MySQL) |

---

## Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@findai.com` | `admin123` |
| User | `user@findai.com` | `user123` |

---

## Phase 1: Authentication Backend — COMPLETE

### Files Created
- `backend/app/models/user.py` — User ORM model with UUID, email, name, role (USER/ADMIN), phone, bio, avatar
- `backend/app/services/auth_service.py` — JWT creation/verification, bcrypt password hashing, FastAPI dependencies
- `backend/app/routes/auth.py` — Register, login, me, profile update, change password, user management (admin)

### API Endpoints
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | Public | Create user account |
| POST | `/api/auth/login` | Public | Authenticate, return JWT |
| GET | `/api/auth/me` | User | Current user profile |
| PUT | `/api/auth/profile` | User | Update name, phone, bio |
| POST | `/api/auth/change-password` | User | Change password |
| GET | `/api/auth/users` | Admin | List all users |
| PUT | `/api/auth/users/{id}/role` | Admin | Change user role |
| PUT | `/api/auth/users/{id}/toggle-active` | Admin | Activate/deactivate |

### Model Updates
- `MissingPerson` and `FoundPerson` — added `reported_by` FK → User
- `Notification` — added `user_id` FK → User
- New `LiveDetection` model — stores webcam detection results

---

## Phase 2: Authentication Frontend — COMPLETE

### Files Created
- `src/contexts/AuthContext.tsx` — Auth state (user, token, loading), login/logout/register functions, axios interceptors, 401 auto-redirect
- `src/components/ProtectedRoute.tsx` — Role-based route guard with loading spinner
- `src/pages/Login.tsx` — Professional split-screen login with demo credentials
- `src/pages/Register.tsx` — Registration form with password confirmation

### Route Protection
```
Public:       /login, /register
Protected:    /, /profile, /my-reports, /missing/*, /found/*, /cameras, /alerts, /verification, /ai
Admin-only:   /admin, /admin/users, /admin/live-camera
```

### Auth Flow
1. User registers/login → JWT stored in localStorage
2. Axios interceptor adds `Authorization: Bearer <token>` to all requests
3. 401 responses → auto-logout + redirect to /login
4. Admin users redirect to `/admin` after login; regular users to `/`

---

## Phase 3: User Portal — COMPLETE

### User Dashboard (`src/pages/Dashboard.tsx`)
- Personalized welcome message with user's first name
- Report stats cards: My Missing Reports, My Found Reports, Recent Alerts, Recent Matches
- Platform Overview: global stats (15 Missing, cameras, alerts, etc.)
- Quick Actions: Report Missing, Report Found, My Reports
- Responsible AI notice

### Profile Page (`src/pages/Profile.tsx`)
- View/edit: name, email (read-only), phone, bio
- Role badge display (USER/ADMIN)
- Change password form with validation
- Toast notifications on save

### My Reports (`src/pages/MyReports.tsx`)
- Tabs: Missing Reports / Found Reports
- Uses `/api/missing/my-reports` and `/api/found/my-reports` (filtered by `reported_by`)
- Report cards with photo, status badge, city, date
- Links to detail pages and new report forms

---

## Phase 4: Admin Panel with Analytics — COMPLETE

### Admin Dashboard (`src/pages/admin/AdminDashboard.tsx`)
9 stat cards + 5 Recharts visualizations:

| Chart | Type | Data Source |
|-------|------|-------------|
| Case Status Distribution | Donut (PieChart) | `/api/admin/analytics/status-distribution` |
| Gender Distribution | Vertical Bar | `/api/admin/analytics/gender-distribution` |
| Reports Timeline (14 days) | Line Chart | `/api/admin/analytics/timeline` |
| Age Group Distribution | Vertical Bar | `/api/admin/analytics/age-distribution` |
| Top Cities | Horizontal Bar | `/api/admin/analytics/city-distribution` |

### Admin Analytics Endpoints
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/admin/stats` | Extended stats (users, rejected, cameras) |
| GET | `/api/admin/analytics/status-distribution` | Pie chart data |
| GET | `/api/admin/analytics/timeline?days=14` | Reports per day |
| GET | `/api/admin/analytics/gender-distribution` | Gender breakdown |
| GET | `/api/admin/analytics/city-distribution?limit=10` | Top cities |
| GET | `/api/admin/analytics/age-distribution` | Age group buckets |
| GET | `/api/admin/analytics/match-scores` | Score histogram |

### User Management (`src/pages/admin/UserManagement.tsx`)
- Table of all registered users
- Toggle role (USER ↔ ADMIN)
- Toggle active/inactive status
- Shows join date, email, current role badge

---

## Phase 5: Live Camera Face Detection — COMPLETE

### How It Works
1. Admin opens `/admin/live-camera` in browser
2. Clicks "Start Camera" → browser requests webcam via `getUserMedia()`
3. Video stream displayed in `<video>` element
4. Clicks "Start Detection" → captures frame every 2 seconds as base64 JPEG
5. Frame sent to `POST /api/live-camera/detect`
6. Backend: OpenCV decode → InsightFace face detection → embedding generation
7. Embedding compared against all missing persons (cosine similarity)
8. Matches above threshold (0.45) returned with composite scores
9. Results displayed in real-time match panel
10. Every detection stored as `LiveDetection` record in DB

### Backend Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/live-camera/detect` | Accept base64 frame, return matches |
| GET | `/api/live-camera/history` | Recent detection history |
| WS | `/api/live-camera/ws` | WebSocket for continuous streaming |

### Frontend (`src/pages/LiveCamera.tsx`)
- Camera controls: Start Camera, Start/Stop Detection, Turn Off
- Face detected / No face indicators on video overlay
- Live Matches panel: ranked matches with photo, scores, case ID
- Detection History panel: recent detections with timestamps
- "SCANNING" pulse indicator when detection is active

### Database Storage
Every detection creates a `LiveDetection` record:
- `id`, `snapshot_url`, `face_detected`
- `matched_missing_person_id` (FK), all score fields
- `detected_by` (FK → User), `detected_at` (timestamp)

---

## Phase 6: Polish — COMPLETE

### Notification System
- **Bell icon** in top bar with unread count badge
- Dropdown panel showing recent notifications
- Auto-refresh every 30 seconds
- "Mark all read" functionality

### Toast Notifications
- `ToastContext` with `success()`, `error()`, `warning()`, `info()` helpers
- Slide-up animation on toast appearance
- Auto-dismiss after 4 seconds
- Used on: profile save, password change, logout

### UI/UX Polish
- Role-aware top bar (Admin badge for admins)
- Smooth page transitions (fade-in animation)
- Custom scrollbar styling
- Responsive sidebar with user info panel
- Responsible AI notice on all dashboards

### Security
- JWT token expiry: 24 hours
- bcrypt password hashing (cost factor 12)
- Role-based access control on all protected routes
- 401 auto-redirect on token expiry
- Input validation on registration (password length, email format)

---

## Database Schema

```
Users
├── id (PK, UUID)
├── email (unique, indexed)
├── name
├── password_hash
├── role (USER | ADMIN)
├── phone, bio, avatar_url
├── is_active
├── created_at, updated_at

MissingPersons (+ reported_by FK → Users)
FoundPersons   (+ reported_by FK → Users)
Notifications  (+ user_id FK → Users)

LiveDetections
├── id (PK, UUID)
├── snapshot_url
├── face_detected (bool)
├── matched_missing_person_id (FK → MissingPerson)
├── face_similarity, age_score, gender_score, location_score, overall_match_score
├── detected_by (FK → Users)
├── detected_at (datetime)

Cameras, Matches, CameraAlerts, VerificationLogs (existing)
```

---

## File Structure

```
findai/
├── backend/
│   ├── app/
│   │   ├── models/
│   │   │   ├── user.py              (NEW — User ORM model)
│   │   │   └── models.py            (MODIFIED — reported_by, LiveDetection)
│   │   ├── routes/
│   │   │   ├── auth.py              (NEW — register, login, profile, users)
│   │   │   ├── admin.py             (NEW — analytics endpoints)
│   │   │   ├── live_camera.py       (NEW — frame detect, history, WebSocket)
│   │   │   ├── missing.py           (MODIFIED — auth, my-reports)
│   │   │   └── found.py             (MODIFIED — auth, my-reports)
│   │   ├── services/
│   │   │   └── auth_service.py      (NEW — JWT, bcrypt, dependencies)
│   │   ├── config.py                (MODIFIED — jwt_secret_key)
│   │   └── main.py                  (MODIFIED — register new routers)
│   └── requirements.txt             (MODIFIED — python-jose, bcrypt, websockets)
├── frontend/
│   └── src/
│       ├── contexts/
│       │   ├── AuthContext.tsx       (NEW — auth state, JWT, interceptors)
│       │   └── ToastContext.tsx      (NEW — toast notifications)
│       ├── components/
│       │   └── ProtectedRoute.tsx    (NEW — role-based route guard)
│       ├── layouts/
│       │   └── Layout.tsx           (MODIFIED — role nav, notif bell, top bar)
│       ├── pages/
│       │   ├── Login.tsx             (NEW — split-screen login)
│       │   ├── Register.tsx          (NEW — registration)
│       │   ├── Profile.tsx           (NEW — profile + password)
│       │   ├── MyReports.tsx         (NEW — user's reports)
│       │   ├── LiveCamera.tsx        (NEW — webcam + detection)
│       │   ├── Dashboard.tsx         (MODIFIED — role-aware)
│       │   └── admin/
│       │       ├── AdminDashboard.tsx (NEW — Recharts analytics)
│       │       └── UserManagement.tsx (NEW — user table)
│       ├── services/
│       │   └── api.ts               (MODIFIED — auth, admin, live camera APIs)
│       ├── index.css                  (MODIFIED — toast animation)
│       └── App.tsx                   (MODIFIED — auth + protected routes)
├── scripts/
│   └── seed_demo.py                 (MODIFIED — admin + user accounts)
└── FIND_AI_IMPLEMENTATION.md        (this file)
```

---

## Quick Start

```bash
# 1. Backend
cd findai/backend
pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8002

# 2. Seed demo data
cd findai
python scripts/seed_demo.py

# 3. Frontend
cd findai/frontend
npm install
npx vite --port 5173

# 4. Open http://localhost:5173
# Login: admin@findai.com / admin123 (Admin)
#        user@findai.com  / user123   (User)
```

## API Documentation

FastAPI auto-generates interactive API docs at:
- Swagger UI: `http://localhost:8002/docs`
- ReDoc: `http://localhost:8002/redoc`
