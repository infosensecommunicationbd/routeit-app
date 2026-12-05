import { getAuthSession, MerchantSummary } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import type { ApiDriver, UpdateDriverPayload } from './drivers';
import type { ApiCustomer, UpdateCustomerPayload } from './customers';

// ----- Types -----
//
// Wraps the platform-admin merchant detail endpoint:
//   GET /api/platform/admin/merchants/{merchantId}/detail
//
// The existing `fetchAdminMerchants` / `updateMerchantStatus` calls
// continue to live in services/auth.ts; this module hosts the richer
// detail call so AdminMerchantsView can drop its hash-derived stubs.

export type MerchantPlanTier = 'starter' | 'growth' | 'pro' | 'enterprise' | string;
export type MerchantPlanStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | string;

export interface MerchantPlanInfo {
  /** Null when the merchant is not on a plan — which is not the same as being
   *  on a free one. This endpoint used to return a hardcoded `free` / `active`
   *  for every merchant, left over from before the Billing domain existed. */
  tier: MerchantPlanTier | null;
  name?: string | null;
  status: MerchantPlanStatus | null;
  /** ISO 8601 timestamp — null when the merchant is on a non-recurring
   *  plan (e.g. internal / enterprise contracts). */
  current_period_end?: string | null;
}

export interface MerchantUsageInfo {
  /** Order count over the trailing 30 days. */
  orders_30d: number;
  active_drivers: number;
  /** Integer cents to avoid float drift — divide by 100 for display. */
  monthly_revenue_cents: number;
}

/** Merchant block on the admin detail endpoint — MerchantSummary plus the
 *  editable business-profile fields the admin Edit form reads/writes. */
export interface AdminMerchantProfile extends MerchantSummary {
  code?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  address?: string | null;
  website?: string | null;
  currency?: string | null;
  timezone?: string | null;
  language?: string | null;
  /** Whether this merchant may run a customer loyalty / points program. */
  points_enabled?: boolean;
  /** The merchant's operating country (nnjeim/world id) and its display name.
   *  The console's customer and driver tabs preset their country / dial code
   *  from this — the admin's own session is cross-tenant and cannot say which
   *  country the merchant being viewed operates in. */
  country_id?: number | null;
  country_name?: string | null;
  owner?: { id: number; name: string; email?: string | null; phone?: string | null } | null;
}

/** PATCH payload for the merchant profile (partial — only sent keys change). */
export interface MerchantProfilePatch {
  name?: string;
  domain?: string;
  contact_email?: string | null;
  contact_phone?: string | null;
  address?: string | null;
  website?: string | null;
  timezone?: string;
  currency?: string;
  language?: string | null;
  is_active?: boolean;
  points_enabled?: boolean;
}

export interface MerchantDetail {
  merchant: AdminMerchantProfile;
  plan: MerchantPlanInfo;
  usage: MerchantUsageInfo;
  /** Absolute or relative URL the frontend can pass to
   *  `fetchMerchantAuditLog` — currently informational only since the
   *  fetcher composes its own URL from the merchant id. */
  activity_log_url: string;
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

// ----- Exported API functions -----

export async function fetchMerchantDetail(merchantId: string): Promise<MerchantDetail> {
  const token = getToken();
  const safeId = encodeURIComponent(merchantId);
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/admin/merchants/${safeId}/detail`,
    { method: 'GET', headers: authHeaders(token) },
    { label: `admin-merchants detail ${safeId}` }
  );
  const payload = await parseApiEnvelope<MerchantDetail>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Failed to load merchant detail');
  }
  return payload.data;
}

// ----- Admin edit: merchant profile + per-merchant drivers/customers -----

/** Generic admin GET/PATCH with the platform-admin bearer token. */
async function adminRequest<T>(
  method: 'GET' | 'PATCH',
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  const token = getToken();
  const headers = authHeaders(token);
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined },
    { label: `admin-merchants ${method.toLowerCase()} ${path}` },
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data;
}

/** Update a merchant's business profile. */
export async function updateMerchant(merchantId: string, patch: MerchantProfilePatch): Promise<AdminMerchantProfile> {
  const data = await adminRequest<{ merchant: AdminMerchantProfile }>(
    'PATCH',
    `/platform/admin/merchants/${encodeURIComponent(merchantId)}`,
    patch as Record<string, unknown>,
  );
  return data.merchant;
}

/** List a merchant's drivers (admin, cross-tenant). */
export async function fetchMerchantDrivers(merchantId: string): Promise<ApiDriver[]> {
  const data = await adminRequest<{ drivers: ApiDriver[] }>(
    'GET',
    `/platform/admin/merchants/${encodeURIComponent(merchantId)}/drivers?per_page=100`,
  );
  return Array.isArray(data.drivers) ? data.drivers : [];
}

/** Update one of a merchant's drivers (admin, cross-tenant). */
export async function updateMerchantDriver(
  merchantId: string,
  driverId: number,
  patch: UpdateDriverPayload,
): Promise<ApiDriver> {
  const data = await adminRequest<{ driver: ApiDriver }>(
    'PATCH',
    `/platform/admin/merchants/${encodeURIComponent(merchantId)}/drivers/${driverId}`,
    patch as Record<string, unknown>,
  );
  return data.driver;
}

/** List a merchant's customers (admin, cross-tenant). */
export async function fetchMerchantCustomers(merchantId: string): Promise<ApiCustomer[]> {
  const data = await adminRequest<{ customers: ApiCustomer[] }>(
    'GET',
    `/platform/admin/merchants/${encodeURIComponent(merchantId)}/customers?per_page=100`,
  );
  return Array.isArray(data.customers) ? data.customers : [];
}

/** Update one of a merchant's customers (admin, cross-tenant). */
export async function updateMerchantCustomer(
  merchantId: string,
  customerId: number,
  patch: UpdateCustomerPayload,
): Promise<ApiCustomer> {
  const data = await adminRequest<{ customer: ApiCustomer }>(
    'PATCH',
    `/platform/admin/merchants/${encodeURIComponent(merchantId)}/customers/${customerId}`,
    patch as Record<string, unknown>,
  );
  return data.customer;
}
