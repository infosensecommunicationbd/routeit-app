import React from 'react';
import { useMemo } from 'react';
import { formatMinutes } from './helpers';
import { formatMoney } from '../../../utils/money';
import type { Kpi } from './components/KpiRow';
import type { Analytics } from '../../../data/mockDashboardData';
import type { AnalyticsOverview } from '../../../services/analytics';

interface Changes {
  orderChange: string; orderPositive: boolean;
  revenueChange: string; revenuePositive: boolean;
  deliveryChange: string; deliveryPositive: boolean;
  satisfactionChange: string; satisfactionPositive: boolean;
}

/** Build the top KPI row config. Extracted so the main component stays slim.
 *
 *  Each KPI's VALUE and its change badge must come from the SAME pipeline, or a
 *  card can show growth where the metric actually fell. Revenue, avg delivery
 *  time and avg rating are therefore read from the server `overviewData`
 *  (full-data, range-scoped, cancelled-excluded) — the same source the deltas
 *  come from — rather than the client `buildAnalytics` snapshot, which is
 *  truncated to 1000 orders, local-tz bucketed, and computed differently. */
export function useKpis(
  analyticsData: Analytics,
  cancelledOrders: number,
  changes: Changes,
  overviewData: AnalyticsOverview | null,
  currency: string,
): Kpi[] {
  return useMemo<Kpi[]>(() => {
    const revenueValue = overviewData ? overviewData.revenue_cents / 100 : analyticsData.overview.totalRevenue;
    const ordersValue = overviewData?.orders_count ?? analyticsData.overview.totalOrders;
    const avgDeliveryMinutes = overviewData?.avg_delivery_minutes ?? analyticsData.overview.averageDeliveryTime;
    const avgRating = overviewData?.avg_satisfaction ?? analyticsData.overview.customerSatisfaction;
    // Real per-day series driving each card's sparkline (revenue, orders,
    // cancelled). Avg delivery time / rating have no per-day series, so those
    // cards carry no sparkline rather than a fabricated one.
    const revenueSpark = analyticsData.revenueByDay.map(d => d.amount);
    const ordersSpark = analyticsData.ordersByDay.map(d => d.orders);
    const cancelledSpark = analyticsData.ordersByDay.map(d => d.failedDeliveries);
    return ([
    {
      label: 'Revenue', value: formatMoney(revenueValue, currency), change: changes.revenueChange, positive: changes.revenuePositive, section: 'overview',
      iconBg: 'bg-[#2548AB]', sparkColor: '#2548AB', spark: revenueSpark,
      icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
    },
    {
      // Total orders paired with the total-orders delta (orderChange). Was
      // "Completed orders" (delivered count) mismatched against this delta.
      label: 'Orders', value: ordersValue.toLocaleString(), change: changes.orderChange, positive: changes.orderPositive, section: 'orders',
      iconBg: 'bg-emerald-500', sparkColor: '#10b981', spark: ordersSpark,
      icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
    },
    {
      // cancelledOrders counts cancelled AND failed orders (both are voided).
      label: 'Cancelled or failed', value: cancelledOrders.toLocaleString(), change: analyticsData.overview.totalOrders > 0 ? `${((cancelledOrders / analyticsData.overview.totalOrders) * 100).toFixed(1)}%` : '-', positive: false, section: 'orders',
      iconBg: 'bg-red-500', sparkColor: '#ef4444', spark: cancelledSpark,
      icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
    },
    {
      label: 'Avg delivery time', value: avgDeliveryMinutes > 0 ? formatMinutes(avgDeliveryMinutes) : '-', change: changes.deliveryChange, positive: changes.deliveryPositive, section: 'orders',
      iconBg: 'bg-amber-500', sparkColor: '#f59e0b',
      icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
    },
    {
      label: 'Avg rating', value: avgRating > 0 ? `${Math.round(avgRating * 10) / 10}/5.0` : '-', change: changes.satisfactionChange, positive: changes.satisfactionPositive, section: 'drivers',
      iconBg: 'bg-violet-500', sparkColor: '#8b5cf6',
      icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>,
    },
    ]);
  }, [analyticsData, cancelledOrders, changes, overviewData, currency]);
}
