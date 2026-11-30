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

Deploy the API and the frontend as **two separate Vercel projects** from the same repository.

### Backend project (FastAPI)

- Leave **Root Directory** at the repository root. The committed `main.py` is the serverless entrypoint and `pyproject.toml` declares it explicitly:

  ```toml
  [tool.vercel]
  entrypoint = "main:app"
  ```

  Vercel previously reported `FASTAPI_ENTRYPOINT_NOT_FOUND` because the only candidate was `backend/app/main.py`, which is not a supported entrypoint location. Pointing Vercel at `backend.app.main:app` would also fail: the app uses absolute imports (`from app...`) that only resolve when `backend/` is on `sys.path`. The root `main.py` adds that path and re-exports `app`.

- **Dependencies**: Vercel's uv-based builder prefers `pyproject.toml` over `requirements.txt` when both exist. `pyproject.toml` is therefore the complete, authoritative runtime dependency list; `requirements.txt` is for local development and Docker. If you add a package, update **both** files (or remove `pyproject.toml` entirely and rely on auto-detection of the root `main.py` + `requirements.txt`). The committed `.python-version` pins Python 3.12 because `numpy==1.26.4` does not support Python 3.13.
- Set these environment variables in the Vercel project (Production and Preview):

  | Variable | Value |
  | --- | --- |
  | `SECRET_KEY` | long random secret |
  | `ENVIRONMENT` / `DEBUG` | `production` / `false` |
  | `DATABASE_URL` | managed PostgreSQL URL, e.g. `postgresql+psycopg://...` |
  | `CORS_ORIGINS` | exact frontend origin, e.g. `https://urbanmind.vercel.app` |
  | `FRONTEND_ORIGIN` | same frontend origin |
  | `COOKIE_SECURE` / `COOKIE_SAMESITE` | `true` / `none` when frontend and API are on different sites |
  | `SEED_DEMO_DATA` | `true` only for a clearly labelled demo |
  | `IMAGE_MODEL_MODE` | `demo` unless the optional AI packages are installed |

- On Vercel only `/tmp` is writable and it is ephemeral. When `DATABASE_URL` and `UPLOAD_DIR` are unset, the app defaults to `/tmp/urbanmind.db` and `/tmp/urbanmind/uploads` so it boots, but **data and photos reset between cold starts**. Use managed Postgres and object storage (or a container host) for anything real.
- Vercel functions have an uncompressed bundle limit (500 MB standard; larger with Large Functions). This backend installs scikit-learn, scipy, pandas and Pillow. If the build fails with a function-size error, host the backend on Render/Railway/Fly with the included `backend/Dockerfile` and keep Vercel for the frontend.

### Frontend project (Next.js)

- **Root Directory**: `frontend`
- **Framework preset**: Next.js
- Environment variable: `NEXT_PUBLIC_API_URL=https://<backend-project>.vercel.app` (origin only, no `/api/v1` suffix). It is baked in at build time, so redeploy after changing it.

### Auth across domains

When the frontend and API are on different sites, cookies must be `Secure` and `SameSite=None` (`COOKIE_SECURE=true`, `COOKIE_SAMESITE=none`). Some browsers block third-party cookies; the most robust setup is a custom domain pair under the same registrable domain (`app.example.com` + `api.example.com`) or a Next.js rewrite that proxies `/api/*` to the backend.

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
