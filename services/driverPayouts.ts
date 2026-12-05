import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import type { DriverPayoutStatus, PayoutDestination } from './driverApp';

/*
 * Merchant-side driver payouts API.
 *
 * The driver app's "Request payout" CTA creates a PayoutRequest (Pending).
 * The merchant works the resulting queue from /dashboard/driver-payouts:
 * approve -> Processing, reject -> Rejected (with reason), mark paid -> Paid
 * (which settles the ledger server-side). Mirrors the auth/envelope pattern
 * in services/drivers.ts.
 */

export type MerchantPayoutStatus = DriverPayoutStatus | 'Cancelled';

export interface MerchantPayoutRequest {
  id: number;
  driver_id: number;
  driver_name: string;
  /** Owning tenant name — only present on the platform-admin (cross-tenant)
   *  feed, so the super-admin queue can show which merchant a request is from.
   *  Absent on the tenant-scoped merchant feed. */
  tenant_name?: string;
  requested_at: string;
  amount_cents: number;
  currency: string;
  status: MerchantPayoutStatus;
  method: string;
  destination?: PayoutDestination | null;
  reason?: string | null;
  decided_at?: string | null;
  decided_by_name?: string | null;
  deleted_at?: string | null;
}

export interface MerchantPayoutStats {
  pending: number;
  processing: number;
  paid_count: number;
  /** Filter-independent count of Rejected requests (tenant-wide), from the API
   *  stats block. Optional so existing `EMPTY_STATS` literals stay valid. */
  rejected?: number;
  paid_cents: number;
  /** Cross-tenant COUNT of Paid requests, from the platform-admin stats block.
   *  Optional — the merchant feed reports paid_count/paid_cents instead, and a
   *  cross-tenant money sum is meaningless (mixed currencies). */
  paid?: number;
}

export interface MerchantPayoutListResponse {
  data: MerchantPayoutRequest[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    stats: MerchantPayoutStats;
  };
}

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

function getSessionInfo(): { token: string; tenantId?: string; tenantDomain?: string } {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return { token: session.token, tenantId: session.tenant?.id, tenantDomain: session.tenant?.domain };
}

async function request<T>(method: string, path: string, body?: Record<string, unknown>): Promise<{ data: T; meta?: Record<string, unknown> }> {
  const { token, tenantDomain } = getSessionInfo();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const init: RequestInit = { method, headers };
  if (body) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, init, {
    label: `driver-payouts ${method.toLowerCase()} ${path}`,
  });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }
  return { data: payload.data as T, meta: (payload as { meta?: Record<string, unknown> }).meta };
}

export async function fetchMerchantPayoutRequests(params?: {
  status?: string;
  driver_id?: number;
  date_from?: string;
  date_to?: string;
  per_page?: number;
  page?: number;
  trash?: 'active' | 'only' | 'with';
}): Promise<MerchantPayoutListResponse> {
  const { tenantId } = getSessionInfo();
  const sp = new URLSearchParams();
  if (tenantId) sp.set('tenant_id', tenantId);
  if (params?.status) sp.set('status', params.status);
  if (params?.driver_id) sp.set('driver_id', String(params.driver_id));
  if (params?.date_from) sp.set('date_from', params.date_from);
  if (params?.date_to) sp.set('date_to', params.date_to);
  if (params?.per_page) sp.set('per_page', String(params.per_page));
  if (params?.page) sp.set('page', String(params.page));
  if (params?.trash) sp.set('trash', params.trash);

  const qs = sp.toString();
  const { data, meta } = await request<MerchantPayoutRequest[]>(
    'GET',
    `/platform/merchant/driver-payout-requests${qs ? '?' + qs : ''}`,
  );
  return {
    data: data ?? [],
    meta: (meta as MerchantPayoutListResponse['meta']) ?? {
      current_page: 1,
      last_page: 1,
      per_page: 25,
      total: (data ?? []).length,
      stats: { pending: 0, processing: 0, paid_count: 0, rejected: 0, paid_cents: 0 },
    },
  };
}

function tenantBody(extra?: Record<string, unknown>): Record<string, unknown> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...extra };
  if (tenantId) body.tenant_id = tenantId;
  return body;
}

export async function approveMerchantPayoutRequest(id: number): Promise<MerchantPayoutRequest> {
  const { data } = await request<{ payout_request: MerchantPayoutRequest }>(
    'POST',
    `/platform/merchant/driver-payout-requests/${id}/approve`,
    tenantBody(),
  );
  return data.payout_request;
}

export async function rejectMerchantPayoutRequest(id: number, reason: string): Promise<MerchantPayoutRequest> {
  const { data } = await request<{ payout_request: MerchantPayoutRequest }>(
    'POST',
    `/platform/merchant/driver-payout-requests/${id}/reject`,
    tenantBody({ reason }),
  );
  return data.payout_request;
}

export async function confirmMerchantPayoutPaid(id: number): Promise<MerchantPayoutRequest> {
  const { data } = await request<{ payout_request: MerchantPayoutRequest }>(
    'POST',
    `/platform/merchant/driver-payout-requests/${id}/confirm-paid`,
    tenantBody(),
  );
  return data.payout_request;
}

/* ----------------------------------------------------------------- */
/*  Soft-delete (archive) — settled requests only                     */
/* ----------------------------------------------------------------- */

/** Archive (soft-delete) a settled request. The backend rejects
 *  Pending/Processing rows with a 422 so an in-flight payout can't be
 *  hidden — the caller surfaces that as an error toast. */
export async function archiveMerchantPayoutRequest(id: number): Promise<void> {
  await request<unknown>('DELETE', `/platform/merchant/driver-payout-requests/${id}`, tenantBody());
}

export async function restoreMerchantPayoutRequest(id: number): Promise<void> {
  await request<unknown>('POST', `/platform/merchant/driver-payout-requests/${id}/restore`, tenantBody());
}

export async function forceDeleteMerchantPayoutRequest(id: number): Promise<void> {
  await request<unknown>('DELETE', `/platform/merchant/driver-payout-requests/${id}/force`, tenantBody());
}

export async function bulkArchiveMerchantPayoutRequests(ids: number[]): Promise<void> {
  await request<unknown>('POST', '/platform/merchant/driver-payout-requests/bulk-delete', tenantBody({ ids }));
}

export async function bulkRestoreMerchantPayoutRequests(ids: number[]): Promise<void> {
  await request<unknown>('POST', '/platform/merchant/driver-payout-requests/bulk-restore', tenantBody({ ids }));
}

export async function bulkForceDeleteMerchantPayoutRequests(ids: number[]): Promise<void> {
  await request<unknown>('POST', '/platform/merchant/driver-payout-requests/bulk-force-delete', tenantBody({ ids }));
}

/* ----------------------------------------------------------------- */
/*  Platform-admin (cross-tenant) — every merchant's payout requests  */
/* ----------------------------------------------------------------- */

/*
 * The super-admin payouts queue (/admin/payouts) works EVERY tenant's payout
 * requests, not one merchant's. These hit the platform/admin endpoints, which
 * are unscoped — so NO tenant_id is sent (unlike the merchant fetchers above).
 * Each row carries tenant_name so the admin can see which merchant it's from,
 * and the stats block is currency-agnostic counts (pending/processing/paid/
 * rejected) — no money aggregate, since currencies differ across tenants.
 */
export async function fetchPlatformPayoutRequests(params?: {
  status?: string;
  driver_id?: number;
  date_from?: string;
  date_to?: string;
  per_page?: number;
  page?: number;
  trash?: 'active' | 'only' | 'with';
}): Promise<MerchantPayoutListResponse> {
  const sp = new URLSearchParams();
  if (params?.status) sp.set('status', params.status);
  if (params?.driver_id) sp.set('driver_id', String(params.driver_id));
  if (params?.date_from) sp.set('date_from', params.date_from);
  if (params?.date_to) sp.set('date_to', params.date_to);
  if (params?.per_page) sp.set('per_page', String(params.per_page));
  if (params?.page) sp.set('page', String(params.page));
  if (params?.trash) sp.set('trash', params.trash);

  const qs = sp.toString();
  const { data, meta } = await request<MerchantPayoutRequest[]>(
    'GET',
    `/platform/admin/driver-payout-requests${qs ? '?' + qs : ''}`,
  );
  return {
    data: data ?? [],
    meta: (meta as MerchantPayoutListResponse['meta']) ?? {
      current_page: 1,
      last_page: 1,
      per_page: 25,
      total: (data ?? []).length,
      stats: { pending: 0, processing: 0, paid_count: 0, rejected: 0, paid_cents: 0, paid: 0 },
    },
  };
}

export async function approvePlatformPayoutRequest(id: number): Promise<MerchantPayoutRequest> {
  const { data } = await request<{ payout_request: MerchantPayoutRequest }>(
    'POST',
    `/platform/admin/driver-payout-requests/${id}/approve`,
  );
  return data.payout_request;
}

export async function rejectPlatformPayoutRequest(id: number, reason: string): Promise<MerchantPayoutRequest> {
  const { data } = await request<{ payout_request: MerchantPayoutRequest }>(
    'POST',
    `/platform/admin/driver-payout-requests/${id}/reject`,
    { reason },
  );
  return data.payout_request;
}

export async function confirmPlatformPayoutPaid(id: number): Promise<MerchantPayoutRequest> {
  const { data } = await request<{ payout_request: MerchantPayoutRequest }>(
    'POST',
    `/platform/admin/driver-payout-requests/${id}/confirm-paid`,
  );
  return data.payout_request;
}
