# FindAI

> **"Every Face Matters. Every Second Counts."**

AI-powered humanitarian platform for reporting, matching and recovering missing persons using face recognition.

## 🔗 Live demo

**https://findai-app.vercel.app**

| Account | Email | Password |
|---|---|---|
| Admin | `admin@findai.com` | `admin123` |
| User | `user@findai.com` | `user123` |

No login needed for the public pages:
- File a complaint: https://findai-app.vercel.app/complaint
- Track a complaint: https://findai-app.vercel.app/track

> Demo note: the live demo uses temporary storage. New complaints and accounts reset periodically; the demo accounts and sample cases are restored automatically.

## Features

- Register missing persons and report found persons with a photo
- Automatic face matching (OpenCV YuNet + SFace) with human verification
- Public complaint portal (CNIC + phone, no account) with random tracking IDs
- Admin dashboard with analytics, verification center, live webcam scan and audit log
- AI case assistant (Alibaba Qwen, with offline fallback)
- English / Urdu interface

## Tech stack

React 18 · TypeScript · Vite · Tailwind CSS · FastAPI · SQLAlchemy · OpenCV · Vercel

## Project docs

- [Setup & usage](findai/README.md)
- [Deployment](findai/DEPLOY.md)
- [API reference](findai/docs/api.md) · [Architecture](findai/docs/architecture.md) · [Responsible AI](findai/docs/responsible_ai.md)
