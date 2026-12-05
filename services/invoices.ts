import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

// ----- Types -----

export type InvoicePrintStatus = 'not_printed' | 'printed';
/** Derived by the API from the order, never stored: cancelled, paid, or still due. */
export type InvoicePaymentStatus = 'paid' | 'due' | 'cancelled';
export type InvoiceFormat = 'a4' | 'letter';
export type InvoiceSource = 'order' | 'manual';
export type InvoicePaymentMethod = 'cash' | 'card' | 'online' | 'other' | 'wallet';

export interface ApiInvoiceItem {
  name: string;
  quantity: number;
  price: number;
}

export interface ApiInvoiceOrderRef {
  id: number;
  order_number: string;
  status: string | null;
}

export interface ApiInvoice {
  id: number;
  invoice_number: string;
  order_reference: string | null;
  format: InvoiceFormat;
  source: InvoiceSource;

  // Snapshots — stable even when the underlying order is edited.
  merchant_name: string | null;
  merchant_tagline: string | null;
  merchant_address: string | null;
  merchant_phone: string | null;
  merchant_email: string | null;
  merchant_website: string | null;

  customer_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  customer_address: string | null;

  // Optional ship-to identity. When null, the renderer falls back to the
  // bill-to (customer_*) block so legacy invoices keep working.
  ship_to_name: string | null;
  ship_to_phone: string | null;
  ship_to_address: string | null;

  items: ApiInvoiceItem[];
  subtotal: number;
  shipping_fee: number;
  total: number;
  currency: string;
  payment_method: InvoicePaymentMethod;
  notes: string | null;

  payment_status: InvoicePaymentStatus;
  print_status: InvoicePrintStatus;
  print_count: number;
  first_printed_at: string | null;
  last_printed_at: string | null;
  printed_by_user_id: number | null;

  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
  order: ApiInvoiceOrderRef | null;
}

export interface CreateManualInvoicePayload {
  customer_name: string;
  customer_phone?: string;
  customer_email?: string;
  customer_address?: string;
  /** Ship-to override. Omit (or pass `undefined`) to render Ship to identical
   *  to Bill to. */
  ship_to_name?: string;
  ship_to_phone?: string;
  ship_to_address?: string;
  order_reference?: string;
  payment_method?: InvoicePaymentMethod;
  format?: InvoiceFormat;
  items: Array<{ name: string; quantity: number; price: number }>;
  shipping_fee?: number;
  notes?: string;
}

export interface InvoicesPagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface InvoicesCounts {
  total: number;
  printed: number;
  not_printed: number;
}

export interface InvoicesListResponse {
  invoices: ApiInvoice[];
  pagination: InvoicesPagination;
  counts: InvoicesCounts;
  /** Tenant-wide sum of invoice totals, excluding cancelled and failed
   *  orders. Absent on older API builds. */
  total_invoiced?: number;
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
    { label: `invoices ${method.toLowerCase()} ${path}` }
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data;
}

// ----- Exported API functions -----

export async function fetchInvoices(params?: {
  print_status?: string;
  payment_method?: string;
  source?: string;
  amount_min?: number | string;
  amount_max?: number | string;
  search?: string;
  sort_by?: string;
  sort_dir?: string;
  per_page?: number;
  page?: number;
  /** Soft-delete scope. `only` for the Trash view, `with` for combined. */
  trash?: 'active' | 'with' | 'only';
}): Promise<InvoicesListResponse> {
  const { tenantId } = getSessionInfo();
  const searchParams = new URLSearchParams();
  if (tenantId) searchParams.set('tenant_id', tenantId);
  if (params?.print_status && params.print_status !== 'all') searchParams.set('print_status', params.print_status);
  if (params?.payment_method && params.payment_method !== 'all') searchParams.set('payment_method', params.payment_method);
  if (params?.source && params.source !== 'all') searchParams.set('source', params.source);
  if (params?.amount_min !== undefined && params.amount_min !== '') searchParams.set('amount_min', String(params.amount_min));
  if (params?.amount_max !== undefined && params.amount_max !== '') searchParams.set('amount_max', String(params.amount_max));
  if (params?.search) searchParams.set('search', params.search);
  if (params?.sort_by) searchParams.set('sort_by', params.sort_by);
  if (params?.sort_dir) searchParams.set('sort_dir', params.sort_dir);
  if (params?.per_page) searchParams.set('per_page', String(params.per_page));
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.trash && params.trash !== 'active') searchParams.set('trash', params.trash);

  const qs = searchParams.toString();
  return authorizedRequest<InvoicesListResponse>(
    'GET',
    `/platform/merchant/invoices${qs ? '?' + qs : ''}`
  );
}

/** Rows asked for per request when loading a whole list. */
const FULL_LIST_PAGE_SIZE = 500;
/** A stop for a runaway list: 20 requests of 500. */
const FULL_LIST_MAX_PAGES = 20;

/**
 * Every invoice, newest first — not just the first page.
 *
 * The Invoices tab searches, filters and pages on screen, so it has to hold
 * the whole list; one page of 100 hid every older invoice from a busy store.
 * Read page by page until the server says there is no more.
 */
export async function fetchAllInvoices(trash: 'active' | 'only' = 'active'): Promise<InvoicesListResponse> {
  const request = { per_page: FULL_LIST_PAGE_SIZE, sort_by: 'created_at', sort_dir: 'desc', trash } as const;
  const first = await fetchInvoices(request);
  const byId = new Map(first.invoices.map((invoice) => [invoice.id, invoice]));
  const lastPage = Math.min(first.pagination.last_page, FULL_LIST_MAX_PAGES);
  for (let page = 2; page <= lastPage; page += 1) {
    const next = await fetchInvoices({ ...request, page });
    next.invoices.forEach((invoice) => { if (!byId.has(invoice.id)) byId.set(invoice.id, invoice); });
  }
  return { ...first, invoices: [...byId.values()] };
}

export async function fetchInvoice(invoiceId: number): Promise<{ invoice: ApiInvoice }> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<{ invoice: ApiInvoice }>(
    'GET',
    `/platform/merchant/invoices/${invoiceId}${qs}`
  );
}

export async function markInvoicePrinted(invoiceId: number): Promise<{ invoice: ApiInvoice }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ invoice: ApiInvoice }>(
    'POST',
    `/platform/merchant/invoices/${invoiceId}/mark-printed`,
    body
  );
}

export async function bulkResetInvoicesPrintStatus(invoiceIds: number[]): Promise<{ reset: number }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ids: invoiceIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ reset: number }>(
    'POST',
    '/platform/merchant/invoices/bulk-reset',
    body
  );
}

export async function bulkMarkInvoicesPrinted(invoiceIds: number[]): Promise<{ printed: number }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ids: invoiceIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ printed: number }>(
    'POST',
    '/platform/merchant/invoices/bulk-mark-printed',
    body
  );
}

export async function resetInvoicePrintStatus(invoiceId: number): Promise<{ invoice: ApiInvoice }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ invoice: ApiInvoice }>(
    'POST',
    `/platform/merchant/invoices/${invoiceId}/reset`,
    body
  );
}

export async function deleteInvoice(invoiceId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedRequest<unknown>(
    'DELETE',
    `/platform/merchant/invoices/${invoiceId}${qs}`
  );
}

export async function restoreInvoice(invoiceId: number): Promise<{ invoice: ApiInvoice }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ invoice: ApiInvoice }>(
    'POST',
    `/platform/merchant/invoices/${invoiceId}/restore`,
    body
  );
}

export async function forceDeleteInvoice(invoiceId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedRequest<unknown>(
    'DELETE',
    `/platform/merchant/invoices/${invoiceId}/force${qs}`
  );
}

export async function bulkDeleteInvoices(invoiceIds: number[]): Promise<{ deleted: number }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ids: invoiceIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ deleted: number }>(
    'POST',
    '/platform/merchant/invoices/bulk-delete',
    body
  );
}

export async function bulkRestoreInvoices(invoiceIds: number[]): Promise<{ restored: number }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ids: invoiceIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ restored: number }>(
    'POST',
    '/platform/merchant/invoices/bulk-restore',
    body
  );
}

export async function bulkForceDeleteInvoices(invoiceIds: number[]): Promise<{ deleted: number }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ids: invoiceIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ deleted: number }>(
    'POST',
    '/platform/merchant/invoices/bulk-force-delete',
    body
  );
}

export async function createInvoiceForOrder(
  orderId: number,
  payload?: {
    format?: InvoiceFormat;
    metadata?: Record<string, unknown>;
    /** Optional ship-to override sent on first creation. `createInvoiceForOrder`
     *  is idempotent per (tenant, order); the ship-to fields are only applied
     *  the first time a row is created for an order. */
    ship_to_name?: string;
    ship_to_phone?: string;
    ship_to_address?: string;
  }
): Promise<{ invoice: ApiInvoice }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...(payload ?? {}) };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ invoice: ApiInvoice }>(
    'POST',
    `/platform/merchant/invoices/for-order/${orderId}`,
    body
  );
}

export async function createManualInvoice(payload: CreateManualInvoicePayload): Promise<{ invoice: ApiInvoice }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ invoice: ApiInvoice }>(
    'POST',
    '/platform/merchant/invoices/manual',
    body
  );
}
