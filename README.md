# UrbanMind AI

**Intelligent City Problem Prediction Platform**  
*Turning City Problems into Intelligent Solutions.*

UrbanMind AI is a complete full-stack civic intelligence application: citizens report urban problems with photos and map locations, transparent AI assistance analyses the reports, and city administrators review, verify and track them through a real database-backed workflow. Interactive maps, duplicate detection, forecasts and audit logs turn individual complaints into actionable city insight.

> **Honesty first:** synthetic demo records are labelled everywhere, and demo image predictions are explicitly marked as demo results. Forecasts are estimates with confidence values, never confirmed future events.

---

## What is included

| Layer | Technology | Highlights |
| --- | --- | --- |
| Frontend | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Recharts, MapLibre GL | Premium responsive UI, landing page, auth pages, citizen dashboard, admin command centre, public map and analytics |
| Backend | Python 3.10, FastAPI, Pydantic 2, SQLAlchemy 2 | 37 REST routes, validation, JWT auth, RBAC, rate limiting, uploads, exports |
| Database | PostgreSQL + PostGIS (SQLite fallback) | 9 tables, foreign keys, indexes, timestamps, geography column, Alembic migration |
| AI / ML | scikit-learn, optional CLIP / YOLO | Local TF-IDF NLP classifier, TF-IDF + haversine duplicate hints, trend forecast, Random Forest risk model, configurable image classification |
| Testing | pytest, httpx/TestClient, Next.js build | Auth, reporting, AI transparency, map privacy, analytics, exports |
| Deployment | Docker Compose, multi-stage frontend Dockerfile, Vercel (split frontend/API projects) | PostGIS + backend + frontend with health checks and persistent volumes; see [deployment guide](docs/DEPLOYMENT.md) |

### Core features

- **Landing page** with live database statistics, animated city visual, interactive map preview, methodology and reporting CTA.
- **Authentication** with bcrypt password hashing, JWT in httpOnly cookies, registration, login, logout, profile editing and password change.
- **Role-based access**: citizens manage their own reports; admin routes are protected server-side and in the UI.
- **Citizen reporting**: title, description, 8 categories, up to 5 validated photos with previews, map/GPS location, date/time, unique reference and status tracking.
- **AI analysis**: separate NLP and image records, keyword/urgency/summary extraction, category suggestions, human correction of AI output.
- **Interactive map**: OpenStreetMap tiles, category colours, filters, privacy-sanitised marker details, DBSCAN clusters and a location picker.
- **Duplicate / cluster detection**: geographic distance plus text similarity; recurring issues are flagged, never auto-deleted.
- **Predictive analytics**: monthly trend forecasts, confidence scores, weekly Random Forest area risk, hotspots, caveats and persisted prediction records.
- **Admin dashboard**: real database KPIs, charts, review queue, status workflow, AI corrections, user management, audit log, CSV/PDF export and prediction regeneration.
- **Notifications**: in-app submission, status-change and resolution notifications, plus new-report alerts for administrators.

---

## Quick start

### Option A — Docker Compose (recommended)

```powershell
cp .env.example .env
# Edit .env and replace SECRET_KEY for any non-local deployment.
docker compose up --build
```

- Frontend: <http://localhost:3000>
- Backend API docs: <http://localhost:8000/docs>
- Health: <http://localhost:8000/api/v1/health>

The Compose stack starts PostGIS, runs the backend and frontend, seeds synthetic demonstration data on an empty database, and mounts uploads to `backend/storage`.

### Option B — Local development without Docker

Requires Python 3.10+ and Node 20+.

```powershell
# Backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
cp .env.example .env
# In .env set DATABASE_URL=sqlite:///./urbanmind.db for a dependency-free local DB.
.\.venv\Scripts\python -m uvicorn app.main:app --app-dir backend --reload --port 8000
```

```powershell
# Frontend (second terminal)
cd frontend
npm install
npm run dev
```

The frontend reads `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`). Create `frontend/.env.local` with `NEXT_PUBLIC_API_URL=http://localhost:8000` if you need to override it.

### Demonstration accounts

Seeding runs only when the user table is empty.

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@urbanmind.demo` | `DemoPass123!` |
| Citizen | `citizen1@urbanmind.demo` … `citizen5@urbanmind.demo` | `DemoPass123!` |

The seed creates 180 synthetic reports marked `is_demo_data=True`, with synthetic images and clearly labelled demo image predictions. Set `SEED_DEMO_DATA=false` for a clean production database.

---

## AI transparency

| Capability | Mode | Honest label |
| --- | --- | --- |
| Image classification | `demo` (default), `clip`, or `yolo` | Demo mode returns a filename-derived sample and is labelled `demo`. CLIP/YOLO use real pretrained models and are labelled `real`. |
| NLP classification, keywords, urgency, summary | Local TF-IDF + Logistic Regression | Labelled `statistical`; trained on curated synthetic civic examples. |
| Duplicate / recurrence hints | TF-IDF + haversine distance | Labelled `statistical`; human review required. |
| Forecasts and area attention | Trend/seasonal model + Random Forest | Labelled estimates with confidence, training samples and caveats. |

To enable real image analysis:

```powershell
.\.venv\Scripts\python -m pip install -r requirements-ai.txt
# Set IMAGE_MODEL_MODE=clip or IMAGE_MODEL_MODE=yolo in .env, then restart the backend.
```

CLIP downloads model weights on first use. Without the optional dependency install, selecting `clip` or `yolo` returns an explicit service error instead of silently pretending to run a model. Check the live configuration at `GET /api/v1/system/model-status`.

---

## Repository structure

```text
urbanmind-ai/
├── backend/
│   ├── app/
│   │   ├── api/          # auth, reports, map, analytics, admin, notifications, system
│   │   ├── services/     # image analysis, NLP, duplicates, analytics, notifications, storage
│   │   ├── utils/        # synthetic demo seed and geo helpers
│   │   ├── config.py     # environment settings
│   │   ├── constants.py  # categories, statuses, labels, colours
│   │   ├── database.py   # engine, sessions, PostGIS setup
│   │   ├── deps.py       # auth dependencies
│   │   ├── models.py     # all nine database tables
│   │   ├── schemas.py    # Pydantic request/response contracts
│   │   ├── crud.py       # serialisation and reference generation
│   │   ├── security.py   # passwords, JWT, cookie name
│   │   └── main.py       # FastAPI app, middleware, error handlers
│   ├── alembic/          # migration environment and 0001_initial.py
│   └── tests/            # pytest API tests
├── frontend/
│   ├── src/app/          # landing, login, register, report, map, analytics, about, dashboard, admin
│   ├── src/components/   # maps, charts, forms, tables, shells, states, badges
│   ├── src/lib/          # API client, auth provider, types, constants, utilities
│   └── public/           # favicon and robots.txt
├── docs/
│   ├── API.md
│   ├── ARCHITECTURE.md
│   ├── DEPLOYMENT.md
│   └── TESTING.md
├── docker-compose.yml
├── requirements.txt
├── requirements-ai.txt
├── alembic.ini
└── .env.example
```

---

## Environment configuration

Copy `.env.example` to `.env`. Important variables:

| Variable | Purpose | Default |
| --- | --- | --- |
| `SECRET_KEY` | JWT signing secret | development placeholder — **change in production** |
| `DATABASE_URL` | SQLAlchemy database URL | PostgreSQL in Compose; SQLite example for local use |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:3000,http://127.0.0.1:3000` |
| `SEED_DEMO_DATA` | Seed synthetic users/reports into an empty database | `true` |
| `IMAGE_MODEL_MODE` | `demo`, `clip` or `yolo` | `demo` |
| `MAX_UPLOAD_MB` | Maximum photo size | `8` |
| `RATE_LIMIT_PER_MINUTE` | Per-IP/per-route request limit | `120` |
| `FORECAST_MONTHS` | Forecast horizon | `3` |
| `MIN_TRAINING_SAMPLES` | Minimum history for Random Forest estimates | `12` |
| `NEXT_PUBLIC_API_URL` | Frontend API base URL | `http://localhost:8000` |

SMTP placeholders exist but the shipped notification system is **in-app only**; no email is sent.

---

## Testing

```powershell
# Backend integration tests (temporary SQLite database, no external services)
cd backend
..\ .venv\Scripts\python -m pytest tests -q

# Frontend production build (type check + lint)
cd frontend
npm run build
```

See [docs/TESTING.md](docs/TESTING.md) for the full test matrix and manual smoke-test steps.

---

## Documentation

- [API reference](docs/API.md)
- [Architecture and data model](docs/ARCHITECTURE.md)
- [Testing guide](docs/TESTING.md)
- [Deployment guide](docs/DEPLOYMENT.md)

Interactive OpenAPI documentation is also served by the backend at `/docs` and ReDoc at `/redoc`.

---

## Security and privacy notes

- Passwords are hashed with bcrypt; registration can never self-assign the admin role.
- JWTs are stored in httpOnly cookies, with bearer-token support for API clients and Swagger.
- Public map endpoints return issue metadata and coordinates only — no citizen name, email, phone or password hash.
- Uploads are validated by MIME type and size, stored with random filenames, and served from a dedicated static mount.
- Admin actions (status changes, AI corrections, resolution notes, user updates) are recorded in `admin_actions`.
- Security headers and a per-IP rate limiter are enabled. The limiter is in-process; use a shared Redis-backed limiter before running multiple backend workers.

---

## Production checklist

1. Replace `SECRET_KEY`, set `ENVIRONMENT=production`, `DEBUG=false`, and tighten `CORS_ORIGINS`.
2. Set `SEED_DEMO_DATA=false` for the production database, or keep it `true` only for a clearly labelled public demo.
3. Terminate TLS at a reverse proxy and forward `X-Forwarded-Proto`; set the auth cookie `secure=True` behind HTTPS (see deployment guide).
4. Use Alembic migrations rather than relying on `create_all` for schema changes.
5. Back up PostgreSQL and the uploaded-image volume; monitor `/api/v1/health`.
6. Choose `IMAGE_MODEL_MODE=clip` or `yolo` with `requirements-ai.txt` if real photo classification is required; otherwise leave demo mode clearly labelled.
7. Replace the in-process rate limiter with a shared store for multi-worker deployments.

---

## Known limitations

- Image analysis in the default configuration is a labelled demonstration, not a real vision model.
- The TF-IDF NLP model is trained on curated synthetic civic text, not on a city's historical corpora.
- Forecasts describe patterns in available reports; reporting behaviour, under-reporting and seasonal events can bias them.
- SMTP variables are present but email delivery is not implemented; notifications are in-app.
- The rate limiter is per process and suitable for a single backend instance.
