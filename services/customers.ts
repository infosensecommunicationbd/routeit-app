import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import type { LoyaltyAccountSummary, LoyaltyTransaction } from './loyalty';
import { normalizeWalletTransaction, type WalletState } from './wallet';

// ----- Types -----

export type CustomerType = 'new' | 'regular' | 'vip';
export type CustomerStatus = 'active' | 'inactive' | 'blocked';
export type CustomerRegisteredBy = 'self' | 'merchant';

export interface ApiCustomerAddress {
  id: number;
  label: string;
  street: string;
  city: string | null;
  state: string | null;
  country: string;
  country_id: number | null;
  state_id: number | null;
  city_id: number | null;
  postal_code: string | null;
  phone: string | null;
  /** Contact email on the address — the customer edits this on their own
   *  "My addresses" page; the backend AddressService returns it to both
   *  modules. */
  email: string | null;
  latitude: number | null;
  longitude: number | null;
  is_default: boolean;
  /** Billing-address flag — same field the customer's own address page
   *  toggles; accepted by the merchant address endpoints too. */
  is_billing: boolean;
}

export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  push: boolean;
  whatsapp: boolean;
  telegram: boolean;
}

export interface ApiCustomerNote {
  id: number;
  body: string;
  author_id: number | null;
  author_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiCustomer {
  id: number;
  name: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  email_verified_at: string | null;
  phone_verified_at: string | null;
  is_verified: boolean;
  registered_by: CustomerRegisteredBy;
  /** One-time / walk-in customer minted from an order — login-less, unverified.
   *  Optional so older API responses without the field still parse. */
  guest?: boolean;
  avatar_url: string | null;
  type: CustomerType;
  status: CustomerStatus;
  address: string | null;
  delivery_instructions: string | null;
  /** Optional profile fields — all four are nullable / opt-in. The
   *  merchant should never force the customer to share them. */
  date_of_birth: string | null;
  internal_notes: string | null;
  tags: string[];
  marketing_opt_in: boolean;
  /** Per-customer delivery perk — when true, this customer's delivery fee is
   *  waived entirely. Defaults to false server-side. */
  free_delivery: boolean;
  /** Percent (0–100) off this customer's delivery fee. Ignored while
   *  free_delivery is true. Defaults to 0 server-side. */
  delivery_discount_percent: number;
  /** Per-customer order defaults prefilled into the Add-order wizard's first
   *  dropoff. `default_dropoff_workflow` matches the order stop's dropoff_type
   *  enum (customer | reception | safe_drop | call_before_arrival); defaults to
   *  'customer'. `default_proof_required` defaults to true. */
  default_dropoff_workflow: string;
  default_proof_required: boolean;
  notification_preferences: NotificationPreferences;
  total_orders: number;
  total_spent: number;
  /** Customer reputation rating (0–5, one decimal) — the average of the
   *  ratings drivers + the merchant have left for this customer. Defaults to
   *  5.0 for a customer with no ratings yet. Mirrors the driver rating axis. */
  rating: number;
  /** How many reputation ratings make up `rating`. */
  rating_count: number;
  last_order_date: string | null;
  addresses?: ApiCustomerAddress[];
  notes?: ApiCustomerNote[];
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomersPagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface CustomersListResponse {
  customers: ApiCustomer[];
  pagination: CustomersPagination;
}

/** Optional profile fields shared by create + update payloads. None
 *  are required; the backend stores NULL / [] / false when omitted. */
export interface OptionalCustomerProfileFields {
  /** YYYY-MM-DD (matches HTML date-input value format). Server rejects
   *  today / future dates. */
  date_of_birth?: string | null;
  /** Merchant-staff-only annotation. Not surfaced to drivers / labels. */
  internal_notes?: string | null;
  /** Free-form segment / segmentation tags. Server caps the array at 20
   *  entries and each tag at 40 chars, dedupes case-insensitively. */
  tags?: string[];
  /** Single coarse "wants promotional comms" flag. Defaults to false on
   *  the server, opt-in only. */
  marketing_opt_in?: boolean;
  /** Delivery perk: waive this customer's delivery fee entirely. Optional;
   *  defaults to false server-side. */
  free_delivery?: boolean;
  /** Delivery perk: percent (0–100) off this customer's delivery fee.
   *  Ignored while free_delivery is true. Optional; defaults to 0. */
  delivery_discount_percent?: number;
  /** Order default: dropoff handoff type prefilled into a new order's first
   *  dropoff. One of customer | reception | safe_drop | call_before_arrival. */
  default_dropoff_workflow?: string;
  /** Order default: whether proof of delivery is required, prefilled into a
   *  new order's first dropoff. */
  default_proof_required?: boolean;
}

export interface CreateCustomerPayload extends OptionalCustomerProfileFields {
  name?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  /** Merchant-set login password. Required so the new customer can sign
   *  in to the customer portal immediately. Sent as plaintext over HTTPS;
   *  hashed server-side by the User model's `hashed` cast. */
  password?: string;
  password_confirmation?: string;
  /** When true (and an email is present), the backend emails the new customer
   *  a link to set their own password and claim their portal account. */
  send_invite?: boolean;
  avatar_url?: string;
  type?: CustomerType;
  address?: string;
  delivery_instructions?: string;
}

export interface UpdateCustomerPayload extends OptionalCustomerProfileFields {
  name?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  /** Optional password reset by the merchant. Leave undefined / empty to
   *  keep the existing password unchanged. */
  password?: string;
  password_confirmation?: string;
  avatar_url?: string;
  type?: CustomerType;
  status?: CustomerStatus;
  /** Merchant Verified/Pending override. `true` stamps the customer's contact
   *  verification (email/phone) as confirmed; `false` clears it back to
   *  pending. Verification is otherwise derived from those timestamps. */
  verified?: boolean;
  address?: string;
  delivery_instructions?: string;
}

// ----- Internal helpers -----

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

function getSessionInfo(): { token: string; tenantId?: string; tenantDomain?: string } {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return { token: session.token, tenantId: session.tenant?.id, tenantDomain: session.tenant?.domain };
}

async function authorizedRequest<T>(
  method: string,
  path: string,
  body?: Record<string, unknown>
): Promise<T> {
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

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    init,
    { label: `customers ${method.toLowerCase()} ${path}` }
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data;
}

// ----- Exported API functions -----

export async function fetchCustomers(params?: {
  type?: string;
  status?: string;
  /** Verification filter — 'verified' or 'pending'. Omitted / 'all' returns
   *  every customer regardless of verification. Server-side (scopes across all
   *  pages, not just the loaded one). */
  verified?: 'verified' | 'pending';
  search?: string;
  sort_by?: string;
  sort_dir?: string;
  per_page?: number;
  page?: number;
  trash?: 'active' | 'with' | 'only';
  /** Order-creation surfaces set this so blocked customers are never returned
   *  for a NEW-order selection. The Customers management list omits it. */
  exclude_blocked?: boolean;
}): Promise<CustomersListResponse> {
  const { tenantId } = getSessionInfo();
  const searchParams = new URLSearchParams();
  if (tenantId) searchParams.set('tenant_id', tenantId);
  if (params?.type && params.type !== 'all') searchParams.set('type', params.type);
  if (params?.status && params.status !== 'all') searchParams.set('status', params.status);
  if (params?.verified) searchParams.set('verified', params.verified);
  if (params?.search) searchParams.set('search', params.search);
  if (params?.sort_by) searchParams.set('sort_by', params.sort_by);
  if (params?.sort_dir) searchParams.set('sort_dir', params.sort_dir);
  if (params?.per_page) searchParams.set('per_page', String(params.per_page));
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.trash && params.trash !== 'active') searchParams.set('trash', params.trash);
  if (params?.exclude_blocked) searchParams.set('exclude_blocked', '1');

  const qs = searchParams.toString();
  return authorizedRequest<CustomersListResponse>(
    'GET',
    `/platform/merchant/customers${qs ? '?' + qs : ''}`
  );
}

export async function fetchCustomer(customerId: number): Promise<{ customer: ApiCustomer }> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<{ customer: ApiCustomer }>(
    'GET',
    `/platform/merchant/customers/${customerId}${qs}`
  );
}

export async function createCustomer(payload: CreateCustomerPayload): Promise<{ customer: ApiCustomer }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ customer: ApiCustomer }>(
    'POST',
    '/platform/merchant/customers',
    body
  );
}

export async function updateCustomer(customerId: number, payload: UpdateCustomerPayload): Promise<{ customer: ApiCustomer }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ customer: ApiCustomer }>(
    'PATCH',
    `/platform/merchant/customers/${customerId}`,
    body
  );
}

export async function deleteCustomer(customerId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedRequest<unknown>(
    'DELETE',
    `/platform/merchant/customers/${customerId}${qs}`
  );
}

export async function bulkDeleteCustomers(customerIds: number[]): Promise<{ deleted: number }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ids: customerIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ deleted: number }>(
    'POST',
    '/platform/merchant/customers/bulk-delete',
    body
  );
}

/* ===== Trash / restore ===== */

export async function restoreCustomer(customerId: number): Promise<{ customer: ApiCustomer }> {
  const { tenantId } = getSessionInfo();
  return authorizedRequest<{ customer: ApiCustomer }>(
    'POST',
    `/platform/merchant/customers/${customerId}/restore`,
    tenantId ? { tenant_id: tenantId } : undefined
  );
}

export async function forceDeleteCustomer(customerId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedRequest<unknown>(
    'DELETE',
    `/platform/merchant/customers/${customerId}/force${qs}`
  );
}

/* ===== Avatar ===== */

export function resolveAvatarUrl(path: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  // API_BASE_URL is e.g. http://routeit-api.test/api — strip the /api suffix.
  const host = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${host}${path.startsWith('/') ? '' : '/'}${path}`;
}

export async function uploadCustomerAvatar(customerId: number, file: File): Promise<{ customer: ApiCustomer }> {
  const { token, tenantId, tenantDomain } = getSessionInfo();
  const formData = new FormData();
  formData.append('avatar', file);
  if (tenantId) formData.append('tenant_id', tenantId);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/merchant/customers/${customerId}/avatar`,
    { method: 'POST', headers, body: formData },
    { label: `customers post avatar` }
  );
  const payload = await parseApiEnvelope<{ customer: ApiCustomer }>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Avatar upload failed');
  }
  return payload.data;
}

/**
 * Merchant-triggered password reset: sends a reset link to the customer's
 * email so they pick their own new password. Same flow as the public
 * /forgot-password endpoint, just initiated by the merchant.
 */
export async function sendCustomerPasswordReset(customerId: number): Promise<{ email: string }> {
  const { tenantId } = getSessionInfo();
  return authorizedRequest<{ email: string }>(
    'POST',
    `/platform/merchant/customers/${customerId}/send-password-reset`,
    tenantId ? { tenant_id: tenantId } : undefined,
  );
}

export async function deleteCustomerAvatar(customerId: number): Promise<{ customer: ApiCustomer }> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<{ customer: ApiCustomer }>(
    'DELETE',
    `/platform/merchant/customers/${customerId}/avatar${qs}`
  );
}

/* ===== Notification preferences ===== */

export async function updateNotificationPreferences(
  customerId: number,
  prefs: Partial<NotificationPreferences>
): Promise<{ customer: ApiCustomer }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...prefs };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ customer: ApiCustomer }>(
    'PUT',
    `/platform/merchant/customers/${customerId}/notification-preferences`,
    body
  );
}

/* ===== Notes ===== */

export async function fetchCustomerNotes(customerId: number): Promise<{ notes: ApiCustomerNote[] }> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<{ notes: ApiCustomerNote[] }>(
    'GET',
    `/platform/merchant/customers/${customerId}/notes${qs}`
  );
}

export async function createCustomerNote(customerId: number, body: string): Promise<{ note: ApiCustomerNote }> {
  const { tenantId } = getSessionInfo();
  const payload: Record<string, unknown> = { body };
  if (tenantId) payload.tenant_id = tenantId;
  return authorizedRequest<{ note: ApiCustomerNote }>(
    'POST',
    `/platform/merchant/customers/${customerId}/notes`,
    payload
  );
}

export async function deleteCustomerNote(customerId: number, noteId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedRequest<unknown>(
    'DELETE',
    `/platform/merchant/customers/${customerId}/notes/${noteId}${qs}`
  );
}

/* ===== Addresses ===== */

export async function fetchCustomerAddresses(
  customerId: number,
  opts?: { trash?: 'only' }
): Promise<{ addresses: ApiCustomerAddress[] }> {
  const { tenantId } = getSessionInfo();
  const params = new URLSearchParams();
  if (tenantId) params.set('tenant_id', tenantId);
  // `trash=only` lists the soft-deleted set — the same trash the customer's
  // own Addresses page shows, so both modules see identical rows.
  if (opts?.trash === 'only') params.set('trash', 'only');
  const qs = params.toString() ? `?${params.toString()}` : '';
  return authorizedRequest<{ addresses: ApiCustomerAddress[] }>(
    'GET',
    `/platform/merchant/customers/${customerId}/addresses${qs}`
  );
}

/** Restore a trashed address back to the customer's active list — mirror of
 *  the customer-side restore so a merchant delete is never a dead end. */
export async function restoreCustomerAddress(customerId: number, addressId: number): Promise<{ address: ApiCustomerAddress }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ address: ApiCustomerAddress }>(
    'POST',
    `/platform/merchant/customers/${customerId}/addresses/${addressId}/restore`,
    body
  );
}

export async function createCustomerAddress(
  customerId: number,
  payload: { label: string; street: string; city?: string; state?: string; postal_code?: string; country?: string; phone?: string; email?: string; country_id?: number | null; state_id?: number | null; city_id?: number | null; latitude?: number | null; longitude?: number | null; is_default?: boolean; is_billing?: boolean }
): Promise<{ address: ApiCustomerAddress }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ address: ApiCustomerAddress }>(
    'POST',
    `/platform/merchant/customers/${customerId}/addresses`,
    body
  );
}

export async function updateCustomerAddress(
  customerId: number,
  addressId: number,
  payload: { label?: string; street?: string; city?: string; state?: string; postal_code?: string; country?: string; phone?: string; email?: string; country_id?: number | null; state_id?: number | null; city_id?: number | null; latitude?: number | null; longitude?: number | null; is_default?: boolean; is_billing?: boolean }
): Promise<{ address: ApiCustomerAddress }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ address: ApiCustomerAddress }>(
    'PATCH',
    `/platform/merchant/customers/${customerId}/addresses/${addressId}`,
    body
  );
}

export async function deleteCustomerAddress(customerId: number, addressId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedRequest<unknown>(
    'DELETE',
    `/platform/merchant/customers/${customerId}/addresses/${addressId}${qs}`
  );
}

export async function setDefaultCustomerAddress(customerId: number, addressId: number): Promise<{ address: ApiCustomerAddress }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ address: ApiCustomerAddress }>(
    'POST',
    `/platform/merchant/customers/${customerId}/addresses/${addressId}/set-default`,
    body
  );
}

/* ===== Orders for a customer ===== */

export interface ApiCustomerOrderEntry {
  id: number;
  order_number: string;
  status: 'pending' | 'assigned' | 'picked_up' | 'in_transit' | 'delivered' | 'cancelled' | 'failed';
  total: number;
  items_count: number;
  delivery_type: string;
  payment_method: string;
  driver_name: string | null;
  delivery_time: string | null;
  created_at: string;
}

export async function fetchCustomerOrders(customerId: number, limit = 20): Promise<{ orders: ApiCustomerOrderEntry[] }> {
  const { tenantId } = getSessionInfo();
  const params = new URLSearchParams();
  if (tenantId) params.set('tenant_id', tenantId);
  params.set('limit', String(limit));
  return authorizedRequest<{ orders: ApiCustomerOrderEntry[] }>(
    'GET',
    `/platform/merchant/customers/${customerId}/orders?${params.toString()}`
  );
}

/* ===== Activity timeline ===== */

export type ActivityEventType = 'order' | 'email' | 'sms' | 'note' | 'status_change';

export interface ApiCustomerActivityEvent {
  id: string;
  type: ActivityEventType;
  title: string;
  description: string;
  date: string;
}

export async function fetchCustomerActivity(customerId: number, limit = 40): Promise<{ events: ApiCustomerActivityEvent[] }> {
  const { tenantId } = getSessionInfo();
  const params = new URLSearchParams();
  if (tenantId) params.set('tenant_id', tenantId);
  params.set('limit', String(limit));
  return authorizedRequest<{ events: ApiCustomerActivityEvent[] }>(
    'GET',
    `/platform/merchant/customers/${customerId}/activity?${params.toString()}`
  );
}

/* ===== Feedback ===== */

/** A review the customer LEFT for a driver after delivery (delivery_reviews).
 *  Distinct from ApiCustomerRating, which is a rating the customer RECEIVED. */
export interface ApiCustomerFeedback {
  id: number;
  rating: number;
  comment: string | null;
  order_id: number | null;
  order_number: string | null;
  /** The driver this review was about (order.driver_name, else the driver's
   *  user name). Null for legacy rows with no resolvable driver. */
  driver_name: string | null;
  tags: string[];
  created_at: string;
}

export async function fetchCustomerFeedback(customerId: number): Promise<{ feedback: ApiCustomerFeedback[] }> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<{ feedback: ApiCustomerFeedback[] }>(
    'GET',
    `/platform/merchant/customers/${customerId}/feedback${qs}`
  );
}

export async function createCustomerFeedback(
  customerId: number,
  payload: { rating: number; comment?: string; order_id?: number }
): Promise<{ feedback: ApiCustomerFeedback }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ feedback: ApiCustomerFeedback }>(
    'POST',
    `/platform/merchant/customers/${customerId}/feedback`,
    body
  );
}

/** Merchant rates the driver ON BEHALF of the customer for one of their
 *  delivered orders (upsert — creates or edits). Returns the refreshed feedback
 *  list so the Feedback tab updates in place. */
export async function submitDriverReviewForCustomer(
  customerId: number,
  orderId: number,
  payload: { rating: number; comment?: string }
): Promise<{ feedback: ApiCustomerFeedback[] }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ feedback: ApiCustomerFeedback[] }>(
    'POST',
    `/platform/merchant/customers/${customerId}/orders/${orderId}/driver-review`,
    body
  );
}

/* ===== Reputation ratings ===== */

/** A single reputation rating left FOR the customer, by a driver or the
 *  merchant. Mirrors the driver-reviews shape so the Ratings tab renders the
 *  same way the customer-facing driver profile does. */
export interface ApiCustomerRating {
  id: number;
  /** Whole-number 1-5 score. */
  rating: number;
  comment: string | null;
  tags: string[];
  /** Who left the rating — a driver who delivered to them, or the store. */
  rater_type: 'driver' | 'merchant';
  rater_name: string;
  order_id: number | null;
  order_number: string | null;
  created_at: string;
}

export interface ApiCustomerRatingsSummary {
  total: number;
  average: number;
  /** Count of ratings at each whole-star bucket. */
  distribution: Record<'5' | '4' | '3' | '2' | '1', number>;
}

export interface ApiCustomerRatingsResponse {
  ratings: ApiCustomerRating[];
  pagination: CustomersPagination;
  summary: ApiCustomerRatingsSummary;
}

/** Reputation ratings drivers + the merchant have left for a customer. */
export async function fetchCustomerRatings(customerId: number): Promise<ApiCustomerRatingsResponse> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<ApiCustomerRatingsResponse>(
    'GET',
    `/platform/merchant/customers/${customerId}/ratings${qs}`
  );
}

/**
 * Merchant edits ANY reputation rating on a customer (driver- or
 * merchant-submitted) by rating id. Tenant-scoped server-side; recomputes the
 * customer's aggregate and returns the refreshed ratings payload so the tab can
 * replace its list in place. Merchant-only — drivers have no edit path.
 */
export async function updateCustomerRating(
  ratingId: number,
  payload: { rating: number; comment?: string; tags?: string[] }
): Promise<ApiCustomerRatingsResponse> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { rating: payload.rating };
  if (payload.comment) body.comment = payload.comment;
  if (payload.tags && payload.tags.length > 0) body.tags = payload.tags;
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<ApiCustomerRatingsResponse>(
    'PATCH',
    `/platform/merchant/customers/ratings/${ratingId}`,
    body
  );
}

/* ===== Stats ===== */

export interface ApiCustomerStats {
  total: number;
  active: number;
  inactive: number;
  blocked: number;
  new: number;
  regular: number;
  vip: number;
  new_this_month: number;
  total_revenue: number;
  avg_rating: number;
}

export async function fetchCustomerStats(): Promise<{ stats: ApiCustomerStats }> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<{ stats: ApiCustomerStats }>(
    'GET',
    `/platform/merchant/customers/stats${qs}`
  );
}

/* ===== Import ===== */

export interface ImportCustomerRow {
  name: string;
  email?: string;
  phone?: string;
  type?: CustomerType;
  address?: string;
}

export interface ImportCustomersResult {
  created: number;
  skipped: number;
  errors: Array<{ row: number; message: string }>;
}

export async function importCustomers(rows: ImportCustomerRow[]): Promise<ImportCustomersResult> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { rows };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<ImportCustomersResult>(
    'POST',
    '/platform/merchant/customers/import',
    body
  );
}

/* ===== Customer self-service ===== */

/**
 * Read the signed-in customer's notification preferences. Resolves the
 * customer record by `(tenant_id, user_id)` server-side so the caller never
 * needs to know its own customer id.
 */
export async function fetchOwnNotificationPreferences(): Promise<{ notification_preferences: NotificationPreferences }> {
  return authorizedRequest<{ notification_preferences: NotificationPreferences }>(
    'GET',
    '/customer/notification-preferences',
  );
}

/**
 * Update the signed-in customer's notification preferences. Accepts a
 * partial object — server merges with current values.
 */
export async function updateOwnNotificationPreferences(
  prefs: Partial<NotificationPreferences>,
): Promise<{ notification_preferences: NotificationPreferences }> {
  return authorizedRequest<{ notification_preferences: NotificationPreferences }>(
    'PUT',
    '/customer/notification-preferences',
    prefs as Record<string, unknown>,
  );
}

/**
 * Read the signed-in customer's full customer record. Goes through the
 * default `/auth/me` endpoint, which returns `{user, role, tenant,
 * customer?, driver?}` — we just extract the customer block.
 *
 * Returns `null` in the customer field when the user isn't a customer
 * on this tenant (e.g. a driver-only account).
 *
 * Also surfaces the tenant's `map_provider` and `points_enabled` (from the
 * `/auth/me` tenant block) so the customer layout can hydrate the shared
 * map-provider store and hide the Points nav/page when the merchant hasn't
 * turned the loyalty program on — both without an extra round-trip.
 */
export async function fetchOwnCustomerRecord(): Promise<{ customer: ApiCustomer | null; mapProvider: string | null; pointsEnabled: boolean }> {
  const { token, tenantDomain } = getSessionInfo();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/auth/me`,
    { method: 'GET', headers },
    { label: 'auth get me' },
  );
  const payload = await parseApiEnvelope<{
    customer: ApiCustomer | null;
    tenant?: { map_provider?: string | null; points_enabled?: boolean | null } | null;
  }>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Failed to load profile');
  }
  return {
    customer: payload.data.customer,
    mapProvider: payload.data.tenant?.map_provider ?? null,
    pointsEnabled: !!payload.data.tenant?.points_enabled,
  };
}

/**
 * Self-service profile update — routes through the default `/auth/profile`
 * endpoint, which now accepts `delivery_instructions` alongside
 * name/email/phone and persists it on the linked customer record.
 *
 * Returns the refreshed customer block from the response.
 */
export async function updateOwnCustomerProfile(payload: {
  delivery_instructions?: string | null;
}): Promise<{ customer: ApiCustomer | null }> {
  const { token, tenantDomain } = getSessionInfo();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/auth/profile`,
    { method: 'PUT', headers, body: JSON.stringify(payload) },
    { label: 'auth put profile' },
  );
  const body = await parseApiEnvelope<{ customer: ApiCustomer | null }>(response);
  if (!response.ok || !body.success || !body.data) {
    throw new Error(body.message || 'Failed to save profile');
  }
  return { customer: body.data.customer };
}

/**
 * Upload the signed-in customer's profile photo. Multipart form data —
 * the file field name must be `avatar`.
 */
export async function uploadOwnCustomerAvatar(file: File): Promise<{ customer: ApiCustomer }> {
  const { token, tenantDomain } = getSessionInfo();
  const formData = new FormData();
  formData.append('avatar', file);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/customer/avatar`,
    { method: 'POST', headers, body: formData },
    { label: 'customer post avatar' },
  );
  const payload = await parseApiEnvelope<{ customer: ApiCustomer }>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Avatar upload failed');
  }
  return payload.data;
}

/** Remove the signed-in customer's profile photo. */
export async function deleteOwnCustomerAvatar(): Promise<{ customer: ApiCustomer }> {
  return authorizedRequest<{ customer: ApiCustomer }>('DELETE', '/customer/avatar');
}

/* ---------------------------------------------------------------------------
 * Customer-avatar local cache
 * ---------------------------------------------------------------------------
 *
 * The customer's avatar lives on the `customers` table (`avatar_url`), not on
 * the `users` table — so `getAuthSession().user` never carries it. To keep
 * the header, the order-details "Your details" card, and the map dropoff pin
 * in sync after an upload (or delete), we cache the resolved absolute URL in
 * `localStorage` and broadcast a custom event whenever it changes. Anyone who
 * needs to render the avatar reads it through this helper and re-renders on
 * the event — no per-component `/auth/me` round-trip needed.
 */

export const CUSTOMER_AVATAR_UPDATED_EVENT = 'routeit-customer-avatar-updated';

const customerAvatarStorageKey = (userId: number | string | null | undefined): string =>
  `routeit_customer_avatar_${userId ?? 'guest'}`;

/** Resolve the storage key for the currently signed-in customer. Returns
 *  `null` (and skips the read/write) when no session is present so we
 *  don't leak a "guest" key into anonymous browsers. */
function currentCustomerAvatarKey(): string | null {
  if (typeof window === 'undefined') return null;
  const id = getAuthSession()?.user?.id;
  if (id == null) return null;
  return customerAvatarStorageKey(id);
}

/** Read the cached avatar URL for the signed-in customer. Returns the
 *  absolute URL `setStoredCustomerAvatarUrl` wrote (or `null` if nothing
 *  has been cached yet for this account). */
export function getStoredCustomerAvatarUrl(): string | null {
  const key = currentCustomerAvatarKey();
  if (!key) return null;
  return window.localStorage.getItem(key);
}

/** Persist the customer's avatar URL (or clear it) and fire the change
 *  event so every consumer re-reads. Pass the *resolved* absolute URL
 *  (use `resolveAvatarUrl` before calling). Pass `null` to clear after
 *  a delete-avatar call.
 *
 *  Skipped silently when no session is present (e.g. called from a
 *  background tab whose session expired). */
export function setStoredCustomerAvatarUrl(url: string | null): void {
  const key = currentCustomerAvatarKey();
  if (!key) return;
  if (url && url.length > 0) {
    window.localStorage.setItem(key, url);
  } else {
    window.localStorage.removeItem(key);
  }
  window.dispatchEvent(new Event(CUSTOMER_AVATAR_UPDATED_EVENT));
}

// ----- Merchant read-only view: customer loyalty + wallet -----
//
// Both endpoints reuse the same backend service methods that power the
// customer's own Rewards and Wallet pages, so the merchant customer-detail
// tabs show identical figures. Types are imported from services/loyalty.ts
// and services/wallet.ts — same shapes, single source of truth.

export interface ApiCustomerLoyalty {
  /** Whether the tenant's rewards program is switched on. */
  enabled: boolean;
  /** Points balance + lifetime earned/redeemed — same shape as the
   *  customer-side /customer/loyalty `account` block. */
  account: LoyaltyAccountSummary;
  /** Recent points ledger — same rows as /customer/loyalty/transactions. */
  transactions: LoyaltyTransaction[];
}

/** Loyalty points summary + ledger for a customer, as the customer sees it. */
export async function fetchCustomerLoyalty(customerId: number): Promise<ApiCustomerLoyalty> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<ApiCustomerLoyalty>(
    'GET',
    `/platform/merchant/customers/${customerId}/loyalty${qs}`
  );
}

/** Wallet balance + recent transactions for a customer, as the customer sees
 *  it (same formatWallet payload as /customer/wallet — no card data). */
export async function fetchCustomerWallet(customerId: number): Promise<WalletState> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  const data = await authorizedRequest<{ wallet: WalletState }>(
    'GET',
    `/platform/merchant/customers/${customerId}/wallet${qs}`
  );
  return {
    ...data.wallet,
    transactions: (data.wallet.transactions ?? []).map(normalizeWalletTransaction),
  };
}
