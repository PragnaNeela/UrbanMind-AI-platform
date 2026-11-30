# Testing guide

## Automated checks

Run commands from the repository root. PowerShell examples assume the virtual environment exists at `.venv`.

### Backend integration tests

The suite uses a temporary SQLite database and FastAPI's `TestClient`; no PostgreSQL, SMTP or AI model download is required.

```powershell
.\.venv\Scripts\python -m pytest backend/tests -q
# or
cd backend
..\ .venv\Scripts\python -m pytest tests -q
```

Covered behaviour:

- health and model-status transparency endpoints
- registration, duplicate-email rejection, login, profile update and password change
- role enforcement (citizens cannot use admin routes or view other users' reports)
- report submission with a real multipart image, generated reference, status history and notifications
- AI analysis records with honest demo/statistical mode labels
- public map markers omitting citizen identity and DBSCAN clusters
- analytics aggregates, forecasts and admin-only CSV/PDF exports

Current result: `9 passed`. If a test fails due to a stale local database, delete the temporary test database (pytest creates a fresh one) and rerun.

### Frontend production build

```powershell
cd frontend
npm ci
npm run build
```

`next build` compiles the app, runs ESLint and performs full TypeScript type checking. A successful build prints all eleven routes (`/`, `/about`, `/admin`, `/analytics`, `/api/health`, `/dashboard`, `/login`, `/map`, `/register`, `/report`, `/_not-found`).

If the build reports an invalid Win32 SWC binary or a missing `maplibre-gl` declaration, reinstall the native dependencies:

```powershell
Remove-Item -Recurse -Force node_modules\@next\swc-win32-x64-msvc, node_modules\maplibre-gl
npm install --no-audit --no-fund
```

### Lint

```powershell
cd frontend
npm run lint
```

## Manual smoke test

1. Start the stack with `docker compose up --build`, or locally: backend `uvicorn app.main:app --app-dir backend --reload --port 8000` and frontend `npm run dev`.
2. Visit `http://localhost:3000` — the landing page must show live counts, not placeholders.
3. Visit `http://localhost:8000/docs` and `GET /api/v1/health`, `GET /api/v1/system/model-status`.
4. Log in as a citizen (`citizen1@urbanmind.demo` / `DemoPass123!`) at `/login`.
5. Open `/report`: add a title, description, category, optional photo, map click and timestamp; submit. Confirm the unique reference and that demo image mode is labelled, not hidden.
6. Open `/dashboard`: confirm the new report, notification, status counts and nearby problems. Edit the profile and change the password; log out and back in with the new password.
7. Open `/map` (public, can be logged out): filter by category/status/area/date, click a marker, confirm no citizen identity appears, and note a recurring cluster.
8. Open `/analytics`: compare category counts with the dashboard, inspect the forecast caveat and confidence values.
9. Log in as admin (`admin@urbanmind.demo` / `DemoPass123!`) and open `/admin`: verify KPIs, review a report — change status to `in_progress`, save resolution notes, correct an AI category — then confirm the audit log and the citizen's notification after switching accounts.
10. Download CSV and PDF from the admin page; confirm `is_demo_data` is present in the CSV and caveats in the PDF.
11. Generate predictions from the admin page and confirm `prediction_results` rows appear with confidence and training samples.

## Demo data expectations

Seeding happens only when the user table is empty and `SEED_DEMO_DATA=true`. Expect six users (one admin, five citizens), 180 synthetic reports and labelled synthetic images. Every synthetic report has `is_demo_data=True` and is rendered with a “Demo data” badge. A fresh database with `SEED_DEMO_DATA=false` should show zero reports and no demo credentials.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Frontend shows a connection error | `NEXT_PUBLIC_API_URL` and backend port; open `/api/health` on the frontend |
| Login returns 401 | Correct demo email/password; bearer token takes precedence over a stale cookie |
| Report upload returns 415/400 | File must be JPEG/PNG/WebP and ≤ 8 MB |
| Image analysis returns 503 | `clip`/`yolo` selected without `requirements-ai.txt`; switch to `demo` or install dependencies |
| Admin page redirects to login | Account role must be `admin`; admin routes are protected server-side |
| 429 responses | `RATE_LIMIT_PER_MINUTE` exceeded for the client IP |
