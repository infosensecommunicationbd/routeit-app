import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

/**
 * Merchant lifecycle from the console: creation, approval, suspension,
 * deletion, account management, and impersonation.
 *
 * The destructive paths here are shaped deliberately. Deletion is a two-call
 * flow — fetch a preview, then delete with a typed confirmation — because
 * "delete merchant?" is a question nobody can answer well, and "delete 4,182
 * orders and 37 drivers?" is one they can. Impersonation returns a token the
 * caller hands to the merchant dashboard; it is short-lived and read-only
 * unless explicitly escalated.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface MerchantLifecycleRecord {
  id: string;
  code: string | null;
  name: string;
  domain: string;
  is_active: boolean;
  approval_status: ApprovalStatus;
  approval_decided_at: string | null;
  approval_note: string | null;
  suspended_at: string | null;
  suspension_reason: string | null;
  /** Null means the suspension bites immediately. */
  grace_ends_at: string | null;
  account_owner_id: number | null;
  account_owner_name: string | null;
  internal_notes: string | null;
  contact_email: string | null;
  created_at: string | null;
}

export interface PendingMerchantsPayload {
  merchants: MerchantLifecycleRecord[];
  /** False when signups are approved on arrival — an empty queue by design. */
  approval_required: boolean;
}

export interface DeletionPreview {
  merchant: { id: string; name: string; code: string | null };
  tables: Array<{ table: string; rows: number }>;
  total: number;
  /** The console makes the admin type this before enabling the button. */
  confirmation_phrase: string;
}

export interface ImpersonationSession {
  token: string;
  expires_at: string;
  read_only: boolean;
  tenant: {
    id: string;
    name: string;
    code: string | null;
    domain: string;
    timezone: string | null;
    currency: string | null;
  };
  owner: { id: number; name: string; email: string | null };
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
    `${API_BASE_URL}/platform/admin/merchants${path}`,
    { ...init, headers: authHeaders() },
    { label: `lifecycle ${init.method ?? 'GET'} ${path}` },
  );

  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data as T;
}

// ---------------------------------------------------------------- //
// Creation and approval                                             //
// ---------------------------------------------------------------- //

export interface CreateMerchantInput {
  business_name: string;
  owner_name: string;
  owner_email: string;
  contact_phone?: string | null;
  country_id?: number | null;
  timezone?: string | null;
  currency?: string | null;
}

export async function createMerchant(input: CreateMerchantInput): Promise<MerchantLifecycleRecord> {
  const data = await api<{ merchant: MerchantLifecycleRecord }>('', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.merchant;
}

export function fetchPendingMerchants(): Promise<PendingMerchantsPayload> {
  return api<PendingMerchantsPayload>('/pending');
}

export async function decideMerchant(
  tenantId: string,
  decision: 'approve' | 'reject',
  note?: string,
): Promise<MerchantLifecycleRecord> {
  const data = await api<{ merchant: MerchantLifecycleRecord }>(
    `/${encodeURIComponent(tenantId)}/decide`,
    { method: 'POST', body: JSON.stringify({ decision, note: note ?? null }) },
  );
  return data.merchant;
}

// ---------------------------------------------------------------- //
// Suspension and deletion                                           //
// ---------------------------------------------------------------- //

export async function suspendMerchant(
  tenantId: string,
  reason: string,
  graceDays?: number | null,
): Promise<MerchantLifecycleRecord> {
  const data = await api<{ merchant: MerchantLifecycleRecord }>(
    `/${encodeURIComponent(tenantId)}/suspend`,
    { method: 'POST', body: JSON.stringify({ reason, grace_days: graceDays ?? null }) },
  );
  return data.merchant;
}

export async function reactivateMerchant(tenantId: string): Promise<MerchantLifecycleRecord> {
  const data = await api<{ merchant: MerchantLifecycleRecord }>(
    `/${encodeURIComponent(tenantId)}/reactivate`,
    { method: 'POST' },
  );
  return data.merchant;
}

export function fetchDeletionPreview(tenantId: string): Promise<DeletionPreview> {
  return api<DeletionPreview>(`/${encodeURIComponent(tenantId)}/deletion-preview`);
}

export function deleteMerchant(tenantId: string, confirmation: string): Promise<unknown> {
  return api<unknown>(`/${encodeURIComponent(tenantId)}`, {
    method: 'DELETE',
    body: JSON.stringify({ confirmation }),
  });
}

// ---------------------------------------------------------------- //
// Account management                                                //
// ---------------------------------------------------------------- //

export async function updateMerchantAccount(
  tenantId: string,
  input: { account_owner_id?: number | null; internal_notes?: string | null },
): Promise<MerchantLifecycleRecord> {
  const data = await api<{ merchant: MerchantLifecycleRecord }>(
    `/${encodeURIComponent(tenantId)}/account`,
    { method: 'PATCH', body: JSON.stringify(input) },
  );
  return data.merchant;
}

// ---------------------------------------------------------------- //
// Impersonation                                                     //
// ---------------------------------------------------------------- //

export function startImpersonation(tenantId: string, mode: 'read' | 'write' = 'read'): Promise<ImpersonationSession> {
  return api<ImpersonationSession>(`/${encodeURIComponent(tenantId)}/impersonate`, {
    method: 'POST',
    body: JSON.stringify({ mode }),
  });
}

export function endImpersonation(tenantId: string): Promise<unknown> {
  return api<unknown>(`/${encodeURIComponent(tenantId)}/end-impersonation`, { method: 'POST' });
}

/**
 * Hand an impersonation session to the merchant dashboard.
 *
 * The session is written under the merchant subdomain's own origin by
 * navigating there with the token in the URL fragment. A fragment, not a query
 * string: fragments are not sent to the server and do not land in access logs
 * or `Referer` headers, which matters for a bearer token even a short-lived
 * one.
 */
export function impersonationHandoffUrl(session: ImpersonationSession): string {
  const protocol = window.location.protocol;
  const params = new URLSearchParams({
    token: session.token,
    tenant: session.tenant.id,
    expires: session.expires_at,
    mode: session.read_only ? 'read' : 'write',
  });

  return `${protocol}//${session.tenant.domain}/dashboard#impersonate=${encodeURIComponent(params.toString())}`;
}
