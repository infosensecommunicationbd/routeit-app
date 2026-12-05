import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

// ----- Types -----

export type SupportTicketStatus = 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed';
export type SupportTicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type SupportTicketCategory = 'technical' | 'billing' | 'delivery' | 'order' | 'inventory' | 'account' | 'integration' | 'other';
export type SupportTicketSource = 'merchant' | 'customer' | 'driver' | 'admin' | 'staff' | 'system' | 'other';
export type SupportTicketRequesterRole = 'merchant' | 'customer' | 'driver' | 'staff';
export type SupportTicketMessageRole = 'merchant' | 'customer' | 'driver' | 'support' | 'system';
export type SupportTicketSlaStatus = 'responded' | 'on_track' | 'approaching' | 'breached';

export interface ApiSupportTicketMessage {
  id: number;
  author: string;
  role: SupportTicketMessageRole;
  content: string;
  /** Files attached to this message, as relative `/storage/...` URLs (resolve
   *  with `resolveSupportAttachmentUrl`). Empty on messages without any, and
   *  absent on payloads from an older backend. */
  attachments?: string[];
  internal: boolean;
  created_at: string;
}

/** Turn a message attachment path into a URL the browser can load. Mirrors the
 *  logo / product-image resolvers: absolute URLs pass through, relative
 *  `/storage/...` paths get the API host prefixed. */
export function resolveSupportAttachmentUrl(path: string): string {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  const host = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${host}${path.startsWith('/') ? '' : '/'}${path}`;
}

/** Attachment envelope enforced by both reply endpoints. Kept here so the
 *  composers can reject a file before spending an upload round-trip. */
export const SUPPORT_ATTACHMENT_MAX_FILES = 5;
export const SUPPORT_ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;
export const SUPPORT_ATTACHMENT_ACCEPT = '.jpg,.jpeg,.png,.webp,.gif,.pdf';

export interface ApiSupportTicket {
  id: number;
  ticket_number: string;
  subject: string;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  category: SupportTicketCategory;
  source: SupportTicketSource;
  /** Who the ticket is ABOUT, when that isn't the requester — set when a
   *  merchant raises a ticket on behalf of / regarding a customer or driver.
   *  Null on admin and general tickets, and on tickets a customer or driver
   *  raised themselves (where `requester` already names them). */
  about_type?: 'customer' | 'driver' | null;
  about_id?: number | null;
  about_name?: string | null;
  requester: string;
  requester_role: SupportTicketRequesterRole;
  assigned_to: string | null;
  order_ref: string | null;
  tags: string[];
  last_message_at: string | null;
  first_response_at?: string | null;
  first_response_deadline?: string | null;
  sla_status?: SupportTicketSlaStatus | null;
  created_at: string;
  updated_at: string;
  messages: ApiSupportTicketMessage[];
}

export interface SupportTicketsPagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface SupportTicketsListResponse {
  tickets: ApiSupportTicket[];
  pagination: SupportTicketsPagination;
}

export interface MerchantCreateTicketPayload {
  subject: string;
  message: string;
  category?: SupportTicketCategory;
  priority?: SupportTicketPriority;
  source?: SupportTicketSource;
  assigned_to?: string | null;
  order_ref?: string | null;
  tags?: string[];
  /** Attachments on the opening message. Same envelope as a reply — the
   *  customer/driver create form already had this; the merchant one did not. */
  files?: File[];
  /** The party a merchant-raised ticket concerns. Sent only for the customer
   *  and driver picks; the API drops an id sent with admin/general. */
  about_type?: 'customer' | 'driver' | null;
  about_id?: number | null;
}

export interface MerchantUpdateTicketPayload {
  subject?: string;
  priority?: SupportTicketPriority;
  category?: SupportTicketCategory;
  status?: SupportTicketStatus;
  assigned_to?: string | null;
  order_ref?: string | null;
  tags?: string[] | null;
}

export interface TenantCreateTicketPayload {
  subject: string;
  message: string;
  category?: SupportTicketCategory;
  order_ref?: string | null;
}

export interface MerchantReplyPayload {
  content: string;
  internal?: boolean;
  /** Files to attach. Sent as multipart when present; the endpoint accepts a
   *  files-only reply (no message body). */
  files?: File[];
}

export interface TenantReplyPayload {
  content: string;
  /** Files to attach — see MerchantReplyPayload.files. */
  files?: File[];
}

export interface SupportTicketFilters {
  status?: string;
  priority?: SupportTicketPriority;
  category?: SupportTicketCategory;
  source?: SupportTicketSource;
  requester_role?: SupportTicketRequesterRole;
  search?: string;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';
  per_page?: number;
  page?: number;
}

// ----- Internal helpers -----

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

function getSessionOrThrow() {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return session;
}

function baseHeaders(): Record<string, string> {
  const session = getSessionOrThrow();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
  };
  if (session.tenant?.domain) {
    headers['X-Tenant-Domain'] = session.tenant.domain;
  }
  return headers;
}

async function request<T>(
  method: string,
  path: string,
  body?: Record<string, unknown>,
  label?: string
): Promise<T> {
  const headers = baseHeaders();
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const init: RequestInit = { method, headers };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
  }

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    init,
    { label: label || `support ${method.toLowerCase()} ${path}` }
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || payload.data === undefined) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data as T;
}

/**
 * POST a multipart body (message text + attached files). Kept separate from
 * `request` because the browser must set its own `Content-Type` boundary —
 * setting it by hand produces a body the backend can't parse.
 */
async function multipartPost<T>(path: string, form: FormData, label?: string): Promise<T> {
  const headers = baseHeaders();
  delete headers['Content-Type'];

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    { method: 'POST', headers, body: form },
    { label: label || `support post ${path}` },
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || payload.data === undefined) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data as T;
}

function buildQueryString(
  params: Record<string, string | number | undefined>,
  extra?: Record<string, string | undefined>
): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      sp.set(key, String(value));
    }
  });
  if (extra) {
    Object.entries(extra).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        sp.set(key, value);
      }
    });
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

function getMerchantTenantId(): string | undefined {
  return getAuthSession()?.tenant?.id;
}

// ----- Merchant endpoints -----

export async function fetchMerchantTickets(filters: SupportTicketFilters = {}): Promise<SupportTicketsListResponse> {
  const qs = buildQueryString(filters as Record<string, string | number | undefined>, {
    tenant_id: getMerchantTenantId(),
  });
  return request<SupportTicketsListResponse>('GET', `/platform/merchant/support-tickets${qs}`);
}

export async function fetchMerchantTicket(ticketId: number): Promise<{ ticket: ApiSupportTicket }> {
  const qs = buildQueryString({}, { tenant_id: getMerchantTenantId() });
  return request<{ ticket: ApiSupportTicket }>('GET', `/platform/merchant/support-tickets/${ticketId}${qs}`);
}

export async function createMerchantTicket(payload: MerchantCreateTicketPayload): Promise<{ ticket: ApiSupportTicket }> {
  const { files, ...rest } = payload;
  const tenantId = getMerchantTenantId();
  const path = '/platform/merchant/support-tickets';

  if (files && files.length > 0) {
    const form = new FormData();
    form.append('subject', rest.subject);
    form.append('message', rest.message);
    if (rest.category) form.append('category', rest.category);
    if (rest.priority) form.append('priority', rest.priority);
    if (rest.source) form.append('source', rest.source);
    if (rest.assigned_to) form.append('assigned_to', rest.assigned_to);
    if (rest.order_ref) form.append('order_ref', rest.order_ref);
    (rest.tags ?? []).forEach((tag) => form.append('tags[]', tag));
    if (rest.about_type) form.append('about_type', rest.about_type);
    if (rest.about_id) form.append('about_id', String(rest.about_id));
    if (tenantId) form.append('tenant_id', tenantId);
    files.forEach((file) => form.append('files[]', file));
    return multipartPost<{ ticket: ApiSupportTicket }>(path, form);
  }

  const body: Record<string, unknown> = { ...rest };
  if (tenantId) body.tenant_id = tenantId;
  return request<{ ticket: ApiSupportTicket }>('POST', path, body);
}

export async function updateMerchantTicket(ticketId: number, payload: MerchantUpdateTicketPayload): Promise<{ ticket: ApiSupportTicket }> {
  const body: Record<string, unknown> = { ...payload };
  const tenantId = getMerchantTenantId();
  if (tenantId) body.tenant_id = tenantId;
  return request<{ ticket: ApiSupportTicket }>('PATCH', `/platform/merchant/support-tickets/${ticketId}`, body);
}

export async function updateMerchantTicketStatus(ticketId: number, status: SupportTicketStatus): Promise<{ ticket: ApiSupportTicket }> {
  const body: Record<string, unknown> = { status };
  const tenantId = getMerchantTenantId();
  if (tenantId) body.tenant_id = tenantId;
  return request<{ ticket: ApiSupportTicket }>('PATCH', `/platform/merchant/support-tickets/${ticketId}/status`, body);
}

export async function replyMerchantTicket(ticketId: number, payload: MerchantReplyPayload): Promise<{ ticket: ApiSupportTicket }> {
  const { files, ...rest } = payload;
  const tenantId = getMerchantTenantId();
  const path = `/platform/merchant/support-tickets/${ticketId}/reply`;

  if (files && files.length > 0) {
    const form = new FormData();
    form.append('content', rest.content ?? '');
    if (rest.internal) form.append('internal', '1');
    if (tenantId) form.append('tenant_id', tenantId);
    files.forEach((file) => form.append('files[]', file));
    return multipartPost<{ ticket: ApiSupportTicket }>(path, form);
  }

  const body: Record<string, unknown> = { ...rest };
  if (tenantId) body.tenant_id = tenantId;
  return request<{ ticket: ApiSupportTicket }>('POST', path, body);
}

export async function deleteMerchantTicket(ticketId: number): Promise<void> {
  const qs = buildQueryString({}, { tenant_id: getMerchantTenantId() });
  await request<unknown>('DELETE', `/platform/merchant/support-tickets/${ticketId}${qs}`);
}

// ----- Tenant (customer/driver) endpoints -----

export async function fetchTenantTickets(filters: SupportTicketFilters = {}): Promise<SupportTicketsListResponse> {
  const qs = buildQueryString(filters as Record<string, string | number | undefined>);
  return request<SupportTicketsListResponse>('GET', `/auth/support-tickets${qs}`);
}

export async function fetchTenantTicket(ticketId: number): Promise<{ ticket: ApiSupportTicket }> {
  return request<{ ticket: ApiSupportTicket }>('GET', `/auth/support-tickets/${ticketId}`);
}

export async function createTenantTicket(payload: TenantCreateTicketPayload): Promise<{ ticket: ApiSupportTicket }> {
  return request<{ ticket: ApiSupportTicket }>('POST', '/auth/support-tickets', payload as unknown as Record<string, unknown>);
}

export async function replyTenantTicket(ticketId: number, payload: TenantReplyPayload): Promise<{ ticket: ApiSupportTicket }> {
  const { files, ...rest } = payload;
  const path = `/auth/support-tickets/${ticketId}/reply`;

  if (files && files.length > 0) {
    const form = new FormData();
    form.append('content', rest.content ?? '');
    files.forEach((file) => form.append('files[]', file));
    return multipartPost<{ ticket: ApiSupportTicket }>(path, form);
  }

  return request<{ ticket: ApiSupportTicket }>('POST', path, rest as unknown as Record<string, unknown>);
}
