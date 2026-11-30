# UrbanMind AI — architecture

## System overview

```text
Browser (Next.js 14, React 18, TypeScript, Tailwind)
  ├── public pages: /, /map, /analytics, /about, /login, /register
  └── protected pages: /report, /dashboard, /admin
           │  fetch (cookie or Bearer JWT)
           ▼
FastAPI backend (/api/v1)
  ├── routers: auth · reports · map · analytics · admin · notifications · system
  ├── services: image_analysis · nlp · duplicate · analytics · notifications · storage
  └── SQLAlchemy 2 ORM
           │
           ▼
PostgreSQL + PostGIS (Docker) / SQLite (local tests)
  └── uploads on a mounted volume; prediction_results persisted per generation
```

The frontend is a real client of the API — there are no hard-coded statistics. Every dashboard, chart and map reads database-backed endpoints at runtime.

## Request lifecycle for a new report

1. The citizen form validates inputs locally, previews photos and lets the user click or GPS-place a location.
2. `POST /api/v1/reports` validates fields with Pydantic, creates `locations`, `reports` and `report_images` rows with a generated reference and raw text.
3. NLP (`TF-IDF` + Logistic Regression, local) writes an `ai_analysis` row with keywords, summary, urgency, predicted category and explicit `statistical` mode; the original description stays untouched in `reports`.
4. Image analysis writes one `ai_analysis` row per photo. Mode is `demo`, `clip` or `yolo`; the mode is stored with the result and rendered in the UI.
5. Duplicate detection compares TF-IDF text similarity with haversine distance and stores a `duplicate` analysis row. Findings are review hints; nothing is deleted.
6. Notifications are created for the citizen and all active administrators; a `report_status_history` entry records `submitted`.
7. Status changes, AI corrections, resolution notes and user updates append to `admin_actions` for auditability.

## Data model (nine tables)

| Table | Purpose | Notable constraints / indexes |
| --- | --- | --- |
| `users` | Accounts, bcrypt hashes, `citizen`/`admin` role, activation | Unique email; index on role |
| `locations` | Coordinates and optional address/area | Composite lat/lng index; district index; PostGIS geography column with sync trigger and GiST index in PostgreSQL |
| `reports` | Original complaint, category, status, priority, timestamps, demo flag | Unique reference; indexes on status/category, location/status, created_at, demo flag; FK to user and location |
| `report_images` | Validated photo metadata and stored file path | FK to report; index on report_id |
| `ai_analysis` | NLP, image and duplicate results kept separate from original text | `analysis_type` and `model_mode`; composite report/type index; reviewer FK and correction flags |
| `report_status_history` | Immutable workflow trail | FK to report and changing user |
| `notifications` | In-app submission/status/resolution alerts | User/read index; FK to report |
| `admin_actions` | Audit trail for every privileged action | Admin FK; JSON details; report FK |
| `prediction_results` | Persisted forecasts and area-risk estimates | Unique (scope, key, generated_at); generated_at index; confidence, training-sample count and demo flag |

Relationships use cascades where a child cannot exist without its report, `RESTRICT` for locations referenced by reports, and `SET NULL` for user references that must survive user deletion. All primary keys are UUID strings.

## Services and models

- **Image analysis** (`app/services/image_analysis.py`): `demo` returns a clearly labelled filename-derived sample; `clip` performs real zero-shot classification with `openai/clip-vit-base-patch32`; `yolo` uses `yolov8n.pt` detections mapped to civic categories. Optional dependencies live in `requirements-ai.txt`; missing dependencies return an explicit 503 rather than a fake result. `model_status()` exposes the live configuration publicly.
- **NLP** (`app/services/nlp.py`): locally trained TF-IDF + Logistic Regression on curated synthetic civic complaints, plus stopword/keyword extraction, a rule-based urgency score and a deterministic summary. Mode is always `statistical`.
- **Duplicate detection** (`app/services/duplicate.py`) and **map clusters** (`app/api/map.py`): haversine distances; TF-IDF cosine similarity for text hints; DBSCAN (300 m, minimum 2 points) for map clusters.
- **Analytics** (`app/services/analytics.py`): monthly aggregates, linear trend with seasonal adjustment for forecasts, and a Random Forest weekly-risk model with minimum training sample checks. Every persisted prediction records model name, confidence, training size and whether demo data influenced it.
- **Exports** (`app/api/analytics.py`): CSV of report rows including `is_demo_data`; PDF summary generated with ReportLab and the same caveats shown in the UI.

## Security design

- Bcrypt password hashing; JWT HS256 in an httpOnly, SameSite=Lax cookie with bearer fallback for API clients.
- Role dependencies enforced server-side on every privileged route; the UI protection is an ergonomic layer, not the security boundary.
- Pydantic validation on all payloads; upload MIME allow-list and byte-size limits with random on-disk filenames.
- CORS restricted to configured origins; security headers and a per-IP in-process rate limiter on API routes.
- Public endpoints expose sanitised projections only; no citizen identity in map/analytics responses.
- Demo data is generated locally and flagged; no external AI API keys or hosted LLM calls are required.

## Deployment topology

Docker Compose runs `postgis` (with persistent volume), `backend` (uvicorn, health check, uploaded files volume) and `frontend` (production Next.js build). See [DEPLOYMENT.md](DEPLOYMENT.md) for production hardening. For multiple backend workers, replace the in-process rate limiter with a shared Redis store.
