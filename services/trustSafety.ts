import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import type { DegradedInfo } from './platformMetrics';

/**
 * Trust and safety: the cross-merchant refunds and verification queues, the
 * signup blocklist, and data requests.
 *
 * The two queues are read-only by design. The platform surfaces what merchants
 * have not resolved; acting on a refund still happens in the merchant's own
 * dashboard, because a platform admin silently overriding a merchant's refund
 * decision is a support escalation rather than a button.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

export interface RefundRow {
  id: number;
  tenant_id: string;
  merchant_name: string;
  currency: string;
  order_id: number;
  amount_cents: number;
  reason: string;
  notes: string | null;
  status: string;
  /** The distinction that makes this a disputes queue: a customer asked. */
  requested_by_customer: boolean;
  reviewed_at: string | null;
  resolution_notes: string | null;
  created_at: string | null;
}

export interface RefundQueue {
  refunds: RefundRow[];
  degraded: DegradedInfo;
}

export interface PendingDriver {
  id: number;
  tenant_id: string;
  merchant_name: string;
  name: string;
  vehicle_type: string | null;
  vehicle_model: string | null;
  vehicle_plate: string | null;
  vehicle_status: string | null;
  vehicle_review_notes: string | null;
  created_at: string | null;
}

export interface PendingBankAccount {
  id: number;
  tenant_id: string;
  merchant_name: string;
  driver_id: number;
  type: string | null;
  /** Last four digits only — the rest never leaves the merchant's database. */
  masked: string;
  created_at: string | null;
}

export interface VerificationQueue {
  drivers: PendingDriver[];
  bank_accounts: PendingBankAccount[];
  degraded: DegradedInfo;
}

export type BlockType = 'email' | 'phone' | 'ip' | 'domain';

export interface BlocklistRow {
  id: number;
  type: BlockType;
  value: string;
  reason: string;
  is_active: boolean;
  /** Active AND not expired — the two can differ. */
  in_force: boolean;
  expires_at: string | null;
  hit_count: number;
  last_hit_at: string | null;
  created_at: string | null;
}

export type DataRequestType = 'export' | 'deletion' | 'access' | 'correction';
export type DataRequestStatus = 'open' | 'in_progress' | 'completed' | 'rejected';

export interface DataRequestRow {
  id: number;
  reference: string;
  type: DataRequestType;
  status: DataRequestStatus;
  requester_name: string | null;
  requester_email: string;
  requester_phone: string | null;
  matched_user_id: number | null;
  matched_user_name: string | null;
  tenant_id: string | null;
  details: string | null;
  resolution_notes: string | null;
  due_at: string | null;
  /** Negative when overdue; null once the request is resolved. */
  days_remaining: number | null;
  is_overdue: boolean;
  completed_at: string | null;
  created_at: string | null;
}

export interface DataRequestsPayload {
  requests: DataRequestRow[];
  types: DataRequestType[];
  statuses: DataRequestStatus[];
  overdue_count: number;
}

function authHeaders(): Record<string, string> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${session.token}`,
  };
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/admin/safety${path}`,
    { ...init, headers: authHeaders() },
    { label: `safety ${init.method ?? 'GET'} ${path}` },
  );

  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data as T;
}

// ---------------------------------------------------------------- //
// Queues                                                            //
// ---------------------------------------------------------------- //

export function fetchRefundQueue(status = 'pending'): Promise<RefundQueue> {
  return api<RefundQueue>(`/refunds?status=${encodeURIComponent(status)}`);
}

export function fetchVerificationQueue(): Promise<VerificationQueue> {
  return api<VerificationQueue>('/verification');
}

// ---------------------------------------------------------------- //
// Blocklist                                                         //
// ---------------------------------------------------------------- //

export async function fetchBlocklist(): Promise<{ entries: BlocklistRow[]; types: BlockType[] }> {
  return api<{ entries: BlocklistRow[]; types: BlockType[] }>('/blocklist');
}

export function addBlock(input: {
  type: BlockType;
  value: string;
  reason: string;
  expires_at?: string | null;
}): Promise<unknown> {
  return api<unknown>('/blocklist', { method: 'POST', body: JSON.stringify(input) });
}

export function setBlockActive(entryId: number, isActive: boolean): Promise<unknown> {
  return api<unknown>(`/blocklist/${entryId}`, {
    method: 'PATCH',
    body: JSON.stringify({ is_active: isActive }),
  });
}

export function removeBlock(entryId: number): Promise<unknown> {
  return api<unknown>(`/blocklist/${entryId}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------- //
// Data requests                                                     //
// ---------------------------------------------------------------- //

export function fetchDataRequests(status = 'open'): Promise<DataRequestsPayload> {
  return api<DataRequestsPayload>(`/data-requests?status=${encodeURIComponent(status)}`);
}

export async function updateDataRequest(
  requestId: number,
  input: { status?: DataRequestStatus; resolution_notes?: string | null; tenant_id?: string | null },
): Promise<DataRequestRow> {
  const data = await api<{ request: DataRequestRow }>(`/data-requests/${requestId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return data.request;
}

export const DATA_REQUEST_STATUS_STYLES: Record<DataRequestStatus, string> = {
  open: 'bg-blue-50 text-blue-700',
  in_progress: 'bg-amber-50 text-amber-800',
  completed: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-slate-100 text-slate-600',
};
