// In a Vercel Services deployment the browser calls the same origin:
// vercel.json routes /api/* to the FastAPI service. Local dev uses port 8000.
// An explicitly empty NEXT_PUBLIC_API_URL also means "same origin".
const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL;
const defaultApiUrl = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:8000';
const API_URL = (configuredApiUrl ?? defaultApiUrl).replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function extractMessage(payload: unknown, fallback: string): string {
  if (typeof payload === 'string') return payload;
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (typeof record.detail === 'string') return record.detail;
    if (Array.isArray(record.errors) && record.errors.length) {
      const first = record.errors[0] as Record<string, unknown>;
      return `${String(first.field ?? 'field')}: ${String(first.message ?? 'invalid')}`;
    }
    if (typeof record.message === 'string') return record.message;
  }
  return fallback;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch (error) {
    throw new ApiError('Cannot reach the UrbanMind API. Check that the backend is running.', 0, error);
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : await response.text().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      extractMessage(payload, `Request failed with status ${response.status}`),
      response.status,
      payload,
    );
  }
  return payload as T;
}

export function apiUrl(path: string): string {
  return `${API_URL}${path}`;
}

export const endpoints = {
  me: '/api/v1/auth/me',
  login: '/api/v1/auth/login',
  register: '/api/v1/auth/register',
  logout: '/api/v1/auth/logout',
  changePassword: '/api/v1/auth/change-password',
  reports: '/api/v1/reports',
  adminReports: '/api/v1/admin/reports',
  mapReports: '/api/v1/map/reports',
  mapConfig: '/api/v1/map/config',
  analytics: '/api/v1/analytics/dashboard',
  notifications: '/api/v1/notifications',
  adminUsers: '/api/v1/admin/users',
  adminActions: '/api/v1/admin/actions',
  predictionsGenerate: '/api/v1/analytics/predictions/generate',
  modelStatus: '/api/v1/system/model-status',
  exportCsv: '/api/v1/analytics/export/csv',
  exportPdf: '/api/v1/analytics/export/pdf',
};
