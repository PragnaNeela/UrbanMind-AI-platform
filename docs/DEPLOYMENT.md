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
| `SEED_DEMO_DATA` | `true` | `false` unless this is a clearly labelled demo |
| `IMAGE_MODEL_MODE` | `demo` | `clip` or `yolo` after installing `requirements-ai.txt` |
| `MAX_UPLOAD_MB`, `ALLOWED_IMAGE_TYPES` | 8 MB, JPEG/PNG/WebP | Keep strict; validate at the proxy too |
| `RATE_LIMIT_PER_MINUTE` | 120 | Tune for traffic; use a shared limiter for multiple workers |
| `FORECAST_MONTHS`, `MIN_TRAINING_SAMPLES` | 3, 12 | Adjust only with domain evidence |

Frontend configuration: set `NEXT_PUBLIC_API_URL` in `frontend/.env.local` for local runs or as a Docker build argument for the production image. It is compiled into the client bundle, so rebuild after changing it.

## Production hardening checklist

1. **TLS**: terminate HTTPS at a reverse proxy (Nginx/Caddy/load balancer). Forward `X-Forwarded-Proto` and `X-Forwarded-For`.
2. **Auth cookie**: the backend currently sets `secure=False` so local HTTP works. Behind HTTPS, change `secure=False` to `secure=True` in `backend/app/api/auth.py::_set_auth_cookie`, rebuild, and force all traffic through HTTPS.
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
