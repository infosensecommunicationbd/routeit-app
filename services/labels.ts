import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

// ----- Types -----

export type LabelPrintStatus = 'not_printed' | 'printed';
export type LabelFormat = '4x6' | 'a4' | 'a5' | 'letter';
export type LabelPriority = 'normal' | 'high' | 'urgent';
/** Re-exported from the canonical vocabulary rather than redeclared here. The
 *  local copy was a stale subset — it omitted `draft`, `picked_up` and
 *  `failed`, all of which the labels endpoint really returns, so any code
 *  narrowing on those read as an impossible comparison. */
export type { OrderStatus } from './orderStatus';
import type { OrderStatus } from './orderStatus';
export type OrderPaymentMethod = 'cash' | 'card' | 'online' | 'other' | 'wallet';
export type OrderDeliveryType = 'standard' | 'express' | 'scheduled' | 'food' | 'grocery' | 'parcel' | 'documents';

export interface ApiLabelOrderCustomer {
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
}

export interface ApiLabelOrderItem {
  name: string;
  quantity: number;
  price: number;
}

export interface ApiLabelOrder {
  id: number;
  order_number: string;
  status: OrderStatus;
  payment_method: OrderPaymentMethod;
  delivery_type: OrderDeliveryType;
  total: number;
  item_count: number;
  items: ApiLabelOrderItem[];
  notes: string | null;
  /** Optional handling tags the merchant set on the order (e.g. "Fragile",
   *  "Keep upright"). Surfaced on the shipping label so the driver sees the
   *  handling cues. Empty / undefined when the merchant didn't set any. */
  tags?: string[] | null;
  customer: ApiLabelOrderCustomer;
  driver_name: string | null;
  delivery_time: string | null;
  created_at: string | null;
  /** Optional package weight (free-form e.g. "2.4 kg"). Surfaced when the
   *  manual-label form captures it; absent for order-derived labels. */
  weight?: string | null;
}

export type LabelSource = 'order' | 'manual';

export interface ApiLabel {
  id: number;
  label_number: string;
  tracking_code: string;
  /** Canonical QR string built server-side (RTIT|1|label_number|tracking_code|order_number|crc16). */
  qr_payload: string;
  format: LabelFormat;
  source: LabelSource;
  order_reference: string | null;
  merchant_name: string | null;
  merchant_tagline: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  pickup_address: string | null;
  dropoff_address: string | null;
  print_status: LabelPrintStatus;
  print_count: number;
  first_printed_at: string | null;
  last_printed_at: string | null;
  printed_by_user_id: number | null;
  priority: LabelPriority;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
  order: ApiLabelOrder | null;
}

export interface CreateManualLabelPayload {
  customer_name: string;
  customer_phone?: string;
  customer_email?: string;
  pickup_address: string;
  dropoff_address: string;
  order_reference?: string;
  format?: LabelFormat;
  priority?: LabelPriority;
  /** Manual-label extras. The labels table doesn't have first-class columns
   *  for most of these — the backend stashes them in `metadata` and the
   *  renderer reads them back via the synthesised order block. */
  delivery_type?: OrderDeliveryType;
  payment_method?: OrderPaymentMethod;
  weight?: string;
  item_count?: number;
  total_amount?: number;
  cod_amount?: number;
  notes?: string;
  tags?: string[];
}

export interface LabelsPagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface LabelsCounts {
  total: number;
  printed: number;
  not_printed: number;
}

export interface LabelsListResponse {
  labels: ApiLabel[];
  pagination: LabelsPagination;
  counts: LabelsCounts;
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
    { label: `labels ${method.toLowerCase()} ${path}` }
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data;
}

// ----- Exported API functions -----

export async function fetchLabels(params?: {
  print_status?: string;
  status?: string;
  delivery_type?: string;
  payment_method?: string;
  priority?: string;
  search?: string;
  sort_by?: string;
  sort_dir?: string;
  per_page?: number;
  page?: number;
  /** Soft-delete scope. Mirrors orders/drivers/customers — `only` for the
   *  Trash view, `with` for combined, default returns active only. */
  trash?: 'active' | 'with' | 'only';
}): Promise<LabelsListResponse> {
  const { tenantId } = getSessionInfo();
  const searchParams = new URLSearchParams();
  if (tenantId) searchParams.set('tenant_id', tenantId);
  if (params?.print_status && params.print_status !== 'all') searchParams.set('print_status', params.print_status);
  if (params?.status && params.status !== 'all') searchParams.set('status', params.status);
  if (params?.delivery_type && params.delivery_type !== 'all') searchParams.set('delivery_type', params.delivery_type);
  if (params?.payment_method && params.payment_method !== 'all') searchParams.set('payment_method', params.payment_method);
  if (params?.priority && params.priority !== 'all') searchParams.set('priority', params.priority);
  if (params?.search) searchParams.set('search', params.search);
  if (params?.sort_by) searchParams.set('sort_by', params.sort_by);
  if (params?.sort_dir) searchParams.set('sort_dir', params.sort_dir);
  if (params?.per_page) searchParams.set('per_page', String(params.per_page));
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.trash && params.trash !== 'active') searchParams.set('trash', params.trash);

  const qs = searchParams.toString();
  return authorizedRequest<LabelsListResponse>(
    'GET',
    `/platform/merchant/labels${qs ? '?' + qs : ''}`
  );
}

/** Rows asked for per request when loading a whole list. */
const FULL_LIST_PAGE_SIZE = 500;
/** A stop for a runaway list: 20 requests of 500. */
const FULL_LIST_MAX_PAGES = 20;

/**
 * Every label, newest first — not just the first page.
 *
 * The Labels tab searches, filters and pages on screen, so it has to hold the
 * whole list. It used to ask for one page of 100, which silently hid every
 * older label from a store with more orders than that: search could not find
 * them and the filter counts were short. The list is read page by page until
 * the server says there is no more (it decides the real page size).
 */
export async function fetchAllLabels(trash: 'active' | 'only' = 'active'): Promise<LabelsListResponse> {
  const request = { per_page: FULL_LIST_PAGE_SIZE, sort_by: 'created_at', sort_dir: 'desc', trash } as const;
  const first = await fetchLabels(request);
  const byId = new Map(first.labels.map((label) => [label.id, label]));
  const lastPage = Math.min(first.pagination.last_page, FULL_LIST_MAX_PAGES);
  for (let page = 2; page <= lastPage; page += 1) {
    const next = await fetchLabels({ ...request, page });
    // Keyed by id: a label created between two requests shifts the pages.
    next.labels.forEach((label) => { if (!byId.has(label.id)) byId.set(label.id, label); });
  }
  return { ...first, labels: [...byId.values()] };
}

export async function fetchLabel(labelId: number): Promise<{ label: ApiLabel }> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<{ label: ApiLabel }>(
    'GET',
    `/platform/merchant/labels/${labelId}${qs}`
  );
}

export async function markLabelPrinted(labelId: number): Promise<{ label: ApiLabel }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ label: ApiLabel }>(
    'POST',
    `/platform/merchant/labels/${labelId}/mark-printed`,
    body
  );
}

export async function bulkResetLabelsPrintStatus(labelIds: number[]): Promise<{ reset: number }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ids: labelIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ reset: number }>(
    'POST',
    '/platform/merchant/labels/bulk-reset',
    body
  );
}

export async function bulkMarkLabelsPrinted(labelIds: number[]): Promise<{ printed: number }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ids: labelIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ printed: number }>(
    'POST',
    '/platform/merchant/labels/bulk-mark-printed',
    body
  );
}

export async function resetLabelPrintStatus(labelId: number): Promise<{ label: ApiLabel }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ label: ApiLabel }>(
    'POST',
    `/platform/merchant/labels/${labelId}/reset`,
    body
  );
}

export async function deleteLabel(labelId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedRequest<unknown>(
    'DELETE',
    `/platform/merchant/labels/${labelId}${qs}`
  );
}

export async function restoreLabel(labelId: number): Promise<{ label: ApiLabel }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ label: ApiLabel }>(
    'POST',
    `/platform/merchant/labels/${labelId}/restore`,
    body,
  );
}

export async function forceDeleteLabel(labelId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedRequest<unknown>(
    'DELETE',
    `/platform/merchant/labels/${labelId}/force${qs}`,
  );
}

export async function bulkDeleteLabels(labelIds: number[]): Promise<{ deleted: number }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ids: labelIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ deleted: number }>(
    'POST',
    '/platform/merchant/labels/bulk-delete',
    body,
  );
}

export async function bulkRestoreLabels(labelIds: number[]): Promise<{ restored: number }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ids: labelIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ restored: number }>(
    'POST',
    '/platform/merchant/labels/bulk-restore',
    body,
  );
}

export async function bulkForceDeleteLabels(labelIds: number[]): Promise<{ deleted: number }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ids: labelIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ deleted: number }>(
    'POST',
    '/platform/merchant/labels/bulk-force-delete',
    body,
  );
}

export async function createLabelForOrder(
  orderId: number,
  payload?: { format?: LabelFormat; priority?: LabelPriority; metadata?: Record<string, unknown> }
): Promise<{ label: ApiLabel }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...(payload ?? {}) };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ label: ApiLabel }>(
    'POST',
    `/platform/merchant/labels/for-order/${orderId}`,
    body
  );
}

export async function createManualLabel(payload: CreateManualLabelPayload): Promise<{ label: ApiLabel }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ label: ApiLabel }>(
    'POST',
    '/platform/merchant/labels/manual',
    body
  );
}
