import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

/** Limits a create surface can show a "left" counter for. */
export type QuotaFeature = 'orders_per_month' | 'locations' | 'drivers' | 'products';

/**
 * One plan limit as a counter. `limit` null means the plan does not cap it
 * — the counter is not shown at all. `resets_at` is set for the monthly
 * order cap only.
 */
export interface PlanQuota {
  feature: QuotaFeature;
  limit: number | null;
  usage: number | null;
  remaining: number | null;
  enforcement: 'block' | 'warn' | 'off' | string;
  resets_at: string | null;
}

/**
 * Read the counters for the given limits. Readable by any staff member (not
 * billing-scoped), so a dispatcher sees "orders left this month" too.
 */
export async function fetchPlanQuotas(features: QuotaFeature[]): Promise<Partial<Record<QuotaFeature, PlanQuota>>> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');

  const params = new URLSearchParams({ features: features.join(',') });
  if (session.tenant?.id) params.set('tenant_id', session.tenant.id);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
  };
  if (session.tenant?.domain) headers['X-Tenant-Domain'] = session.tenant.domain;

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/merchant/plan-usage?${params.toString()}`,
    { headers },
    { label: 'plan usage GET' },
  );
  const payload = await parseApiEnvelope<{ quotas: Partial<Record<QuotaFeature, PlanQuota>> }>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Could not load plan usage');
  }
  return payload.data?.quotas ?? {};
}
