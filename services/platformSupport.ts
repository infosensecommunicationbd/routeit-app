import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import { getAuthSession } from './auth';

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */

export type PlatformTicketStatus = 'open' | 'in_progress' | 'waiting_requester' | 'resolved' | 'closed';
export type PlatformTicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type PlatformTicketCategory = 'bug' | 'question' | 'billing' | 'feature' | 'other';

export interface PlatformTicketMessage {
  id: number;
  author: string;
  role: 'requester' | 'admin';
  content: string;
  /** Relative /storage paths to attached images (host-prefix with resolveSupportImageUrl). */
  attachments?: string[];
  created_at: string | null;
}

export interface PlatformTicket {
  id: number;
  ticket_number: string;
  subject: string;
  status: PlatformTicketStatus;
  priority: PlatformTicketPriority;
  category: PlatformTicketCategory;
  requester_name: string;
  last_message_at: string | null;
  first_response_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  messages: PlatformTicketMessage[];
  /* Admin-only fields (absent on requester/guest payloads). */
  requester_email?: string;
  requester_user_id?: number | null;
  tenant_id?: string | null;
  tenant_name?: string | null;
  tenant_domain?: string | null;
  /** Human-friendly merchant code (e.g. "ALEX"); admin-only, null for guests. */
  tenant_code?: string | null;
}

export interface PlatformTicketPagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface CreatePlatformTicketInput {
  name?: string;
  email?: string;
  subject: string;
  category: PlatformTicketCategory;
  message: string;
  /** Honeypot — always send '' from real UI. */
  website?: string;
  /** Optional image attachments; switches the request to multipart. */
  images?: File[];
}

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

/** Host-prefix a stored attachment path for the SPA (mirrors resolveImageUrl). */
export function resolveSupportImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const dataIdx = path.indexOf('data:image/');
  if (dataIdx >= 0) return path.slice(dataIdx);
  if (/^https?:\/\//i.test(path)) return path;
  const host = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${host}${path.startsWith('/') ? '' : '/'}${path}`;
}

/** Build a multipart reply body (message optional, images required by caller). */
function buildReplyForm(message: string, images: File[]): FormData {
  const form = new FormData();
  if (message) form.append('message', message);
  images.forEach((img) => form.append('images[]', img));
  return form;
}

/* ------------------------------------------------------------------ */
/*  Public + requester (Help Center)                                  */
/* ------------------------------------------------------------------ */

/** Bearer header only when the apex merchant session is present —
 *  that's the only actor the backend links tickets to. */
function optionalMerchantHeaders(json = false): Record<string, string> {
  const session = getAuthSession();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (json) headers['Content-Type'] = 'application/json';
  if (session?.token && session.actorType === 'merchant_owner') {
    headers.Authorization = `Bearer ${session.token}`;
  }
  return headers;
}

/**
 * Thrown whenever the backend refuses the stored merchant token (401), or
 * there is no token at all. Callers on the PUBLIC help-center surfaces use it
 * to fall back to the guest experience instead of rendering the raw
 * "Unauthenticated." envelope message as a dead-end error card.
 */
export class PlatformSupportAuthError extends Error {
  constructor(message = 'Your session has expired.') {
    super(message);
    this.name = 'PlatformSupportAuthError';
  }
}

function requireMerchantHeaders(json = false): Record<string, string> {
  const session = getAuthSession();
  if (!session?.token) throw new PlatformSupportAuthError('You are not signed in.');
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
  };
  if (json) headers['Content-Type'] = 'application/json';
  return headers;
}

async function unwrap<T>(response: Response, fallback: string): Promise<T> {
  if (response.status === 429) {
    throw new Error('Too many requests — please wait a few minutes and try again.');
  }
  const payload = await parseApiEnvelope<T>(response);
  // Sanctum could not resolve the bearer token (revoked elsewhere, pruned by
  // the one-session-per-device sweep, or issued for another actor). Surface it
  // as a typed auth error so the public support page can recover instead of
  // showing "Unauthenticated." where the ticket list should be.
  if (response.status === 401 || response.status === 403) {
    throw new PlatformSupportAuthError(
      response.status === 401 ? 'Your session has expired.' : (payload.message || 'You cannot access this ticket.'),
    );
  }
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || fallback);
  }
  return payload.data;
}

/** Create a ticket. Returns null on the honeypot silent-accept path. */
export async function createPlatformTicket(input: CreatePlatformTicketInput): Promise<PlatformTicket | null> {
  const { images, ...fields } = input;
  let init: RequestInit;
  if (images && images.length) {
    const form = new FormData();
    form.append('website', input.website ?? '');
    if (fields.name) form.append('name', fields.name);
    if (fields.email) form.append('email', fields.email);
    form.append('subject', fields.subject);
    form.append('category', fields.category);
    if (fields.message) form.append('message', fields.message);
    images.forEach((img) => form.append('images[]', img));
    init = { method: 'POST', headers: optionalMerchantHeaders(false), body: form };
  } else {
    init = { method: 'POST', headers: optionalMerchantHeaders(true), body: JSON.stringify({ website: '', ...fields }) };
  }
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/support-tickets`,
    init,
    { label: 'platform-support create ticket' },
  );
  const data = await unwrap<{ ticket: PlatformTicket | null }>(response, 'Failed to send your request');
  return data.ticket ?? null;
}

export async function fetchMyPlatformTickets(): Promise<PlatformTicket[]> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/support-tickets/mine?per_page=100`,
    { method: 'GET', headers: requireMerchantHeaders() },
    { label: 'platform-support get my tickets' },
  );
  const data = await unwrap<{ tickets: PlatformTicket[] }>(response, 'Failed to load your tickets');
  return Array.isArray(data.tickets) ? data.tickets : [];
}

export async function replyMyPlatformTicket(id: number, message: string, images?: File[]): Promise<PlatformTicket> {
  const init: RequestInit = images && images.length
    ? { method: 'POST', headers: requireMerchantHeaders(false), body: buildReplyForm(message, images) }
    : { method: 'POST', headers: requireMerchantHeaders(true), body: JSON.stringify({ message }) };
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/support-tickets/mine/${id}/reply`,
    init,
    { label: 'platform-support reply my ticket' },
  );
  const data = await unwrap<{ ticket: PlatformTicket }>(response, 'Failed to send reply');
  return data.ticket;
}

/** Requester-side "mark as solved" — resolved reopens if they reply again. */
export async function resolveMyPlatformTicket(id: number): Promise<PlatformTicket> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/support-tickets/mine/${id}/resolve`,
    { method: 'POST', headers: requireMerchantHeaders() },
    { label: 'platform-support resolve my ticket' },
  );
  const data = await unwrap<{ ticket: PlatformTicket }>(response, 'Failed to mark as solved');
  return data.ticket;
}

/* ------------------------------------------------------------------ */
/*  Guest magic-link thread (no auth — the token is the credential)   */
/* ------------------------------------------------------------------ */

export async function fetchGuestPlatformTicket(token: string): Promise<PlatformTicket> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/support-tickets/guest/${encodeURIComponent(token)}`,
    { method: 'GET', headers: { Accept: 'application/json' } },
    { label: 'platform-support get guest ticket' },
  );
  const data = await unwrap<{ ticket: PlatformTicket }>(response, 'Ticket not found');
  return data.ticket;
}

export async function replyGuestPlatformTicket(token: string, message: string, images?: File[]): Promise<PlatformTicket> {
  const init: RequestInit = images && images.length
    ? { method: 'POST', headers: { Accept: 'application/json' }, body: buildReplyForm(message, images) }
    : {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      };
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/support-tickets/guest/${encodeURIComponent(token)}/reply`,
    init,
    { label: 'platform-support reply guest ticket' },
  );
  const data = await unwrap<{ ticket: PlatformTicket }>(response, 'Failed to send reply');
  return data.ticket;
}

export async function resolveGuestPlatformTicket(token: string): Promise<PlatformTicket> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/support-tickets/guest/${encodeURIComponent(token)}/resolve`,
    { method: 'POST', headers: { Accept: 'application/json' } },
    { label: 'platform-support resolve guest ticket' },
  );
  const data = await unwrap<{ ticket: PlatformTicket }>(response, 'Failed to mark as solved');
  return data.ticket;
}

/* ------------------------------------------------------------------ */
/*  Admin (platform_admin token)                                      */
/* ------------------------------------------------------------------ */

export interface AdminTicketFilters {
  status?: PlatformTicketStatus | 'all';
  category?: PlatformTicketCategory;
  priority?: PlatformTicketPriority;
  search?: string;
  page?: number;
  per_page?: number;
}

async function adminApi<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    {
      method,
      headers: requireMerchantHeaders(body !== undefined),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    },
    { label: `platform-support admin ${method.toLowerCase()} ${path}` },
  );
  return unwrap<T>(response, 'Support ticket request failed');
}

export async function fetchAdminPlatformTickets(filters: AdminTicketFilters = {}): Promise<{
  tickets: PlatformTicket[];
  pagination: PlatformTicketPagination;
  open_count: number;
}> {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== 'all') params.set('status', filters.status);
  if (filters.category) params.set('category', filters.category);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.search) params.set('search', filters.search);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.per_page) params.set('per_page', String(filters.per_page));
  const qs = params.toString();

  return adminApi('GET', `/platform/admin/support-tickets${qs ? `?${qs}` : ''}`);
}

export async function replyAdminPlatformTicket(id: number, message: string, images?: File[]): Promise<PlatformTicket> {
  if (images && images.length) {
    // Multipart bypasses the JSON-only adminApi helper.
    const response = await fetchWithDiagnostics(
      `${API_BASE_URL}/platform/admin/support-tickets/${id}/reply`,
      { method: 'POST', headers: requireMerchantHeaders(false), body: buildReplyForm(message, images) },
      { label: 'platform-support admin reply (multipart)' },
    );
    const data = await unwrap<{ ticket: PlatformTicket }>(response, 'Failed to send reply');
    return data.ticket;
  }
  const data = await adminApi<{ ticket: PlatformTicket }>('POST', `/platform/admin/support-tickets/${id}/reply`, { message });
  return data.ticket;
}

export async function updateAdminPlatformTicketStatus(id: number, status: PlatformTicketStatus): Promise<PlatformTicket> {
  const data = await adminApi<{ ticket: PlatformTicket }>('PATCH', `/platform/admin/support-tickets/${id}/status`, { status });
  return data.ticket;
}

export async function updateAdminPlatformTicket(
  id: number,
  patch: { priority?: PlatformTicketPriority },
): Promise<PlatformTicket> {
  const data = await adminApi<{ ticket: PlatformTicket }>('PATCH', `/platform/admin/support-tickets/${id}`, patch);
  return data.ticket;
}

export async function deleteAdminPlatformTicket(id: number): Promise<void> {
  await adminApi<{ deleted: boolean }>('DELETE', `/platform/admin/support-tickets/${id}`);
}

/** Lightweight badge fetch — one row, read open_count off the envelope. */
export async function fetchAdminOpenPlatformTicketCount(): Promise<number> {
  const data = await fetchAdminPlatformTickets({ per_page: 1 });
  return data.open_count ?? 0;
}
