# UrbanMind AI — API reference

All routes are served by the FastAPI backend under the `/api/v1` prefix.

- Interactive Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- OpenAPI JSON: `http://localhost:8000/openapi.json`
- Health check: `GET /api/v1/health`
- AI transparency: `GET /api/v1/system/model-status`

## Authentication

Two equivalent methods are supported:

1. **httpOnly cookie** `urbanmind_token` (used by the browser frontend). Set by `/auth/register` and `/auth/login`, cleared by `/auth/logout`.
2. **Bearer token** in the `Authorization: Bearer <token>` header (used by Swagger, scripts and API clients). When both are present, the bearer token takes precedence.

Tokens are JWTs signed with `SECRET_KEY` (HS256) and expire after `ACCESS_TOKEN_EXPIRE_MINUTES` (default 1440). Roles are `citizen` and `admin`. Registration can never assign the admin role.

Error responses use FastAPI's standard shape: `{"detail": "..."}`. Validation errors return HTTP 422 with a list of field errors. Unauthenticated requests return 401; insufficient role returns 403.

## Endpoint summary

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | Create a citizen account, set auth cookie, return token + user |
| `POST` | `/api/v1/auth/login` | Public | JSON or OAuth2 form login, set auth cookie, return token + user |
| `POST` | `/api/v1/auth/logout` | Public | Clear the auth cookie |
| `GET` | `/api/v1/auth/me` | User | Current user profile |
| `PATCH` | `/api/v1/auth/me` | User | Update `full_name` and/or `phone` |
| `POST` | `/api/v1/auth/change-password` | User | Verify current password and replace with a new one |
| `POST` | `/api/v1/reports` | User | Submit a new report (multipart/form-data) |
| `GET` | `/api/v1/reports` | User | Paginated report list — own reports for citizens, all for admins |
| `GET` | `/api/v1/reports/{id}` | Owner/Admin | Full report with images, analyses, status history |
| `PATCH` | `/api/v1/reports/{id}/status` | Admin | Change workflow status, append history, notify citizen, audit |
| `PATCH` | `/api/v1/reports/{id}/resolution` | Admin | Save resolution notes and audit |
| `POST` | `/api/v1/reports/{id}/ai-correction` | Admin | Correct image AI category, mark analysis reviewed, update report category, audit |
| `GET` | `/api/v1/reports/{id}/similar` | Admin | Up to 10 similar reports with scores and reasons |
| `DELETE` | `/api/v1/reports/{id}` | Admin | Manual removal of spam/duplicates; audited, never automatic |
| `GET` | `/api/v1/map/reports` | Public | Privacy-sanitised markers, filters and DBSCAN clusters |
| `GET` | `/api/v1/map/reports/{id}` | Public | Sanitised marker detail — no citizen identity |
| `GET` | `/api/v1/map/config` | Public | Categories, statuses, colours, tile URL and default view |
| `GET` | `/api/v1/analytics/dashboard` | Public | Aggregates, forecasts, hotspots and caveats |
| `POST` | `/api/v1/analytics/predictions/generate` | Admin | Recompute and persist prediction records |
| `GET` | `/api/v1/analytics/export/csv` | Admin | Download all report rows as CSV (optional `status`, `category` filters) |
| `GET` | `/api/v1/analytics/export/pdf` | Admin | Download an analytics summary PDF with caveats |
| `GET` | `/api/v1/admin/reports` | Admin | Paginated list across all citizens |
| `GET` | `/api/v1/admin/users` | Admin | User list (`limit` 1–500) |
| `PATCH` | `/api/v1/admin/users/{id}` | Admin | Update `full_name`, `role` and/or `is_active`; audited |
| `GET` | `/api/v1/admin/actions` | Admin | Recent administrative audit log (`limit` 1–500) |
| `GET` | `/api/v1/notifications` | User | Current user's notifications (default limit 50) |
| `GET` | `/api/v1/notifications/unread-count` | User | `{ "count": n }` |
| `PATCH` | `/api/v1/notifications/{id}/read` | User | Mark one notification read (owner only) |
| `PATCH` | `/api/v1/notifications/read-all` | User | Mark all of the user's notifications read |
| `GET` | `/api/v1/health` | Public | Service status, version, environment, database type |
| `GET` | `/api/v1/system/model-status` | Public | Image mode/model, real-vs-demo flag, NLP model |

## Submitting a report

`POST /api/v1/reports` expects `multipart/form-data` (not JSON) because it accepts photos:

| Field | Type | Rules |
| --- | --- | --- |
| `title` | string | 5–180 characters |
| `description` | string | 10–5000 characters |
| `category` | string | One of: `road_damage`, `garbage`, `water_leak`, `drainage_sewage`, `streetlights`, `traffic`, `public_infrastructure`, `other` |
| `latitude` | number | −90…90 |
| `longitude` | number | −180…180 |
| `address` | string (optional) | ≤ 300 characters |
| `city` | string | ≤ 120 characters, default `Sample City` |
| `district` / `landmark` | string (optional) | ≤ 120 / 180 characters |
| `occurred_at` | ISO datetime (optional) | Defaults to server time |
| `gps_used` | boolean | Records whether coordinates came from device GPS |
| `files` | file(s) | 0–5 images, JPEG/PNG/WebP, ≤ 8 MB each |

The response is a full `ReportOut`: unique `reference`, original fields, location, image URLs, every `AiAnalysis` record (each with `model_mode` of `real`, `demo` or `statistical`), status history and demo flag. Submission creates an in-app notification for the citizen and a new-report alert for administrators.

Example:

```powershell
$token = (Invoke-RestMethod http://localhost:8000/api/v1/auth/login -Method Post -ContentType application/json -Body '{"email":"citizen1@urbanmind.demo","password":"DemoPass123!"}').access_token
$headers = @{ Authorization = "Bearer $token" }
Invoke-RestMethod http://localhost:8000/api/v1/reports -Method Post -Headers $headers -Form @{
  title = 'Deep pothole near the market'; description = 'A deep pothole is damaging vehicles on the main road.'
  category = 'road_damage'; latitude = 28.6139; longitude = 77.2090; city = 'Sample City'
}
```

## Report statuses

`submitted` → `under_review` → `verified` → `in_progress` → `resolved`; `rejected` is available for invalid reports. Every change is written to `report_status_history` and (for admin actions) `admin_actions`, and triggers a citizen notification.

## Privacy guarantees on public routes

`GET /api/v1/map/reports`, `GET /api/v1/map/reports/{id}`, `GET /api/v1/analytics/dashboard`, `GET /api/v1/health` and `GET /api/v1/system/model-status` are unauthenticated and deliberately omit user IDs, names, emails, phone numbers, exact street addresses where applicable, and all analysis notes that could identify a citizen.

## Analytics response structure

`GET /api/v1/analytics/dashboard` returns:

- `summary` — totals per status, real vs. synthetic counts, duplicate groups, average resolution hours
- `by_category`, `by_status`, `by_district` — counts with labels and colours
- `monthly` — observed monthly counts
- `forecasts` — estimated future counts with `confidence` and `training_samples`
- `hotspots`, `duplicate_groups`, `predictions` — geographic clusters, similarity hints and persisted model results
- `caveats` — explicit limitations; `generated_at` timestamp

Forecast fields are estimates, never confirmed incidents. Synthetic records are counted separately and flagged via `is_demo_data` / `demo_data_present`.
