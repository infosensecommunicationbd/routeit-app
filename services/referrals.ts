import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DriverReferralInfo {
  code: string;
  link: string;
  /** ISO 4217 code of the driver's (single) tenant — drives money formatting. */
  currency: string;
  reward_per_driver: number;
  invited: number;
  completed: number;
  earned: number;
}

export interface DriverReferral {
  id: string;
  referred_name: string;
  status: 'pending' | 'completed' | 'rewarded';
  invited_at: string;
  completed_at: string | null;
  reward_amount: number;
}

export interface MerchantReferral {
  id: string;
  referrer_name: string;
  referred_name: string;
  referral_code: string;
  status: 'pending' | 'completed' | 'rewarded';
  invited_at: string;
  completed_at: string | null;
  rewarded_at: string | null;
  reward_amount: number;
}

export interface MerchantReferralStats {
  total_invited: number;
  total_completed: number;
  total_rewarded: number;
  total_rewards_paid: number;
}

export interface ReferralSettings {
  reward_per_driver: number;
  enabled: boolean;
}

export interface MerchantReferralQuery {
  driver_id?: string;
  status?: 'pending' | 'completed' | 'rewarded';
  date_from?: string;
  date_to?: string;
  per_page?: number;
  page?: number;
}

export interface PaginationMeta {
  total: number;
  per_page: number;
  current_page: number;
  last_page: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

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

async function get<T>(path: string): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers: authHeaders(),
  }, { label: `referrals GET ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) throw new Error(payload.message || 'Request failed');
  return payload.data as T;
}

async function patch<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  }, { label: `referrals PATCH ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) throw new Error(payload.message || 'Request failed');
  return payload.data as T;
}

async function post<T>(path: string, body: Record<string, unknown> = {}): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  }, { label: `referrals POST ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) throw new Error(payload.message || 'Request failed');
  return payload.data as T;
}

// ─── Driver self-service ──────────────────────────────────────────────────────

export async function fetchDriverReferralInfo(): Promise<DriverReferralInfo> {
  return get<DriverReferralInfo>('/driver/referrals/info');
}

export async function fetchDriverReferrals(): Promise<DriverReferral[]> {
  return get<DriverReferral[]>('/driver/referrals');
}

// ─── Merchant ─────────────────────────────────────────────────────────────────

export async function fetchMerchantReferrals(query: MerchantReferralQuery = {}): Promise<{ referrals: MerchantReferral[]; meta: PaginationMeta }> {
  const params = new URLSearchParams();
  if (query.driver_id) params.set('driver_id', query.driver_id);
  if (query.status)    params.set('status', query.status);
  if (query.date_from) params.set('date_from', query.date_from);
  if (query.date_to)   params.set('date_to', query.date_to);
  if (query.per_page)  params.set('per_page', String(query.per_page));
  if (query.page)      params.set('page', String(query.page));

  const qs = params.toString();
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/merchant/referrals${qs ? `?${qs}` : ''}`,
    { method: 'GET', headers: authHeaders() },
    { label: 'referrals GET merchant list' },
  );
  const payload = await parseApiEnvelope<MerchantReferral[]>(response) as any;
  if (!response.ok || !payload.success) throw new Error(payload.message || 'Request failed');
  return { referrals: payload.data as MerchantReferral[], meta: payload.meta };
}

export async function fetchMerchantReferralStats(): Promise<MerchantReferralStats> {
  return get<MerchantReferralStats>('/platform/merchant/referrals/stats');
}

export async function fetchMerchantReferralSettings(): Promise<ReferralSettings> {
  return get<ReferralSettings>('/platform/merchant/referrals/settings');
}

export async function updateMerchantReferralSettings(data: Partial<ReferralSettings>): Promise<ReferralSettings> {
  return patch<ReferralSettings>('/platform/merchant/referrals/settings', data as Record<string, unknown>);
}

/** Pay the referral bonus: moves a completed referral to rewarded and credits
 *  the referrer's earnings ledger. Returns the updated merchant referral row. */
export async function rewardMerchantReferral(id: string): Promise<MerchantReferral> {
  return post<MerchantReferral>(`/platform/merchant/referrals/${encodeURIComponent(id)}/reward`);
}
