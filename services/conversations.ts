/*
 * Audit — Conversations client
 *   Wraps the /conversations/* endpoints (authenticated driver path) and
 *   /public/conversations/* (customer path — authorized by tracking token).
 *   Uses 3s polling while the chat panel is open. The ChatPanel hook
 *   below owns start/stop of the interval.
 */

import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

export type ConversationRole = 'driver' | 'customer' | 'merchant' | 'system';

export interface ConversationMessage {
  id: number;
  sender_user_id: number | null;
  sender_role: ConversationRole;
  sender_name: string;
  content: string;
  read_at: string | null;
  created_at: string | null;
}

/** Thread kinds — an order carries two independent threads: the customer ↔
 *  driver chat and the merchant ↔ driver dispatch chat. */
export type ConversationKind = 'order_customer' | 'order_merchant' | 'direct';

export interface Conversation {
  id: number;
  order_id: number | null;
  kind?: ConversationKind;
  is_closed: boolean;
  last_message_at: string | null;
  driver_id: number | null;
  customer_user_id: number | null;
  unread_count: number;
  messages: ConversationMessage[];
}

export interface ConversationSummary {
  id: number;
  order_id: number;
  kind?: ConversationKind;
  order_number: string | null;
  order_status: string | null;
  driver_id?: number | null;
  is_closed: boolean;
  last_message_at: string | null;
  last_message_preview: string | null;
  last_message_role: ConversationRole | null;
  unread_count: number;
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const session = getAuthSession();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...extra,
  };
  if (session?.token) headers['Authorization'] = `Bearer ${session.token}`;
  if (session?.tenant?.domain) headers['X-Tenant-Domain'] = session.tenant.domain;
  return headers;
}

async function request<T>(method: string, path: string, body?: Record<string, unknown>, trackingToken?: string): Promise<T> {
  const extra = body ? { 'Content-Type': 'application/json' } : {};
  const headers = authHeaders(extra);
  if (trackingToken) headers['X-Tracking-Token'] = trackingToken;
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  }, { label: `conversations ${method.toLowerCase()} ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data as T;
}

// ─── Authenticated driver path ───

/** Finished orders' chats auto-archive out of the default list (the backend
 *  derives it from the live order status). Pass `archived: true` to list
 *  exactly those — still fully readable. `archived_count` always reports how
 *  many threads the archive holds, so lists can offer the reveal. */
export async function fetchConversations(archived = false): Promise<{ conversations: ConversationSummary[]; archived_count: number }> {
  const data = await request<{ conversations: ConversationSummary[]; archived_count?: number }>(
    'GET',
    `/conversations${archived ? '?archived=1' : ''}`,
  );
  return { conversations: data.conversations, archived_count: data.archived_count ?? 0 };
}

export async function fetchConversation(orderId: number): Promise<Conversation> {
  const data = await request<{ conversation: Conversation }>('GET', `/conversations/${orderId}`);
  return data.conversation;
}

export async function sendConversationMessage(orderId: number, content: string): Promise<Conversation> {
  const data = await request<{ conversation: Conversation }>('POST', `/conversations/${orderId}/messages`, { content });
  return data.conversation;
}

export async function markConversationRead(orderId: number): Promise<void> {
  await request('PATCH', `/conversations/${orderId}/messages/read`, {});
}

// ─── Per-order merchant ↔ driver "dispatch" thread ───
// Separate conversation from the order's customer thread. Merchant staff and
// the order's assigned driver share it; the backend derives the caller's role
// from the token, so both sides use the same helpers.

export async function fetchOrderDispatchConversation(orderId: number): Promise<Conversation> {
  const data = await request<{ conversation: Conversation }>('GET', `/conversations/${orderId}/dispatch`);
  return data.conversation;
}

export async function sendOrderDispatchMessage(orderId: number, content: string): Promise<Conversation> {
  const data = await request<{ conversation: Conversation }>('POST', `/conversations/${orderId}/dispatch/messages`, { content });
  return data.conversation;
}

export async function markOrderDispatchRead(orderId: number): Promise<void> {
  await request('PATCH', `/conversations/${orderId}/dispatch/messages/read`, {});
}

// ─── Dispatch-thread lists ───
// Merchant side: one driver's per-order dispatch threads (driver detail page).
// Driver side: own per-order dispatch threads + the aggregate unread total
// that drives the Dispatch badge.

export async function fetchDriverOrderThreads(
  driverId: number,
  archived = false,
): Promise<{ conversations: ConversationSummary[]; archived_count: number }> {
  const data = await request<{ conversations: ConversationSummary[]; archived_count?: number }>(
    'GET',
    `/conversations/drivers/${driverId}/threads${archived ? '?archived=1' : ''}`,
  );
  return { conversations: data.conversations, archived_count: data.archived_count ?? 0 };
}

export async function fetchMyDispatchThreads(
  archived = false,
): Promise<{ conversations: ConversationSummary[]; unread_total: number; archived_count: number }> {
  const data = await request<{ conversations: ConversationSummary[]; unread_total: number; archived_count?: number }>(
    'GET',
    `/conversations/driver/dispatch${archived ? '?archived=1' : ''}`,
  );
  return { ...data, archived_count: data.archived_count ?? 0 };
}

// ─── Public (tracking-token) customer path ───

export async function fetchPublicConversation(orderId: number, trackingToken: string): Promise<Conversation> {
  const data = await request<{ conversation: Conversation }>(
    'GET',
    `/public/conversations/${orderId}?tracking_token=${encodeURIComponent(trackingToken)}`,
    undefined,
    trackingToken,
  );
  return data.conversation;
}

export async function sendPublicConversationMessage(orderId: number, content: string, trackingToken: string): Promise<Conversation> {
  // Guests on the tracking page don't have a Sanctum token; the controller
  // currently requires auth for writes. We forward the tracking token so a
  // logged-in customer (tenant_customer role) on the subdomain can use it
  // through the same endpoint, and the public write is rejected with 401.
  const data = await request<{ conversation: Conversation }>(
    'POST',
    `/public/conversations/${orderId}/messages?tracking_token=${encodeURIComponent(trackingToken)}`,
    { content },
    trackingToken,
  );
  return data.conversation;
}

export async function markPublicConversationRead(orderId: number, trackingToken: string): Promise<void> {
  await request(
    'PATCH',
    `/public/conversations/${orderId}/messages/read?tracking_token=${encodeURIComponent(trackingToken)}`,
    {},
    trackingToken,
  );
}
