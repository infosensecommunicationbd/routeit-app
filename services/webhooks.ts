import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

/**
 * Outbound webhooks — where a merchant wants their order events posted.
 *
 * Distinct from the inbound webhooks the platform receives (Stripe, Telegram).
 * These describe endpoints we call.
 */

// ----- Types -----

export interface WebhookEventDefinition {
  key: string;
  label: string;
  /** The heading the event is listed under (Orders, Refunds, ...). Absent on an older API. */
  group?: string;
}

export interface WebhookEndpoint {
  id: number;
  url: string;
  description: string | null;
  /** Null means every event. An empty array means none — they differ. */
  events: string[] | null;
  is_active: boolean;
  consecutive_failures: number;
  /** True once failures have suspended delivery, which is why a live-looking
   *  endpoint can have gone quiet. */
  is_suspended: boolean;
  last_delivered_at: string | null;
  last_failed_at: string | null;
  created_at: string | null;
}

export type WebhookDeliveryStatus = 'pending' | 'delivered' | 'failed';

export interface WebhookDelivery {
  id: number;
  endpoint_id: number;
  event: string;
  status: WebhookDeliveryStatus;
  attempts: number;
  response_code: number | null;
  error: string | null;
  payload: Record<string, unknown>;
  delivered_at: string | null;
  created_at: string | null;
}

export interface WebhookEndpointInput {
  url: string;
  description?: string | null;
  /** Omit for "all events"; send an array to narrow. */
  events?: string[] | null;
  is_active?: boolean;
}

// ----- Internals -----

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

async function request<T>(method: string, path: string, body?: Record<string, unknown>): Promise<T> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
  };
  if (session.tenant?.domain) headers['X-Tenant-Domain'] = session.tenant.domain;

  const init: RequestInit = { method, headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    init,
    { label: `webhooks ${method.toLowerCase()} ${path}` },
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data;
}

// ----- Exported API functions -----

export async function fetchWebhooks(): Promise<{ endpoints: WebhookEndpoint[]; events: WebhookEventDefinition[] }> {
  const data = await request<{ endpoints: WebhookEndpoint[]; events: WebhookEventDefinition[] }>(
    'GET',
    '/platform/merchant/webhooks',
  );
  return {
    endpoints: Array.isArray(data.endpoints) ? data.endpoints : [],
    events: Array.isArray(data.events) ? data.events : [],
  };
}

/**
 * Create an endpoint.
 *
 * The returned `secret` is the only time it is ever available — it is stored
 * encrypted and there is no endpoint that reads it back. Show it to the
 * merchant immediately or it is gone.
 */
export async function createWebhook(
  input: WebhookEndpointInput,
): Promise<{ endpoint: WebhookEndpoint; secret: string }> {
  return request<{ endpoint: WebhookEndpoint; secret: string }>(
    'POST',
    '/platform/merchant/webhooks',
    input as unknown as Record<string, unknown>,
  );
}

export async function updateWebhook(id: number, input: Partial<WebhookEndpointInput>): Promise<WebhookEndpoint> {
  const data = await request<{ endpoint: WebhookEndpoint }>(
    'PATCH',
    `/platform/merchant/webhooks/${id}`,
    input as unknown as Record<string, unknown>,
  );
  return data.endpoint;
}

export async function deleteWebhook(id: number): Promise<void> {
  await request<Record<string, never>>('DELETE', `/platform/merchant/webhooks/${id}`);
}

/** Issues a new secret and invalidates the old one immediately. */
export async function rotateWebhookSecret(id: number): Promise<string> {
  const data = await request<{ secret: string }>('POST', `/platform/merchant/webhooks/${id}/rotate-secret`);
  return data.secret;
}

export async function sendTestWebhook(id: number): Promise<number> {
  const data = await request<{ queued: number }>('POST', `/platform/merchant/webhooks/${id}/test`);
  return data.queued ?? 0;
}

export async function fetchWebhookDeliveries(endpointId?: number): Promise<WebhookDelivery[]> {
  const query = endpointId ? `?endpoint_id=${encodeURIComponent(String(endpointId))}` : '';
  const data = await request<{ deliveries: WebhookDelivery[] }>(
    'GET',
    `/platform/merchant/webhooks/deliveries${query}`,
  );
  return Array.isArray(data.deliveries) ? data.deliveries : [];
}

/**
 * Put a failed delivery back in the queue. The same delivery is sent again
 * with the same `id`, so a receiver can recognise a repeat.
 */
export async function resendWebhookDelivery(id: number): Promise<void> {
  await request<{ queued: number }>('POST', `/platform/merchant/webhooks/deliveries/${id}/resend`);
}
