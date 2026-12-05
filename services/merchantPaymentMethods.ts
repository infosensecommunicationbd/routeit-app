/*
 * Audit — Merchant payment methods client
 *   Wraps the merchant-side payment-method CRUD endpoints:
 *     GET    /platform/merchant/payment-methods
 *     POST   /platform/merchant/payment-methods
 *     DELETE /platform/merchant/payment-methods/{id}
 *     POST   /platform/merchant/payment-methods/{id}/set-default
 *
 *   Mirrors the auth-via-getAuthSession pattern from services/wallet.ts
 *   but keeps fetch calls inline so callers can surface server-side
 *   validation messages (the shared `authorizedPost` helper in wallet.ts
 *   throws on `!success` and swallows field-level error detail).
 */

import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

// ----- Types -----

export interface MerchantPaymentMethod {
  id: number | string;
  brand: string;
  last4: string;
  exp_month: number | null;
  exp_year: number | null;
  holder_name: string;
  is_default: boolean;
}

export interface AddMerchantPaymentMethodPayload {
  brand: string;
  last4: string;
  exp_month: number;
  exp_year: number;
  holder_name: string;
  is_default?: boolean;
}

// ----- Internal helpers -----

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
    ...extra,
  };
  if (session.tenant?.domain) headers['X-Tenant-Domain'] = session.tenant.domain;
  return headers;
}

function formatEnvelopeError(payload: { message?: string; errors?: Record<string, string[]> }): string {
  const errors = payload.errors;
  if (errors && typeof errors === 'object') {
    const firstField = Object.keys(errors)[0];
    const firstMessage = firstField ? errors[firstField]?.[0] : null;
    if (firstMessage) return firstMessage;
  }
  return payload.message || 'Request failed';
}

// ----- Exported API functions -----

export async function fetchMerchantPaymentMethods(): Promise<MerchantPaymentMethod[]> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/merchant/payment-methods`,
    { method: 'GET', headers: authHeaders() },
    { label: 'merchant payment-methods list' },
  );
  // The server nests the list: data: { payment_methods: [...] }. Reading
  // `data` directly handed an OBJECT to callers typed as an array, which
  // crashed the Payments page on `.map`. Accept both shapes defensively.
  const payload = await parseApiEnvelope<{ payment_methods?: MerchantPaymentMethod[] } | MerchantPaymentMethod[]>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(formatEnvelopeError(payload));
  }
  return Array.isArray(payload.data) ? payload.data : (payload.data.payment_methods ?? []);
}

export async function addMerchantPaymentMethod(
  body: AddMerchantPaymentMethodPayload,
): Promise<MerchantPaymentMethod> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/merchant/payment-methods`,
    {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
    },
    { label: 'merchant payment-methods create' },
  );
  // Server shape: data: { payment_method: {...} }.
  const payload = await parseApiEnvelope<{ payment_method?: MerchantPaymentMethod }>(response);
  if (!response.ok || !payload.success || !payload.data?.payment_method) {
    throw new Error(formatEnvelopeError(payload));
  }
  return payload.data.payment_method;
}

export async function deleteMerchantPaymentMethod(id: number | string): Promise<void> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/merchant/payment-methods/${encodeURIComponent(String(id))}`,
    { method: 'DELETE', headers: authHeaders() },
    { label: 'merchant payment-methods delete' },
  );
  const payload = await parseApiEnvelope<unknown>(response);
  if (!response.ok || !payload.success) {
    throw new Error(formatEnvelopeError(payload));
  }
}

export async function setDefaultMerchantPaymentMethod(
  id: number | string,
): Promise<MerchantPaymentMethod> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/merchant/payment-methods/${encodeURIComponent(String(id))}/set-default`,
    {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({}),
    },
    { label: 'merchant payment-methods set-default' },
  );
  // Server shape: data: { payment_method: {...} }.
  const payload = await parseApiEnvelope<{ payment_method?: MerchantPaymentMethod }>(response);
  if (!response.ok || !payload.success || !payload.data?.payment_method) {
    throw new Error(formatEnvelopeError(payload));
  }
  return payload.data.payment_method;
}
