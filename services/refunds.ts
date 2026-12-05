/*
 * Audit — Refund management client (merchant-side)
 *   Wraps /platform/merchant/orders/{orderId}/refunds endpoints added with
 *   OrderRefundController. Used by the merchant order detail panel to review,
 *   approve, reject, or mark refunded.
 */

import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

export type RefundStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'refunded';

export interface Refund {
  id: number;
  order_id: number;
  amount: number;
  reason: string;
  notes: string | null;
  status: RefundStatus;
  resolution_notes: string | null;
  reviewed_at: string | null;
  created_at: string | null;
}

/**
 * Status set returned by the merchant-wide refunds list endpoint
 * (`GET /platform/merchant/refunds`). This is a narrower, normalized set
 * than the per-order `RefundStatus` above — the cross-order list collapses
 * the workflow into the four buckets the merchant UI surfaces in its
 * timeline + status-badge palette.
 */
export type MerchantRefundStatus = 'pending' | 'processing' | 'completed' | 'rejected';

/**
 * Shape returned by `GET /platform/merchant/refunds`. Note that this is
 * intentionally separate from the per-order `Refund` interface above —
 * the cross-order list carries denormalized order metadata (number,
 * decided-by name, currency) and uses cents for money to avoid float
 * drift across pagination.
 */
export interface MerchantRefund {
  id: number;
  order_id: number;
  order_number: string;
  amount_cents: number;
  currency: string;
  reason: string;
  status: MerchantRefundStatus;
  requested_at: string;
  decided_at?: string | null;
  decided_by_name?: string | null;
}

export interface MerchantRefundsMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface MerchantRefundsResult {
  data: MerchantRefund[];
  meta: MerchantRefundsMeta;
}

export interface MerchantRefundFilters {
  status?: MerchantRefundStatus;
  date_from?: string;
  date_to?: string;
  order_id?: number | string;
  per_page?: number;
  page?: number;
}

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

async function request<T>(method: string, path: string, body?: Record<string, unknown>): Promise<T> {
  const headers = authHeaders(body ? { 'Content-Type': 'application/json' } : {});
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  }, { label: `refunds ${method.toLowerCase()} ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data as T;
}

export async function fetchRefundsForOrder(orderId: number): Promise<Refund[]> {
  const data = await request<{ refunds: Refund[] }>('GET', `/platform/merchant/orders/${orderId}/refunds`);
  return data.refunds;
}

export async function createRefund(orderId: number, payload: { amount: number; reason: string; notes?: string; status?: RefundStatus }): Promise<Refund> {
  const data = await request<{ refund: Refund }>('POST', `/platform/merchant/orders/${orderId}/refunds`, payload as Record<string, unknown>);
  return data.refund;
}

export async function updateRefundStatus(refundId: number, status: RefundStatus, resolutionNotes?: string): Promise<Refund> {
  const data = await request<{ refund: Refund }>('PATCH', `/platform/merchant/orders/refunds/${refundId}`, {
    status,
    resolution_notes: resolutionNotes,
  });
  return data.refund;
}

/**
 * Cross-order merchant refunds list. Unlike the per-order helpers above
 * this returns the envelope's `data` AND `meta` together because callers
 * need pagination state for client-side filters/refresh.
 */
export async function fetchMerchantRefunds(
  filters: MerchantRefundFilters = {},
): Promise<MerchantRefundsResult> {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.date_from) params.set('date_from', filters.date_from);
  if (filters.date_to) params.set('date_to', filters.date_to);
  if (filters.order_id !== undefined && filters.order_id !== null && filters.order_id !== '') {
    params.set('order_id', String(filters.order_id));
  }
  if (filters.per_page !== undefined) params.set('per_page', String(filters.per_page));
  if (filters.page !== undefined) params.set('page', String(filters.page));
  const query = params.toString();
  const path = `/platform/merchant/refunds${query ? `?${query}` : ''}`;

  const headers = authHeaders();
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers,
  }, { label: `refunds get ${path}` });
  const payload = await parseApiEnvelope<MerchantRefund[]>(response) as
    & { success: boolean; message: string; data?: MerchantRefund[]; meta?: MerchantRefundsMeta; errors?: Record<string, string[]> };
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Failed to load refunds');
  }
  return {
    data: payload.data ?? [],
    meta: payload.meta ?? {
      current_page: 1,
      last_page: 1,
      per_page: filters.per_page ?? (payload.data?.length ?? 0),
      total: payload.data?.length ?? 0,
    },
  };
}
