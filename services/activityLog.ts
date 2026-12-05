import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

// ----- Types -----
//
// Mirrors the shape returned by the routeit-api activity-log endpoints:
//   GET /api/platform/profile/activity-log?type&date_from&date_to&per_page
//   GET /api/platform/admin/merchants/{id}/audit-log?type&date_from&date_to&per_page
//
// Both share the same response shape: a paginated envelope where
// `data` is an array of `ActivityLogEntry` and `meta` is the standard
// Laravel pagination block.

export interface ActivityLogEntry {
  id: number | string;
  /** Stable machine-friendly event type, e.g. "login", "signup",
   *  "profile.updated", "order.created", "merchant.status_changed". */
  type: string;
  /** Short human-readable headline shown in the list row. */
  title: string;
  /** Optional longer description rendered below the title. */
  description?: string | null;
  /** Polymorphic relation pointer when the event was anchored to a
   *  domain resource (e.g. "order" / "merchant"). */
  resource_type?: string | null;
  resource_id?: string | number | null;
  ip_address?: string | null;
  /** Short user-agent label such as "Chrome on macOS" — already trimmed
   *  by the backend so the frontend doesn't have to parse a raw UA. */
  user_agent_short?: string | null;
  /** Free-form metadata bag — varies by event type. Treated as opaque
   *  display data, never relied on for control flow. */
  metadata?: Record<string, unknown> | null;
  /** ISO 8601 timestamp. */
  created_at: string;
}

export interface ActivityLogMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface ActivityLogFilters {
  /** Event type filter — pass through to the API. Omit (or pass "all")
   *  for the unfiltered stream. */
  type?: string;
  /** ISO date (YYYY-MM-DD) lower bound. */
  date_from?: string;
  /** ISO date (YYYY-MM-DD) upper bound. */
  date_to?: string;
  per_page?: number;
}

export interface ActivityLogResponse {
  entries: ActivityLogEntry[];
  meta: ActivityLogMeta;
}

// ----- Internal helpers -----

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

function getToken(): string {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return session.token;
}

function authHeaders(token: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  const tenantDomain = getAuthSession()?.tenant?.domain;
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;
  return headers;
}

function buildQuery(filters?: ActivityLogFilters): string {
  if (!filters) return '';
  const params = new URLSearchParams();
  if (filters.type && filters.type !== 'all') params.set('type', filters.type);
  if (filters.date_from) params.set('date_from', filters.date_from);
  if (filters.date_to) params.set('date_to', filters.date_to);
  if (filters.per_page) params.set('per_page', String(filters.per_page));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

const FALLBACK_META: ActivityLogMeta = {
  current_page: 1,
  last_page: 1,
  per_page: 0,
  total: 0,
};

async function fetchActivityLog(path: string, filters?: ActivityLogFilters): Promise<ActivityLogResponse> {
  const token = getToken();
  const url = `${API_BASE_URL}${path}${buildQuery(filters)}`;
  const response = await fetchWithDiagnostics(url, {
    method: 'GET',
    headers: authHeaders(token),
  }, { label: `activity-log get ${path}` });

  const payload = await parseApiEnvelope<ActivityLogEntry[]>(response) as
    & { success: boolean; message: string; data?: ActivityLogEntry[]; meta?: ActivityLogMeta };

  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Failed to load activity log');
  }

  const entries = payload.data ?? [];
  return {
    entries,
    meta: payload.meta ?? { ...FALLBACK_META, per_page: entries.length, total: entries.length },
  };
}

// ----- Exported API functions -----

/**
 * Fetch the signed-in user's own activity log, scoped by actor.
 *
 * The platform endpoint (`GET /platform/profile/activity-log`) requires
 * the `platform` token ability, which only platform actors
 * (`merchant_owner`, `platform_admin`) carry. Tenant actors
 * (`tenant_merchant`, `tenant_customer`, `tenant_driver`) hold a
 * tenant-scoped token without that ability, so they 403 there and must
 * use the tenant equivalent (`GET /auth/activity-log`). Both endpoints
 * return the identical envelope, so `fetchActivityLog` stays shared.
 *
 * Pass filters to scope the stream by event type or date range.
 */
export function fetchProfileActivityLog(filters?: ActivityLogFilters): Promise<ActivityLogResponse> {
  const actorType = getAuthSession()?.actorType ?? '';
  const path = actorType.startsWith('tenant_')
    ? '/auth/activity-log'
    : '/platform/profile/activity-log';
  return fetchActivityLog(path, filters);
}

/**
 * Platform-admin: fetch the audit log for a specific merchant. Backed
 * by `GET /platform/admin/merchants/{merchantId}/audit-log`. Same
 * envelope shape as the profile log.
 */
export function fetchMerchantAuditLog(merchantId: string, filters?: ActivityLogFilters): Promise<ActivityLogResponse> {
  const safeId = encodeURIComponent(merchantId);
  return fetchActivityLog(`/platform/admin/merchants/${safeId}/audit-log`, filters);
}
