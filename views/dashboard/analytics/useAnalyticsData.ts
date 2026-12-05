import { useEffect, useMemo, useState } from 'react';
import { type Analytics } from '../../../data/mockDashboardData';
import { bucketOrdersByMerchantHour } from './ordersByHour';
import {
  fetchAnalyticsRaw,
  buildAnalytics,
  buildDerived,
  fetchAnalyticsOverviewWithDeltas,
  fetchSlaMetrics,
  fetchDriverPerformance,
  fetchDispatchMetrics,
  fetchRefundMetrics,
  resolveAnalyticsRange,
  type RawAnalytics,
  type AnalyticsDerived,
  type AnalyticsOverview,
  type SlaMetrics,
  type DriverPerformance,
  type DispatchMetrics,
  type RefundMetrics,
} from '../../../services/analytics';

/** Single-snapshot raw data fetch + client-side date-filtered analytics build. */
export function useAnalyticsRaw(dateFrom: string, dateTo: string) {
  const [rawData, setRawData] = useState<RawAnalytics | null>(null);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(true);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setIsLoadingAnalytics(true);
    setAnalyticsError(null);
    fetchAnalyticsRaw()
      .then((raw) => { if (!cancelled) setRawData(raw); })
      .catch((err) => { if (!cancelled) setAnalyticsError(err instanceof Error ? err.message : 'Failed to load analytics'); })
      .finally(() => { if (!cancelled) setIsLoadingAnalytics(false); });
    return () => { cancelled = true; };
    // Fetched once per mount — the date range re-derives client-side from the
    // same snapshot, so it must not appear in the deps.
  }, []);

  /** Empty analytics shape used during loading / error / pre-data states. */
  const emptyAnalytics: Analytics = useMemo(() => ({
    overview: { totalOrders: 0, totalRevenue: 0, activeDeliveries: 0, completedToday: 0, averageDeliveryTime: 0, customerSatisfaction: 0 },
    ordersByHour: Array.from({ length: 24 }, (_, hour) => ({ hour, orders: 0 })),
    ordersByDay: [],
    ordersByStatus: [
      { status: 'Delivered', count: 0, percentage: 0 },
      { status: 'In transit', count: 0, percentage: 0 },
      { status: 'Pending', count: 0, percentage: 0 },
      { status: 'Cancelled', count: 0, percentage: 0 },
    ],
    topDrivers: [],
    revenueByDay: [],
    popularItems: [],
  }), []);

  const analyticsData: Analytics = useMemo(() => {
    if (!rawData) return emptyAnalytics;
    const built = buildAnalytics(rawData, dateFrom, dateTo);
    // Same range filter as buildAnalytics, but hours read on the merchant clock.
    const fromMs = new Date(`${dateFrom}T00:00:00`).getTime();
    const toMs = new Date(`${dateTo}T23:59:59`).getTime();
    const inRange = rawData.orders
      .map((o) => o.created_at)
      .filter((c) => { const t = new Date(c).getTime(); return t >= fromMs && t <= toMs; });
    return { ...built, ordersByHour: bucketOrdersByMerchantHour(inRange) };
  }, [rawData, dateFrom, dateTo, emptyAnalytics]);

  const derived: AnalyticsDerived | null = useMemo(() => {
    if (!rawData) return null;
    return buildDerived(rawData, analyticsData);
  }, [rawData, analyticsData]);

  return { rawData, isLoadingAnalytics, analyticsError, analyticsData, derived };
}

/** Backend analytics endpoints (range-aware, fetched per date-range change).
 *  done 2026-05-18 — overview deltas, SLA, driver perf, dispatch, refunds wired to backend.
 *  Each endpoint loads/errors independently so one failure doesn't blow up the page. */
export function useAnalyticsEndpoints(dateFrom: string, dateTo: string) {
  const [overviewData, setOverviewData] = useState<AnalyticsOverview | null>(null);
  const [slaData, setSlaData] = useState<SlaMetrics | null>(null);
  const [driverPerfData, setDriverPerfData] = useState<DriverPerformance[] | null>(null);
  const [dispatchData, setDispatchData] = useState<DispatchMetrics | null>(null);
  const [refundsData, setRefundsData] = useState<RefundMetrics | null>(null);

  const [overviewLoading, setOverviewLoading] = useState(false);
  const [slaLoading, setSlaLoading] = useState(false);
  const [driverPerfLoading, setDriverPerfLoading] = useState(false);
  const [dispatchLoading, setDispatchLoading] = useState(false);
  const [refundsLoading, setRefundsLoading] = useState(false);

  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [slaError, setSlaError] = useState<string | null>(null);
  const [driverPerfError, setDriverPerfError] = useState<string | null>(null);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [refundsError, setRefundsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const { range, custom } = resolveAnalyticsRange(dateFrom, dateTo);

    setOverviewLoading(true); setOverviewError(null);
    fetchAnalyticsOverviewWithDeltas(range, custom)
      .then((d) => { if (!cancelled) setOverviewData(d); })
      .catch((err) => { if (!cancelled) { setOverviewError(err instanceof Error ? err.message : 'Failed'); setOverviewData(null); } })
      .finally(() => { if (!cancelled) setOverviewLoading(false); });

    setSlaLoading(true); setSlaError(null);
    fetchSlaMetrics(range, custom)
      .then((d) => { if (!cancelled) setSlaData(d); })
      .catch((err) => { if (!cancelled) { setSlaError(err instanceof Error ? err.message : 'Failed'); setSlaData(null); } })
      .finally(() => { if (!cancelled) setSlaLoading(false); });

    setDriverPerfLoading(true); setDriverPerfError(null);
    fetchDriverPerformance(range, custom)
      // Coerce to array — the endpoint occasionally returns an object envelope
      // (e.g. `{ drivers: [...] }`) instead of the plain array the type promises.
      // Without this guard, downstream `for (const row of driverPerfData)` calls
      // throw "X is not iterable" and crash the entire Analytics page.
      .then((d) => { if (!cancelled) setDriverPerfData(Array.isArray(d) ? d : []); })
      .catch((err) => { if (!cancelled) { setDriverPerfError(err instanceof Error ? err.message : 'Failed'); setDriverPerfData(null); } })
      .finally(() => { if (!cancelled) setDriverPerfLoading(false); });

    setDispatchLoading(true); setDispatchError(null);
    fetchDispatchMetrics(range, custom)
      .then((d) => { if (!cancelled) setDispatchData(d); })
      .catch((err) => { if (!cancelled) { setDispatchError(err instanceof Error ? err.message : 'Failed'); setDispatchData(null); } })
      .finally(() => { if (!cancelled) setDispatchLoading(false); });

    setRefundsLoading(true); setRefundsError(null);
    fetchRefundMetrics(range, custom)
      .then((d) => { if (!cancelled) setRefundsData(d); })
      .catch((err) => { if (!cancelled) { setRefundsError(err instanceof Error ? err.message : 'Failed'); setRefundsData(null); } })
      .finally(() => { if (!cancelled) setRefundsLoading(false); });

    return () => { cancelled = true; };
  }, [dateFrom, dateTo]);

  return {
    overviewData, slaData, driverPerfData, dispatchData, refundsData,
    overviewLoading, slaLoading, driverPerfLoading, dispatchLoading, refundsLoading,
    overviewError, slaError, driverPerfError, dispatchError, refundsError,
  };
}
