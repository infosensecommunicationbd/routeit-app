/**
 * Analytics data layer — assembles the `Analytics` shape used by AnalyticsView
 * from real API endpoints. Where an endpoint does not exist, the corresponding
 * metric is returned as null/empty and the caller renders a "—" / empty state.
 *
 * Backend gaps closed 2026-05-18 (5 new endpoints):
 *   - GET /platform/merchant/analytics/overview (now returns period-over-period deltas)
 *   - GET /platform/merchant/analytics/sla
 *   - GET /platform/merchant/analytics/drivers
 *   - GET /platform/merchant/analytics/dispatch
 *   - GET /platform/merchant/analytics/refunds
 *
 * Backend gaps still open:
 *   - Customer satisfaction rating-bucket distribution (only `avg_rating` available)
 *   - Order `late` vs `failed` distinction (only `cancelled` exists)
 *   - Zone / fleet / store server-side filtering
 */

import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import { fetchOrders, type Order as ApiOrder } from './orders';
import { fetchDrivers, fetchDriverStats, type ApiDriver, type ApiDriverStats } from './drivers';
import { fetchCustomerStats, type ApiCustomerStats } from './customers';
import type { Analytics } from '../data/mockDashboardData';
import { isDriverOnline } from './driverStatus';
import { orderRevenueCents, sumOrderRevenueCents } from '../utils/orderRevenue';
import { formatInMerchantTz, getMerchantTimezone } from '../utils/date';

/** Raw data snapshot the builder consumes. */
export interface RawAnalytics {
  orders: ApiOrder[];
  drivers: ApiDriver[];
  driverStats: ApiDriverStats | null;
  customerStats: ApiCustomerStats | null;
}

/** Fetch all raw data needed for Analytics. Paginates orders + drivers to
 *  cover the full dataset (capped at 10 pages x 100 = 1000 rows each).
 *
 *  Each source is independently caught — one failing endpoint (or missing
 *  backing route) never fails the whole analytics page. Missing data renders
 *  as empty state in the UI. */
export async function fetchAnalyticsRaw(): Promise<RawAnalytics> {
  const [orders, drivers, driverStatsRes, customerStatsRes] = await Promise.all([
    fetchAllPages<ApiOrder>((page) =>
      fetchOrders({ page, per_page: 100, sort_by: 'created_at', sort_dir: 'desc' }).then(r => ({
        data: r.orders,
        last_page: r.pagination?.last_page ?? 1,
      })),
      // Cover up to 5000 orders for the client-computed charts (was 1000); the
      // authoritative KPI values still come from the server overview endpoint.
      50,
      'orders',
    ).catch((err) => {
      console.warn('[analytics] orders fetch failed:', err);
      return [] as ApiOrder[];
    }),
    fetchAllPages<ApiDriver>((page) =>
      fetchDrivers({ page, per_page: 100 }).then(r => ({
        data: r.drivers,
        last_page: r.pagination?.last_page ?? 1,
      })),
    ).catch((err) => {
      console.warn('[analytics] drivers fetch failed:', err);
      return [] as ApiDriver[];
    }),
    fetchDriverStats().then(r => r.stats).catch((err) => {
      console.warn('[analytics] driver stats fetch failed:', err);
      return null;
    }),
    fetchCustomerStats().then(r => r.stats).catch((err) => {
      console.warn('[analytics] customer stats fetch failed:', err);
      return null;
    }),
  ]);
  return { orders, drivers, driverStats: driverStatsRes, customerStats: customerStatsRes };
}

/** Generic paginator — stops when last_page reached or cap hit. Warns (rather
 *  than silently truncating) when the dataset exceeds the cap so a large-tenant
 *  understatement in the client-computed charts is at least diagnosable — the
 *  headline KPI values come from the server overview endpoint, which sees the
 *  full dataset regardless. */
async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<{ data: T[]; last_page: number }>,
  maxPages = 10,
  label = 'dataset',
): Promise<T[]> {
  const first = await fetchPage(1);
  if (first.last_page > maxPages) {
    console.warn(`[analytics] ${label} truncated: ${first.last_page} pages available, capped at ${maxPages}. Client-computed charts/counts may understate for this range.`);
  }
  const pages = Math.min(first.last_page, maxPages);
  if (pages <= 1) return first.data;
  const rest = await Promise.all(
    Array.from({ length: pages - 1 }, (_, i) => fetchPage(i + 2).then(r => r.data).catch(() => [] as T[])),
  );
  return [...first.data, ...rest.flat()];
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Local calendar day (YYYY-MM-DD). The analytics range filter uses local-time
 *  bounds, so every day bucket (orders-by-day AND revenue-by-day) must key on
 *  the local date, not a UTC prefix — otherwise an order near midnight lands in
 *  the wrong bar for non-UTC users. Shared by buildAnalytics + buildTimeBuckets. */
const localDateStr = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Build an Analytics-shaped object from real data, filtered by date range.
 *  `dateFrom` / `dateTo` are inclusive YYYY-MM-DD strings. */
export function buildAnalytics(
  raw: RawAnalytics,
  dateFrom: string,
  dateTo: string,
): Analytics {
  const fromMs = new Date(dateFrom + 'T00:00:00').getTime();
  const toMs = new Date(dateTo + 'T23:59:59').getTime();

  const orders = raw.orders.filter(o => {
    const t = new Date(o.created_at).getTime();
    return t >= fromMs && t <= toMs;
  });

  // A voided order never collected money — exclude it from revenue so a
  // cancellation spike can't read as revenue growth (mirrors the authoritative
  // backend AnalyticsService::overviewMetrics fix).
  const isVoided = (status: string) => status === 'cancelled' || status === 'failed';

  /* -- Overview -- */
  const totalOrders = orders.length;
  // Revenue = delivered orders net of refunds (single rule: utils/orderRevenue.ts).
  const totalRevenue = sumOrderRevenueCents(orders) / 100;
  const activeDeliveries = orders.filter(o => o.status === 'assigned' || o.status === 'in_transit').length;
  // "Today" is the merchant's calendar day, judged on when the order was
  // delivered (falling back to created_at for rows without a stamp).
  const tz = getMerchantTimezone();
  const merchantDay = (v: string) => formatInMerchantTz(v, { year: 'numeric', month: '2-digit', day: '2-digit' }, tz);
  const todayKey = merchantDay(new Date().toISOString());
  const completedToday = orders.filter(o => o.status === 'delivered' && merchantDay(o.delivered_at ?? o.created_at) === todayKey).length;

  // Avg delivery time (minutes) — from delivery_time field when present,
  // fallback to (updated_at - created_at) on delivered orders.
  const durations: number[] = [];
  for (const o of orders) {
    if (o.status !== 'delivered') continue;
    const dt = new Date(o.updated_at).getTime() - new Date(o.created_at).getTime();
    if (dt > 0 && dt < 24 * 60 * 60 * 1000) durations.push(dt / 60000);
  }
  const averageDeliveryTime = durations.length
    ? +(durations.reduce((s, v) => s + v, 0) / durations.length).toFixed(1)
    : 0;

  const customerSatisfaction = raw.customerStats?.avg_rating ?? raw.driverStats?.avg_rating ?? 0;

  // Distinct registered customers who ordered in this range (voided orders
  // excluded) — the correct denominator for period revenue-per-customer.
  const periodCustomers = new Set(
    orders.filter(o => !isVoided(o.status) && o.customer_id != null).map(o => o.customer_id as number),
  ).size;

  /* -- Orders by hour (0..23) -- */
  const ordersByHour = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    orders: orders.filter(o => new Date(o.created_at).getHours() === hour).length,
  }));

  /* -- Orders by day — adapts label granularity to range length -- */
  const dayMs = 24 * 60 * 60 * 1000;
  const rangeDays = Math.max(1, Math.round((toMs - fromMs) / dayMs) + 1);
  const ordersByDay = buildTimeBuckets(orders, fromMs, toMs, rangeDays);

  /* -- Order status breakdown -- */
  // Every backend status must land in a bucket so statusTotal === totalOrders:
  // picked_up is in-transit, and failed is folded into the Cancelled bucket
  // (both are voided/off-track terminal states) so real failures surface here.
  const statusBuckets: Record<string, number> = { Delivered: 0, 'In transit': 0, Pending: 0, Cancelled: 0 };
  for (const o of orders) {
    if (o.status === 'delivered') statusBuckets.Delivered++;
    else if (o.status === 'in_transit' || o.status === 'assigned' || o.status === 'picked_up') statusBuckets['In transit']++;
    else if (o.status === 'pending') statusBuckets.Pending++;
    else if (o.status === 'cancelled' || o.status === 'failed') statusBuckets.Cancelled++;
  }
  const statusTotal = Object.values(statusBuckets).reduce((s, v) => s + v, 0) || 1;
  const ordersByStatus: Analytics['ordersByStatus'] = Object.entries(statusBuckets).map(([status, count]) => ({
    status,
    count,
    percentage: +((count / statusTotal) * 100).toFixed(1),
  }));

  /* -- Top drivers — rank by completed_deliveries (in-range completed orders per driver) -- */
  const driverDeliveryCounts = new Map<string, number>();
  for (const o of orders) {
    if (o.status !== 'delivered' || !o.driver) continue;
    const id = String(o.driver.id);
    driverDeliveryCounts.set(id, (driverDeliveryCounts.get(id) ?? 0) + 1);
  }
  const topDrivers: Analytics['topDrivers'] = raw.drivers
    .map(d => ({
      id: String(d.id),
      name: d.name,
      deliveries: driverDeliveryCounts.get(String(d.id)) ?? 0,
      rating: Number(d.rating) || 0,
    }))
    .sort((a, b) => b.deliveries - a.deliveries || b.rating - a.rating)
    .slice(0, 8);

  /* -- Revenue by day -- */
  // Bucket by LOCAL calendar day (matching the local-time range filter) and
  // keep cents precision, excluding voided orders. The old code keyed buckets
  // by the UTC date prefix of created_at, so for non-UTC users an order near
  // midnight landed in the wrong bar (or none), and rounding each day to whole
  // dollars made the chart total drift from the Revenue KPI.
  const revByLocalDay = new Map<string, number>();
  for (const o of orders) {
    const cents = orderRevenueCents(o);
    if (cents === 0) continue;
    const key = localDateStr(new Date(o.created_at));
    revByLocalDay.set(key, (revByLocalDay.get(key) ?? 0) + cents / 100);
  }
  const revenueByDay: Analytics['revenueByDay'] = [];
  for (let t = fromMs; t <= toMs; t += dayMs) {
    const dateStr = localDateStr(new Date(t));
    revenueByDay.push({ date: dateStr, amount: Math.round((revByLocalDay.get(dateStr) ?? 0) * 100) / 100 });
  }

  /* -- Popular items — aggregate from order.items[] -- */
  const itemAgg = new Map<string, { orders: number; revenue: number }>();
  for (const o of orders) {
    for (const item of o.items || []) {
      const key = item.name || 'Unknown';
      const cur = itemAgg.get(key) ?? { orders: 0, revenue: 0 };
      cur.orders += item.quantity || 1;
      cur.revenue += (item.price || 0) * (item.quantity || 1);
      itemAgg.set(key, cur);
    }
  }
  const popularItems: Analytics['popularItems'] = Array.from(itemAgg.entries())
    .map(([name, { orders, revenue }]) => ({ name, orders, revenue: Math.round(revenue * 100) / 100 }))
    .sort((a, b) => b.orders - a.orders)
    .slice(0, 8);

  return {
    overview: {
      totalOrders,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      activeDeliveries,
      completedToday,
      averageDeliveryTime,
      customerSatisfaction: Number(customerSatisfaction) || 0,
      periodCustomers,
    },
    ordersByHour,
    ordersByDay,
    ordersByStatus,
    topDrivers,
    revenueByDay,
    popularItems,
  };
}

/** Build day/week/month buckets depending on the range span. */
function buildTimeBuckets(
  orders: ApiOrder[],
  fromMs: number,
  toMs: number,
  rangeDays: number,
): Analytics['ordersByDay'] {
  const dayMs = 24 * 60 * 60 * 1000;
  const buckets: Analytics['ordersByDay'] = [];

  if (rangeDays <= 14) {
    for (let t = fromMs; t <= toMs; t += dayMs) {
      const date = new Date(t);
      // Key by the LOCAL day (matching revenueByDay + the local-time range
      // filter) — the old UTC date prefix put non-UTC users' near-midnight
      // orders in the wrong bar, so this series drifted from revenueByDay.
      const dayKey = localDateStr(date);
      const dayLabel = DAY_NAMES[date.getDay()];
      const inBucket = orders.filter(o => localDateStr(new Date(o.created_at)) === dayKey);
      const ordersCount = inBucket.length;
      const failed = inBucket.filter(o => o.status === 'cancelled' || o.status === 'failed').length;
      const delivered = inBucket.filter(o => o.status === 'delivered').length;
      buckets.push({
        day: dayLabel,
        orders: ordersCount,
        avgDeliveryTime: 0, // TODO: compute per-day avg from delivered orders' durations
        lateDeliveries: 0,  // TODO: no `late` status in order schema — needs backend field
        failedDeliveries: failed,
        deliveredDeliveries: delivered,
      });
    }
  } else if (rangeDays <= 90) {
    const bucketCount = Math.min(Math.ceil(rangeDays / 7), 13);
    const bucketSpan = Math.ceil(rangeDays / bucketCount) * dayMs;
    for (let i = 0; i < bucketCount; i++) {
      const start = fromMs + i * bucketSpan;
      const end = Math.min(fromMs + (i + 1) * bucketSpan, toMs + 1);
      const inBucket = orders.filter(o => {
        const t = new Date(o.created_at).getTime();
        return t >= start && t < end;
      });
      const failed = inBucket.filter(o => o.status === 'cancelled' || o.status === 'failed').length;
      const delivered = inBucket.filter(o => o.status === 'delivered').length;
      buckets.push({
        day: `Wk ${i + 1}`,
        orders: inBucket.length,
        avgDeliveryTime: 0,
        lateDeliveries: 0,
        failedDeliveries: failed,
        deliveredDeliveries: delivered,
      });
    }
  } else {
    const bucketCount = Math.min(Math.ceil(rangeDays / 30), 12);
    const bucketSpan = Math.ceil(rangeDays / bucketCount) * dayMs;
    for (let i = 0; i < bucketCount; i++) {
      const start = fromMs + i * bucketSpan;
      const end = Math.min(fromMs + (i + 1) * bucketSpan, toMs + 1);
      const inBucket = orders.filter(o => {
        const t = new Date(o.created_at).getTime();
        return t >= start && t < end;
      });
      const failed = inBucket.filter(o => o.status === 'cancelled' || o.status === 'failed').length;
      const delivered = inBucket.filter(o => o.status === 'delivered').length;
      buckets.push({
        day: `Mo ${i + 1}`,
        orders: inBucket.length,
        avgDeliveryTime: 0,
        lateDeliveries: 0,
        failedDeliveries: failed,
        deliveredDeliveries: delivered,
      });
    }
  }
  return buckets;
}

/** Derived metrics for the tabs beyond the base Analytics shape. */
export interface AnalyticsDerived {
  // Drivers tab
  fleetAvgRating: number;
  fleetAvgOnTime: number;
  fleetAvgAcceptance: number;
  needsAttentionCount: number;
  onlineCount: number;
  statusCounts: { online: number; available: number; busy: number; idle: number; offline: number };
  vehicleTypeCounts: Record<string, number>;
  // Driver metrics
  fleetUtilization: number;       // (online + busy) / total
  ordersPerDriver: number;
  avgIdleMinutes: number | null;  // deprecated — consumers should call fetchDriverPerformance() instead
  topPerformer: { id: string; name: string; rating: number } | null;
}

export function buildDerived(raw: RawAnalytics, analytics: Analytics): AnalyticsDerived {
  const drivers = raw.drivers;
  const stats = raw.driverStats;
  const total = drivers.length || 1;

  const fleetAvgRating = stats?.avg_rating
    ?? drivers.reduce((s, d) => s + Number(d.rating || 0), 0) / total;
  const fleetAvgOnTime = stats?.avg_on_time
    ?? drivers.reduce((s, d) => s + Number(d.on_time_rate || 0), 0) / total;
  const fleetAvgAcceptance = stats?.avg_acceptance
    ?? drivers.reduce((s, d) => s + Number(d.acceptance_rate || 0), 0) / total;

  const needsAttentionCount = drivers.filter(
    d => d.on_time_rate < 85 || d.acceptance_rate < 80 || d.rating < 4.0,
  ).length;

  const statusCounts = {
    online: stats?.online ?? drivers.filter(d => isDriverOnline(d.status)).length,
    available: stats?.available ?? drivers.filter(d => d.status === 'available').length,
    busy: stats?.busy ?? drivers.filter(d => d.status === 'busy').length,
    idle: stats?.idle ?? drivers.filter(d => d.status === 'idle').length,
    offline: stats?.offline ?? drivers.filter(d => d.status === 'offline').length,
  };
  const onlineCount = statusCounts.online + statusCounts.available + statusCounts.busy;

  const vehicleTypeCounts: Record<string, number> = {};
  for (const d of drivers) {
    const t = d.vehicle?.type || 'other';
    vehicleTypeCounts[t] = (vehicleTypeCounts[t] ?? 0) + 1;
  }

  const fleetUtilization = Math.round(((statusCounts.online + statusCounts.busy) / total) * 100);
  // Divide by ACTIVE drivers (online + available + busy) to match the card's
  // "avg across active drivers" label, and guard zero explicitly — the old
  // `drivers.length || 1` denominator both divided by the whole roster and,
  // with no drivers, silently rendered the raw order count as a per-driver avg.
  const ordersPerDriver = onlineCount > 0 ? Math.round(analytics.overview.totalOrders / onlineCount) : 0;

  const topPerformer = drivers.length
    ? (() => {
        const t = [...drivers].sort((a, b) => Number(b.rating) - Number(a.rating))[0];
        return { id: String(t.id), name: t.name, rating: Number(t.rating) || 0 };
      })()
    : null;

  return {
    fleetAvgRating: Math.round(fleetAvgRating * 10) / 10,
    fleetAvgOnTime: Math.round(fleetAvgOnTime),
    fleetAvgAcceptance: Math.round(fleetAvgAcceptance),
    needsAttentionCount,
    onlineCount,
    statusCounts,
    vehicleTypeCounts,
    fleetUtilization,
    ordersPerDriver,
    avgIdleMinutes: null, // done 2026-05-18 — real per-driver idle time now lives in fetchDriverPerformance()
    topPerformer,
  };
}

/* ══════════════════════════════════════════════════════════════
   Backend analytics endpoints (auth:sanctum + merchant role)
   Base path /api/platform/merchant/analytics/*
   All accept range=7d|30d|90d|custom plus from/to ISO dates when custom.
   ══════════════════════════════════════════════════════════════ */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

export type AnalyticsDateRange = '7d' | '30d' | '90d' | 'custom';

export interface AnalyticsCustomRange {
  from: string; // ISO date (YYYY-MM-DD)
  to: string;   // ISO date (YYYY-MM-DD)
}

interface AnalyticsDelta {
  value: number;
  percent_change: number;
}

export interface AnalyticsOverview {
  orders_count: number;
  revenue_cents: number;
  avg_delivery_minutes: number | null;
  avg_satisfaction: number | null;
  delta: {
    orders_count: AnalyticsDelta;
    revenue_cents: AnalyticsDelta;
    avg_delivery_minutes: AnalyticsDelta;
    avg_satisfaction: AnalyticsDelta;
  };
}

export interface SlaMetrics {
  on_time_rate: number | null;
  avg_first_response_minutes: number | null;
  breached_orders: number;
}

export interface DriverPerformance {
  driver_id: number | string;
  driver_name: string;
  deliveries_completed: number;
  deliveries_rejected: number | null;
  /** Range-scoped cancelled/failed count for this driver (same window as every
   *  sibling field), so the Failed cell doesn't mix in all-time cancellations. */
  cancelled_deliveries: number;
  late_deliveries: number | null;
  on_time_rate: number | null;
  avg_minutes_per_delivery: number | null;
  /** Null when the driver had no location pings in window (honest null — do NOT coerce to 0). */
  online_minutes: number | null;
  active_minutes: number | null;
  idle_minutes: number | null;
  deliveries_per_hour: number | null;
  rating: number | null;
}

export interface DispatchMetrics {
  auto_count: number;
  manual_count: number;
  avg_assignment_seconds: number | null;
  reassignment_rate: number | null;
  /** Raw count of decline/reassignment events in the window — use this
   *  directly rather than deriving rate × total dispatches (the rate's
   *  denominator is OFFERED orders, so that product inflated the count). */
  reassignment_count: number;
  first_attempt_rate: number | null;
}

export interface RefundReason {
  reason: string;
  count: number;
}

export interface RefundMetrics {
  refund_count: number;
  total_refunds_cents: number;
  refund_rate: number | null;
  top_reasons: RefundReason[];
}

function getAnalyticsSession(): { token: string; tenantId?: string; tenantDomain?: string } {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return { token: session.token, tenantId: session.tenant?.id, tenantDomain: session.tenant?.domain };
}

async function analyticsGet<T>(path: string, params: URLSearchParams): Promise<T> {
  const { token, tenantId, tenantDomain } = getAnalyticsSession();
  if (tenantId && !params.has('tenant_id')) params.set('tenant_id', tenantId);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const qs = params.toString();
  const url = `${API_BASE_URL}${path}${qs ? '?' + qs : ''}`;
  const response = await fetchWithDiagnostics(url, { method: 'GET', headers }, { label: `analytics get ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || payload.data === undefined || payload.data === null) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data;
}

/** Build the common query string for analytics endpoints. `range` is required;
 *  when `range==='custom'`, `custom` must supply ISO from/to dates. */
function buildRangeParams(range: AnalyticsDateRange, custom?: AnalyticsCustomRange): URLSearchParams {
  const params = new URLSearchParams();
  params.set('range', range);
  if (range === 'custom') {
    if (!custom?.from || !custom?.to) {
      throw new Error('Custom range requires from/to ISO dates');
    }
    params.set('from', custom.from);
    params.set('to', custom.to);
  }
  return params;
}

/** Overview KPIs plus period-over-period deltas. */
export async function fetchAnalyticsOverviewWithDeltas(
  range: AnalyticsDateRange,
  custom?: AnalyticsCustomRange,
): Promise<AnalyticsOverview> {
  return analyticsGet<AnalyticsOverview>('/platform/merchant/analytics/overview', buildRangeParams(range, custom));
}

/** SLA: on-time rate, avg first-response minutes, breached order count. */
export async function fetchSlaMetrics(
  range: AnalyticsDateRange,
  custom?: AnalyticsCustomRange,
): Promise<SlaMetrics> {
  return analyticsGet<SlaMetrics>('/platform/merchant/analytics/sla', buildRangeParams(range, custom));
}

/** Per-driver performance breakdown. Fields like `online_minutes` return null
 *  (not 0) when no location pings were recorded in the window — render as "—". */
export async function fetchDriverPerformance(
  range: AnalyticsDateRange,
  custom?: AnalyticsCustomRange,
  driverId?: string | number,
): Promise<DriverPerformance[]> {
  const params = buildRangeParams(range, custom);
  if (driverId !== undefined && driverId !== null && String(driverId).length > 0) {
    params.set('driver_id', String(driverId));
  }
  return analyticsGet<DriverPerformance[]>('/platform/merchant/analytics/drivers', params);
}

/** Dispatch metrics: auto/manual split, avg assign time, reassignment + first-attempt rates. */
export async function fetchDispatchMetrics(
  range: AnalyticsDateRange,
  custom?: AnalyticsCustomRange,
): Promise<DispatchMetrics> {
  return analyticsGet<DispatchMetrics>('/platform/merchant/analytics/dispatch', buildRangeParams(range, custom));
}

/** Refunds: count, total amount (cents), rate, top reasons. */
export async function fetchRefundMetrics(
  range: AnalyticsDateRange,
  custom?: AnalyticsCustomRange,
): Promise<RefundMetrics> {
  return analyticsGet<RefundMetrics>('/platform/merchant/analytics/refunds', buildRangeParams(range, custom));
}

/** Derive the backend `range` param from a from/to YYYY-MM-DD window.
 *  Maps standard 7/30/90 day windows ending today onto the matching preset;
 *  anything else becomes `custom` with explicit from/to. */
export function resolveAnalyticsRange(
  dateFrom: string,
  dateTo: string,
): { range: AnalyticsDateRange; custom?: AnalyticsCustomRange } {
  if (!dateFrom || !dateTo) {
    const today = new Date();
    const back = new Date();
    back.setDate(today.getDate() - 6);
    return {
      range: 'custom',
      custom: {
        from: back.toISOString().split('T')[0],
        to: today.toISOString().split('T')[0],
      },
    };
  }
  const today = new Date().toISOString().split('T')[0];
  const dayMs = 24 * 60 * 60 * 1000;
  const spanDays = Math.round((new Date(dateTo + 'T00:00:00').getTime() - new Date(dateFrom + 'T00:00:00').getTime()) / dayMs) + 1;
  if (dateTo === today) {
    if (spanDays === 7) return { range: '7d' };
    if (spanDays === 30) return { range: '30d' };
    if (spanDays === 90) return { range: '90d' };
  }
  return { range: 'custom', custom: { from: dateFrom, to: dateTo } };
}
