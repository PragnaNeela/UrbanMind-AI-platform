# Deployment guide

## Local stack (Docker Compose)

```powershell
cp .env.example .env
# Replace SECRET_KEY before exposing the stack to anyone else.
docker compose up --build
```

Services:

- `db` — PostGIS (`postgis/postgis:16-3.4`), health checked, persistent volume `postgres_data`.
- `backend` — FastAPI/uvicorn on port 8000, depends on a healthy database, uploads in `backend/storage`, health checked.
- `frontend` — production Next.js build on port 3000, `NEXT_PUBLIC_API_URL` baked in at build time.

Stop with `docker compose down`. Add `-v` to remove the database volume (this deletes all reports and uploads).

## Environment variables

Copy `.env.example` and set at minimum:

| Variable | Development default | Production guidance |
| --- | --- | --- |
| `SECRET_KEY` | development placeholder | Long random value; changing it invalidates existing tokens |
| `ENVIRONMENT` / `DEBUG` | `development` / `true` | `production` / `false` |
| `DATABASE_URL` | SQLite example locally; PostGIS in Compose | Managed PostgreSQL with PostGIS extension |
| `CORS_ORIGINS` | localhost:3000/127.0.0.1 | Exact HTTPS frontend origin(s) |
| `FRONTEND_ORIGIN` | localhost:3000 | Public frontend origin |
| `COOKIE_SECURE` / `COOKIE_SAMESITE` | `false` / `lax` | `true` / `none` for HTTPS APIs called from a different site |
| `SEED_DEMO_DATA` | `true` | `false` unless this is a clearly labelled demo |
| `IMAGE_MODEL_MODE` | `demo` | `clip` or `yolo` after installing `requirements-ai.txt` |
| `MAX_UPLOAD_MB`, `ALLOWED_IMAGE_TYPES` | 8 MB, JPEG/PNG/WebP | Keep strict; validate at the proxy too |
| `RATE_LIMIT_PER_MINUTE` | 120 | Tune for traffic; use a shared limiter for multiple workers |
| `FORECAST_MONTHS`, `MIN_TRAINING_SAMPLES` | 3, 12 | Adjust only with domain evidence |

Frontend configuration: set `NEXT_PUBLIC_API_URL` in `frontend/.env.local` for local runs or as a Docker build argument for the production image. It is compiled into the client bundle, so rebuild after changing it.

## Vercel deployment

### Recommended: one project with Vercel Services

The repository ships a `vercel.json` that deploys **both applications in one project**, so the single deployment URL shows the real website while `/api/*` reaches the FastAPI backend:

```json
{
  "services": {
    "web": { "root": "frontend/", "framework": "nextjs" },
    "api": { "root": "backend/", "framework": "fastapi", "entrypoint": "app.main:app" }
  },
  "rewrites": [
    { "source": "/api/(.*)", "destination": { "service": "api" } },
    { "source": "/(.*)", "destination": { "service": "web" } }
  ]
}
```

The committed config also routes `/docs`, `/redoc`, `/openapi.json` and `/uploads/*` to the API. In Vercel project settings, set **Framework** to **Services** (Services are beta but available on all plans). Root-level `main.py`/`pyproject.toml` are only needed if you instead deploy the backend alone from the repository root; in Services mode the backend service root is `backend/` and installs `backend/requirements.txt`.

The frontend API base defaults to **same-origin** in production (`frontend/src/lib/api.ts`), so no `NEXT_PUBLIC_API_URL` is needed on Vercel. If a stale value such as `http://localhost:8000` exists in the project env, delete it or set `NEXT_PUBLIC_API_URL` to an empty string. Local `npm run dev` still uses `http://localhost:8000`.

Set these environment variables on the Vercel project (Production and Preview):

| Variable | Value |
| --- | --- |
| `SECRET_KEY` | long random secret |
| `ENVIRONMENT` / `DEBUG` | `production` / `false` |
| `DATABASE_URL` | managed PostgreSQL URL, e.g. `postgresql+psycopg://...` |
| `CORS_ORIGINS` / `FRONTEND_ORIGIN` | the deployment or custom domain — same-origin calls keep cookies first-party |
| `COOKIE_SECURE` / `COOKIE_SAMESITE` | `true` / `lax` for a single shared domain |
| `SEED_DEMO_DATA` | `true` only for a clearly labelled demo |
| `IMAGE_MODEL_MODE` | `demo` unless the optional AI packages are installed |

### Alternative: two separate Vercel projects

- **Backend**: Root Directory at the repository root. `main.py` is the entrypoint and `pyproject.toml` declares `entrypoint = "main:app"`. Because Vercel's uv builder prefers `pyproject.toml`, keep its `[project].dependencies` list complete whenever `requirements.txt` changes.
- **Frontend**: Root Directory `frontend`, Framework preset Next.js, `NEXT_PUBLIC_API_URL=https://<backend-project>.vercel.app` (origin only, no `/api/v1` suffix). Rebuild after changing it. In this mode use `COOKIE_SECURE=true` and `COOKIE_SAMESITE=none`, and note that browsers may block third-party cookies — a shared custom domain or the Services setup above avoids that.

### Vercel runtime limits

On Vercel only `/tmp` is writable and it is ephemeral. When `DATABASE_URL` and `UPLOAD_DIR` are unset, the app defaults to `/tmp/urbanmind.db` and `/tmp/urbanmind/uploads` so it boots, but **data and photos reset between cold starts**. Use managed Postgres and object storage for anything real. Functions have an uncompressed bundle limit (500 MB standard; larger with Large Functions); if the build fails on size, host the backend on Render/Railway/Fly with `backend/Dockerfile` and keep the frontend on Vercel.

## Production hardening checklist

1. **TLS**: terminate HTTPS at a reverse proxy (Nginx/Caddy/load balancer). Forward `X-Forwarded-Proto` and `X-Forwarded-For`.
2. **Auth cookie**: set `COOKIE_SECURE=true` behind HTTPS. If the frontend and API are on different sites (for example two `*.vercel.app` projects), also set `COOKIE_SAMESITE=none`; otherwise keep `lax`. Prefer same-site custom domains (for example `app.example.com` + `api.example.com`) or proxy `/api` through the frontend so the cookie stays first-party.
3. **Secrets**: use a secret manager or injected environment variables; never commit `.env`. `SECRET_KEY`, SMTP credentials and database URLs must be private.
4. **Database schema**: use Alembic rather than `create_all` for ongoing migrations. The initial migration is `backend/alembic/versions/0001_initial.py`:

   ```powershell
   cd backend
   ..\.venv\Scripts\alembic upgrade head
   ```

   Ensure the `postgis` extension and geography trigger exist (they are created by `init_db()` and the migration).
5. **Demo data**: set `SEED_DEMO_DATA=false` for real deployments. The seed only runs on an empty user table, but the flag should be off in production.
6. **AI honesty**: keep `IMAGE_MODEL_MODE=demo` unless `requirements-ai.txt` is installed. Verify with `GET /api/v1/system/model-status`; demo results are labelled in the UI and stored with `model_mode=demo`.
7. **Rate limiting**: the built-in limiter is per process. For multiple uvicorn workers or replicas, add a Redis-backed limiter at the proxy or application layer.
8. **Backups**: schedule PostgreSQL dumps and versioned backups of the uploaded-images volume. Test restores.
9. **Observability**: monitor `GET /api/v1/health`, container logs, disk usage of uploads, and the `admin_actions` table for unexpected privileged changes.
10. **Privacy**: public map and analytics responses are sanitised; keep it that way when adding endpoints. Restrict the uploads directory from direct directory listing.

## Optional real image models

```powershell
.\.venv\Scripts\python -m pip install -r requirements-ai.txt
```

Then set `IMAGE_MODEL_MODE=clip` (zero-shot CLIP, downloads weights on first use) or `IMAGE_MODEL_MODE=yolo` (YOLOv8n detections) and restart the backend. Without the optional packages, selecting either mode returns HTTP 503 with an explicit message instead of a fabricated prediction.

## Scaling notes

- The API is stateless apart from uploads; scale backend replicas behind a proxy, but move uploads to object storage and share the rate limiter first.
- PostGIS indexes (`geography` GiST, lat/lng, status/category) support spatial and filtered queries; add indexes based on observed query plans as data grows.
- Forecast jobs are explicit admin-triggered writes to `prediction_results`; schedule `POST /api/v1/analytics/predictions/generate` if periodic refreshes are needed.

## Verification after deployment

```powershell
curl https://your-api/api/v1/health
curl https://your-api/api/v1/system/model-status
```

Then sign in through the frontend, submit a test report, verify its status workflow, and export the admin CSV. Remove or clearly label any test records before publishing.
