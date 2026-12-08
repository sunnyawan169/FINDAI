# Deploying FindAI

## Current deployment (Vercel, all-in-one)

Live at **https://findai-app.vercel.app**. Vercel project `findai` is deployed from this `findai/` folder:

- `vercel.json` builds the React app (`frontend/`) and serves the FastAPI backend as a Python function (`api/index.py`).
- The database is SQLite in `/tmp` (temporary); demo data is re-seeded automatically on a fresh instance.
- `JWT_SECRET_KEY` is set as an encrypted Vercel environment variable.
- Face models in `backend/models/` are uploaded with the deployment (they are git-ignored, so deploy from a local copy that has them, or they are downloaded at startup).

The sections below describe the optional production setup with persistent storage (Render + Supabase).

| Part | Host | Why |
|------|------|-----|
| Website (React) | **Vercel** | Static site + rewrites `/api`, `/uploads`, `/snapshots` to the backend |
| API (FastAPI) | **Render** (Blueprint: `render.yaml` at the repository root) | Always-running server: face models, camera threads, live camera |
| Database | **Supabase Postgres** | Persistent; Render/Vercel disks are wiped on restart |
| Photos | **Supabase Storage** (bucket `findai`, created automatically) | Persistent file storage |

## 1. Supabase
1. Create a project at supabase.com.
2. **Connect → Session pooler** → copy the URI. Change `postgresql://` to `postgresql+psycopg2://` and append `?sslmode=require`.
3. **Project Settings → API**: copy the *Project URL* and the **service_role** key (server-only secret).
4. Put them in `backend/.env` (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`), then copy existing data:
   ```bash
   cd findai/backend
   python ../scripts/migrate_to_supabase.py --check   # test connection
   python ../scripts/migrate_to_supabase.py           # copy SQLite data
   ```

## 2. Backend on Render
1. Push this repository to GitHub.
2. Render → **New → Blueprint** → select the repo. Render reads `render.yaml`.
3. Fill in the secret values it asks for: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `CORS_ORIGINS` (your Vercel URL as a JSON list), optional `SMTP_USER`/`SMTP_PASSWORD`.
4. Check `https://<your-service>.onrender.com/api/health` returns `{"status":"ok"}`.

Free plan note: the service sleeps after ~15 min idle; the first request then takes up to a minute.

## 3. Website on Vercel
1. If your Render URL is not `https://findai-backend.onrender.com`, update the three rewrite destinations in `frontend/vercel.json`.
2. Deploy from `findai/frontend`:
   ```bash
   cd findai/frontend
   npx vercel login
   npx vercel --prod
   ```
   (or import the GitHub repo in Vercel with **Root Directory = `findai/frontend`**).

## Not supported on this setup
- The live-camera **websocket** endpoint cannot pass through Vercel rewrites (the app uses the HTTP endpoint, which works).
- Rate limits are per backend instance (fine for one Render instance).
