import { useMemo } from 'react';
import { apiDriverToLocal, formatDelta, formatMinutes } from './helpers';
import type {
  AnalyticsOverview, DispatchMetrics, DriverPerformance, RawAnalytics, RefundMetrics, SlaMetrics, AnalyticsDerived,
} from '../../../services/analytics';
import type { Analytics, Driver } from '../../../data/mockDashboardData';
import type { DriverExtendedMetrics } from './types';

/** Derived display values shared across sections — extracted so the main
 *  component stays focused on state + composition rather than data shaping. */
export function useDerivedMetrics(
  rawData: RawAnalytics | null,
  analyticsData: Analytics,
  derived: AnalyticsDerived | null,
  overviewData: AnalyticsOverview | null,
  slaData: SlaMetrics | null,
  driverPerfData: DriverPerformance[] | null,
  dispatchData: DispatchMetrics | null,
  refundsData: RefundMetrics | null,
) {
  /** Drivers as local-shape array, converted once from raw API data. */
  const drivers: Driver[] = useMemo(() => (rawData?.drivers ?? []).map(apiDriverToLocal), [rawData]);

  /** done 2026-05-18 — period-over-period deltas sourced from
   *  /platform/merchant/analytics/overview `delta` block. Render with sign + colour. */
  const changes = useMemo(() => {
    // The API reports "+100%" when the prior window was empty — a growth claim
    // with nothing to compare against. Show "New" instead (it also sends the
    // prior figure as `prior_value`, which the typed shape does not list).
    const deltaOf = (d: { value: number; percent_change: number } | undefined) => {
      const prior = (d as { prior_value?: number | null } | undefined)?.prior_value;
      if (d && prior === 0 && Number(d.value) > 0) return { text: 'New', positive: true };
      return formatDelta(d?.percent_change ?? null);
    };
    const orderDelta = deltaOf(overviewData?.delta?.orders_count);
    const revenueDelta = deltaOf(overviewData?.delta?.revenue_cents);
    const deliveryDelta = deltaOf(overviewData?.delta?.avg_delivery_minutes);
    // For delivery time, a *decrease* (faster) is positive — invert the colour but keep the arrow.
    const deliveryDeltaDisplay = {
      text: deliveryDelta.text,
      positive: deliveryDelta.text === '-' || deliveryDelta.text === '0%' || deliveryDelta.text === 'New' ? true : !deliveryDelta.positive,
    };
    const satisfactionDelta = deltaOf(overviewData?.delta?.avg_satisfaction);
    return {
      orderChange: orderDelta.text,
      orderPositive: orderDelta.positive,
      revenueChange: revenueDelta.text,
      revenuePositive: revenueDelta.positive,
      deliveryChange: deliveryDeltaDisplay.text,
      deliveryPositive: deliveryDeltaDisplay.positive,
      satisfactionChange: satisfactionDelta.text,
      satisfactionPositive: satisfactionDelta.positive,
    };
  }, [overviewData]);

  /** done 2026-05-18 — SLA metrics from /platform/merchant/analytics/sla.
   *  Null values render as "—" everywhere (never coerced to 0). */
  const slaDisplay = useMemo(() => ({
    onTime: slaData?.on_time_rate != null ? `${Math.round(slaData.on_time_rate)}%` : '-',
    response: slaData?.avg_first_response_minutes != null ? `${Math.round(slaData.avg_first_response_minutes)} min` : '-',
    breached: slaData?.breached_orders ?? null,
  }), [slaData]);

  /** Per-driver average delivery time (minutes). Sourced from the range-scoped
   *  driver-performance endpoint's picked_up→delivered figure — NOT an
   *  (updated_at − created_at) proxy over the unfiltered snapshot, which
   *  inflated on any later touch (tip/refund/note) and included pre-pickup
   *  queue time, and ignored the selected date range. */
  const driverAvgTimes = useMemo(() => {
    const map: Record<string, number> = {};
    for (const perf of driverPerfData ?? []) {
      if (perf.avg_minutes_per_delivery != null) {
        map[String(perf.driver_id)] = Math.round(perf.avg_minutes_per_delivery);
      }
    }
    return map;
  }, [driverPerfData]);

  /** Per-driver extended metrics — done 2026-05-18, sourced from
   *  /platform/merchant/analytics/drivers. Honest nulls: when the backend
   *  returns null (e.g. driver has no location pings in window), we render "—"
   *  rather than coercing to 0 — that would be misleading.
   *
   *  `failed` (cancelled count) now comes from the range-scoped driver-
   *  performance endpoint too, so it doesn't mix all-time cancellations into a
   *  range-scoped table. */
  const driverExtendedMetrics = useMemo(() => {
    const map: Record<string, DriverExtendedMetrics> = {};
    const perfById = new Map<string, DriverPerformance>();
    for (const row of driverPerfData ?? []) {
      perfById.set(String(row.driver_id), row);
    }
    drivers.forEach((d) => {
      const perf = perfById.get(d.id);
      const onlineMin = perf?.online_minutes ?? null;
      const activeMin = perf?.active_minutes ?? null;
      const idleMin = perf?.idle_minutes ?? null;
      map[d.id] = {
        rejected: perf?.deliveries_rejected ?? null,
        failed: perf?.cancelled_deliveries ?? 0,
        lateDeliveries: perf?.late_deliveries ?? null,
        onlineTime: formatMinutes(onlineMin),
        activeTime: formatMinutes(activeMin),
        idleTime: formatMinutes(idleMin),
        deliveriesPerHour: perf?.deliveries_per_hour ?? null,
        // Utilization is ACTIVE ÷ ONLINE (share of online time actually working).
        // The old online ÷ (online + idle) was mathematically floored at 50%
        // (idle = online − active, so the denominator is 2·online − active) and
        // always overstated true utilization.
        utilization: (onlineMin != null && activeMin != null && onlineMin > 0)
          ? Math.round((activeMin / onlineMin) * 100)
          : null,
      };
    });
    return map;
  }, [drivers, driverPerfData]);

  /* ── Driver Metrics Data (from real API) ── */
  const driverMetricsData = useMemo(() => {
    const totalDrivers = drivers.length;
    const activeDrivers = derived ? derived.statusCounts.online + derived.statusCounts.available + derived.statusCounts.busy : 0;
    const utilization = derived?.fleetUtilization ?? 0;
    const ordersPerDriver = derived?.ordersPerDriver ?? 0;
    /** done 2026-05-18 — avg idle time now sourced from
     *  /platform/merchant/analytics/drivers (per-driver `idle_minutes`).
     *  Honest null: when no driver in the fleet has idle data, render "—". */
    const idleSamples = (driverPerfData ?? [])
      .map(d => d.idle_minutes)
      .filter((v): v is number => v != null && isFinite(v));
    const avgIdleMinutes: number | null = idleSamples.length > 0
      ? Math.round(idleSamples.reduce((s, v) => s + v, 0) / idleSamples.length)
      : null;
    const avgAcceptanceRate = derived?.fleetAvgAcceptance ?? 0;
    return { totalDrivers, activeDrivers, utilization, ordersPerDriver, avgIdleMinutes, avgAcceptanceRate };
  }, [drivers, derived, driverPerfData]);

  /** done 2026-05-18 — dispatch metrics from /platform/merchant/analytics/dispatch.
   *  Auto/manual split rendered as a donut + percentage label downstream. */
  const dispatchMetricsData = useMemo(() => {
    const auto = dispatchData?.auto_count ?? 0;
    const manual = dispatchData?.manual_count ?? 0;
    const total = auto + manual;
    const autoPct = total > 0 ? Math.round((auto / total) * 100) : 0;
    const manualPct = total > 0 ? 100 - autoPct : 0;
    const avgAssignSec = dispatchData?.avg_assignment_seconds ?? null;
    // Render assign time in minutes when >= 60s, otherwise seconds. Null → "—".
    const avgAssignDisplay = avgAssignSec == null
      ? '-'
      : avgAssignSec >= 60
        ? `${(avgAssignSec / 60).toFixed(1)} min`
        : `${Math.round(avgAssignSec)} sec`;
    const reassignmentPct = dispatchData?.reassignment_rate != null
      ? Math.round(dispatchData.reassignment_rate)
      : null;
    const firstAttemptPct = dispatchData?.first_attempt_rate != null
      ? Math.round(dispatchData.first_attempt_rate)
      : null;
    // Reassignment count is the backend's raw decline count — NOT rate × total
    // dispatches. The rate's denominator is OFFERED orders, so multiplying by
    // ALL dispatches (auto + manual, including never-offered ones) inflated it.
    const reassignments = dispatchData?.reassignment_count ?? 0;
    return {
      autoDispatches: auto,
      manualDispatches: manual,
      totalDispatches: total > 0 ? total : analyticsData.overview.totalOrders,
      autoDispatchPct: autoPct,
      manualDispatchPct: manualPct,
      avgAssignTime: avgAssignDisplay,
      avgAssignSeconds: avgAssignSec,
      reassignments,
      reassignmentRate: reassignmentPct,
      firstAttemptRate: firstAttemptPct,
    };
  }, [dispatchData, analyticsData]);

  /* ── Customer Metrics Data ── */
  const customerMetricsData = useMemo(() => {
    const stats = rawData?.customerStats;
    const totalCustomers = stats?.total ?? 0;
    const repeatCustomers = (stats?.regular ?? 0) + (stats?.vip ?? 0);
    const repeatRate = totalCustomers > 0 ? ((repeatCustomers / totalCustomers) * 100).toFixed(1) : '0';
    const failedDeliveries = analyticsData.ordersByStatus.find(s => s.status === 'Cancelled')?.count ?? 0;
    const failedRate = analyticsData.overview.totalOrders > 0
      ? ((failedDeliveries / analyticsData.overview.totalOrders) * 100).toFixed(1)
      : '0';
    /** done 2026-05-18 — refund metrics from /platform/merchant/analytics/refunds. */
    const refunds = refundsData?.refund_count ?? 0;
    const refundAmount = (refundsData?.total_refunds_cents ?? 0) / 100;
    const refundRate = refundsData?.refund_rate != null
      ? refundsData.refund_rate.toFixed(1)
      : '-';
    const topRefundReasons = refundsData?.top_reasons ?? [];
    return {
      totalCustomers,
      repeatCustomers,
      repeatRate,
      failedDeliveries,
      failedRate,
      refunds,
      refundRate,
      refundAmount,
      topRefundReasons,
    };
  }, [rawData, analyticsData, refundsData]);

  return {
    drivers,
    changes,
    slaDisplay,
    driverAvgTimes,
    driverExtendedMetrics,
    driverMetricsData,
    dispatchMetricsData,
    customerMetricsData,
  };
}
