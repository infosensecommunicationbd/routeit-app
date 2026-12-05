/*
 * Audit — Auto-dispatch client
 *   Before: UI-only toggle (no API calls). This client wraps the new
 *   /platform/merchant/dispatch/* and /driver/* endpoints.
 */

import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
    ...extra,
  };
  if (session.tenant?.domain) headers['X-Tenant-Domain'] = session.tenant.domain;
  return headers;
}

async function post<T>(path: string, body?: Record<string, unknown>): Promise<T> {
  const headers = authHeaders(body ? { 'Content-Type': 'application/json' } : {});
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: body ? JSON.stringify(body) : undefined,
  }, { label: `dispatch post ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data;
}

async function get<T>(path: string): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers: authHeaders(),
  }, { label: `dispatch get ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data;
}

// ─────────────────────────── Merchant ───────────────────────────

export interface AutoAssignResult {
  order_id: number;
  driver_id: number;
  driver_name: string | null;
  distance_km: number | null;
  assignment_expires_at: string | null;
}

export async function autoAssignOrder(orderId: number): Promise<AutoAssignResult> {
  return post<AutoAssignResult>(`/platform/merchant/dispatch/auto-assign/${orderId}`, {});
}

export interface DispatchCandidate {
  id: number;
  name: string | null;
  status: string;
  rating: number;
  distance_km: number | null;
  current_latitude: number | null;
  current_longitude: number | null;
}

export async function fetchDispatchCandidates(orderId: number): Promise<DispatchCandidate[]> {
  const data = await get<{ candidates: DispatchCandidate[] }>(`/platform/merchant/dispatch/candidates/${orderId}`);
  return data.candidates;
}

export interface DriverPosition {
  id: number;
  name: string;
  status: string;
  latitude: number;
  longitude: number;
  heading: number | null;
  speed: number | null;
  last_location_at: string | null;
  active_orders: number;
  vehicle_type: string | null;
  /** True when latitude/longitude come from a real GPS ping. False when
   *  the backend fell back to the driver's stored home location because
   *  no live position was available — the frontend uses this to surface
   *  a "showing home location" tooltip on the pin. */
  is_live?: boolean;
}

/**
 * Optional `since` filter — when set, the backend returns only drivers
 * whose `last_location_at` is strictly newer than the timestamp. The
 * response object also exposes `now` so the next call can pass the
 * server-clock value back as `since`, avoiding clock-skew bugs that
 * would happen if the client used Date.now() instead.
 */
export interface DriverPositionsResult {
  drivers: DriverPosition[];
  /** Server's current ISO timestamp. Pass as `since` on the next call
   *  to receive only the rows that have changed since this response. */
  now: string;
}

export async function fetchDriverPositions(options: { since?: string | null } = {}): Promise<DriverPositionsResult> {
  const qs = options.since ? `?since=${encodeURIComponent(options.since)}` : '';
  const data = await get<DriverPositionsResult>(`/platform/merchant/dispatch/driver-positions${qs}`);
  // Older payloads only had { drivers }; synthesize `now` so the client
  // code path is identical regardless of which version answered.
  return { drivers: data.drivers ?? [], now: data.now ?? new Date().toISOString() };
}

// ─────────────────────────── Driver ───────────────────────────

export interface OptimizedStop {
  order_id: number;
  order_number: string;
  pickup_address: string;
  pickup_latitude: number | null;
  pickup_longitude: number | null;
  distance_from_previous_km: number | null;
}

export async function fetchOptimizedRoute(): Promise<OptimizedStop[]> {
  const data = await get<{ stops: OptimizedStop[] }>('/driver/route');
  return data.stops;
}

// NOTE: the driver job-offer accept/decline flow lives in services/driverApp.ts
// (acceptOffer / declineOffer → /driver/orders/{id}/accept|decline). The old
// stubs here hit a non-existent /driver/assignments/... path and were removed.
