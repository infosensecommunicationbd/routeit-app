/*
 * In-app notifications API client. The backend endpoint is shared between
 * merchant and tenant users (recipient is always $request->user()), so this
 * one client serves both surfaces — the bell dropdown in DashboardLayout,
 * the full /dashboard/notifications page, and the driver-side equivalents.
 */

import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

/**
 * Notification payload union. New types can be added without breaking the
 * type-checker because the dropdown falls back to a generic icon for
 * anything it doesn't recognise. Mirrors the strings the backend writes.
 */
export type ApiNotificationType =
  | 'document_review_required'
  | 'document_verified'
  | 'document_rejected'
  | 'order'
  | 'delivery'
  | 'payment'
  | 'driver'
  | 'customer_created'
  | 'product_created'
  | 'support'
  // Driver-side rows: a delivery assigned to the driver, one offered for
  // accept / decline, an offer another driver took first, and a tip.
  | 'order_assigned'
  | 'job_offer'
  | 'job_offer_withdrawn'
  | 'driver.tip_received'
  // A chat message waiting for a driver or a customer.
  | 'chat_message';

export interface ApiNotification {
  id: number;
  type: ApiNotificationType | string;
  title: string;
  body: string | null;
  /** Path to navigate to when the user clicks this notification. Can
   *  point at a deep link inside the dashboard (e.g. a driver's documents
   *  section) or be null for purely informational rows. */
  link: string | null;
  /** Loose JSON bag of extra context (driver_id, document_id, etc.) so
   *  the click-through can do something smarter than just the link. */
  payload: Record<string, unknown> | null;
  unread: boolean;
  created_at: string | null;
  read_at: string | null;
}

export interface NotificationsResponse {
  notifications: ApiNotification[];
  /** Unread rows across the person's WHOLE inbox, not this page — which is
   *  why it can be far larger than anything a client has loaded. */
  unread_count: number;
  /** Rows in the whole inbox. Absent on an older API. */
  total?: number;
  /** Whether rows older than this page exist. Absent on an older API, which
   *  only ever served the newest page. */
  has_more?: boolean;
  /** The cursor for the next (older) page — pass it as `beforeId`. Null when
   *  this page reached the end. */
  next_before_id?: number | null;
}

function getSessionInfo(): { token: string; tenantId?: string; tenantDomain?: string } {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return { token: session.token, tenantId: session.tenant?.id, tenantDomain: session.tenant?.domain };
}

async function authorizedRequest<T>(method: string, path: string, body?: Record<string, unknown>): Promise<T> {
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
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, init, { label: `notifications ${method.toLowerCase()} ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data as T;
}

/**
 * One page of the inbox, newest first. Without `beforeId` it is the newest
 * `limit` rows; with it, the rows strictly older than that row — the next page
 * down. The list used to be the newest N and nothing else, so a bell saying
 * 454 unread opened a page that simply stopped.
 */
export async function fetchNotifications(limit = 50, beforeId?: number): Promise<NotificationsResponse> {
  const { tenantId } = getSessionInfo();
  const params = new URLSearchParams({ limit: String(limit) });
  if (beforeId != null) params.set('before_id', String(beforeId));
  if (tenantId) params.set('tenant_id', tenantId);
  return authorizedRequest<NotificationsResponse>('GET', `/notifications?${params.toString()}`);
}

export async function markNotificationRead(id: number): Promise<{ notification: ApiNotification }> {
  const { tenantId } = getSessionInfo();
  return authorizedRequest<{ notification: ApiNotification }>(
    'POST',
    `/notifications/${id}/mark-read`,
    tenantId ? { tenant_id: tenantId } : undefined,
  );
}

/**
 * Make a backend-supplied notification link safe for react-router navigation.
 * Order links embed the order number verbatim — e.g.
 * "/customer/dashboard/orders/#alex-0052" — but a literal "#" is a URL
 * fragment delimiter, so the router would drop "alex-0052" and land on the
 * list instead of the order. Percent-encode a "#" that starts a path segment
 * (mirrors the `encodeURIComponent(orderNumber)` the in-app links already use).
 * No-op on links that have no "#" or already encode it.
 */
export function sanitizeNotificationLink(link: string): string {
  return link.replace(/\/#/g, '/%23');
}

/**
 * Follow a notification's link. Rows carry an in-app path
 * ("/driver/dashboard/deliveries?orderId=12"), which goes through the router
 * so the page is not reloaded and the session shell stays mounted. A full URL
 * on this origin is reduced to its path for the same reason; a full URL
 * anywhere else is an ordinary navigation, since the router cannot leave the
 * app. Shared by the bell dropdown and the notifications page.
 */
export function followNotificationLink(link: string, navigate: (to: string) => void): void {
  const target = sanitizeNotificationLink(link.trim());
  if (!target) return;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(target) && !target.startsWith('//')) {
    navigate(target);
    return;
  }
  let url: URL;
  try {
    url = new URL(target, window.location.origin);
  } catch {
    return;
  }
  if (url.origin === window.location.origin) {
    navigate(`${url.pathname}${url.search}${url.hash}`);
  } else if (url.protocol === 'https:' || url.protocol === 'http:') {
    window.location.assign(url.href);
  }
}

export async function markAllNotificationsRead(): Promise<{ marked: number }> {
  const { tenantId } = getSessionInfo();
  return authorizedRequest<{ marked: number }>(
    'POST',
    '/notifications/mark-all-read',
    tenantId ? { tenant_id: tenantId } : undefined,
  );
}
