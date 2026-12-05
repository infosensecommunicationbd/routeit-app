import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

/**
 * Cross-merchant read endpoints for the console's dashboard, analytics,
 * global search, and system health pages.
 *
 * Every payload here can arrive partially complete. A merchant whose database
 * is unreachable is skipped rather than failing the whole request, and the
 * response says how many were skipped in `degraded` — the console surfaces
 * that instead of presenting incomplete totals as if they were the estate.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

export interface DegradedInfo {
  tenants_failed: number;
  tenant_ids: string[];
  /** Search only: sources that threw and returned nothing, by name. */
  failed_sources?: string[];
}

/** Period-over-period change. `null` means there was no previous period to compare against. */
export type DeltaPct = number | null;

export interface GmvRow {
  currency: string;
  current_cents: number;
  previous_cents: number;
  delta_pct: DeltaPct;
}

export interface SignupPoint {
  date: string;
  count: number;
}

export interface PlatformOverview {
  generated_at: string;
  timezone: string;
  window_days: number;
  tenants: { total: number; active: number; inactive: number; new_7d: number; new_30d: number };
  orders: { today: number; current: number; previous: number; delta_pct: DeltaPct };
  /** One row per currency — never summed, because tenants bill in their own. */
  gmv: GmvRow[];
  drivers: { total: number; online: number };
  customers: { total: number };
  /** A count is null when it could not be read — that is not the same as zero. */
  queues: {
    open_tickets: number | null;
    pending_payouts: number | null;
    /** Optional until every deployment emits it. */
    pending_plan_requests?: number | null;
  };
  signups: SignupPoint[];
  degraded: DegradedInfo;
}

export interface MerchantMetricRow {
  tenant_id: string;
  name: string;
  code: string | null;
  currency: string;
  is_active: boolean;
  created_at: string | null;
  orders: number;
  orders_delta_pct: DeltaPct;
  delivered: number;
  cancelled: number;
  /** Null when the merchant had no orders — a rate from zero is not a fact. */
  success_rate: number | null;
  gmv_cents: number;
  drivers: number;
  last_order_at: string | null;
}

export interface TenantBreakdown {
  generated_at: string;
  window_days: number;
  merchants: MerchantMetricRow[];
  degraded: DegradedInfo;
}

export interface SearchHit {
  type: 'merchant' | 'order' | 'customer' | 'driver' | 'ticket';
  id: string;
  title: string;
  subtitle: string;
  tenant_id: string | null;
  tenant_name: string | null;
  href: string;
  created_at?: string | null;
  is_active?: boolean;
}

export interface SearchResults {
  query: string;
  merchants: SearchHit[];
  orders: SearchHit[];
  customers: SearchHit[];
  drivers: SearchHit[];
  tickets: SearchHit[];
  total: number;
  degraded: DegradedInfo;
}

export interface HealthSnapshot {
  generated_at: string;
  tenancy_mode: 'single_database' | 'database_per_tenant';
  status: 'healthy' | 'warning' | 'critical';
  jobs: {
    /** Null when the queue driver is not database-backed — "not tracked", not zero. */
    queued: number | null;
    failed: number | null;
    driver: string;
    recent_failures: Array<{ id: number; queue: string; failed_at: string; exception: string }>;
  };
  cache: { store: string; writable: boolean; error?: string };
  databases: {
    checked: number;
    reachable: number;
    unreachable: Array<{ tenant_id: string; name: string; error: string }>;
  };
  /** Null under single-database tenancy, where drift is structurally impossible. */
  migrations: {
    expected_count: number;
    checked: number;
    behind: Array<{ tenant_id: string; name: string; missing: string[] | null; error: string | null }>;
  } | null;
}

function authHeaders(): Record<string, string> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return { Accept: 'application/json', Authorization: `Bearer ${session.token}` };
}

async function apiGet<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    { ...init, headers: authHeaders() },
    { label: `admin GET ${path}` },
  );

  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data as T;
}

export function fetchPlatformOverview(fresh = false): Promise<PlatformOverview> {
  return apiGet<PlatformOverview>(`/platform/admin/metrics/overview${fresh ? '?fresh=1' : ''}`);
}

export function fetchTenantBreakdown(days = 30, fresh = false): Promise<TenantBreakdown> {
  const params = new URLSearchParams({ days: String(days) });
  if (fresh) params.set('fresh', '1');
  return apiGet<TenantBreakdown>(`/platform/admin/metrics/tenants?${params.toString()}`);
}

export function fetchSystemHealth(): Promise<HealthSnapshot> {
  return apiGet<HealthSnapshot>('/platform/admin/metrics/health');
}

export function searchPlatform(query: string, signal?: AbortSignal): Promise<SearchResults> {
  return apiGet<SearchResults>(`/platform/admin/search?q=${encodeURIComponent(query)}`, { signal });
}
