import { useCallback } from 'react';
import { downloadCsv } from '../../../utils/exportCsv';
import { formatMoney } from '../../../utils/money';
import type { Analytics, Driver } from '../../../data/mockDashboardData';
import type { DriverPerformance } from '../../../services/analytics';

interface UseAnalyticsExportArgs {
  rangeDays: number;
  dateRangeLabel: string;
  /** Merchant ISO 4217 currency — money columns render with formatMoney(n, currency). */
  currency: string;
  analyticsData: Analytics;
  completedOrders: number;
  cancelledOrders: number;
  changes: { orderChange: string; revenueChange: string; deliveryChange: string };
  filteredDrivers: Driver[];
  driverPerfData: DriverPerformance[] | null;
  dispatchMetricsData: {
    totalDispatches: number;
    autoDispatches: number;
    manualDispatches: number;
    reassignments: number;
    avgAssignTime: string;
  };
  customerMetricsData: {
    totalCustomers: number;
    repeatCustomers: number;
    repeatRate: string;
    failedDeliveries: number;
    refunds: number;
    refundAmount: number;
  };
}

export function useAnalyticsExport(args: UseAnalyticsExportArgs) {
  const {
    rangeDays, dateRangeLabel, currency, analyticsData, completedOrders, cancelledOrders,
    changes, filteredDrivers, driverPerfData,
    dispatchMetricsData, customerMetricsData,
  } = args;

  return useCallback((section: string, _format: string) => {
    const period = dateRangeLabel;
    let headers: string[] = [];
    let rows: (string | number)[][] = [];
    switch (section) {
      case 'overview':
        headers = ['Metric', 'Value', 'Change', 'Period'];
        rows = [
          ['Completed orders', completedOrders, changes.orderChange, period],
          ['Total revenue', formatMoney(analyticsData.overview.totalRevenue, currency), changes.revenueChange, period],
          ['Avg delivery time', `${analyticsData.overview.averageDeliveryTime} min`, changes.deliveryChange, period],
          ['Cancelled orders', cancelledOrders, analyticsData.overview.totalOrders > 0 ? `${((cancelledOrders / analyticsData.overview.totalOrders) * 100).toFixed(1)}%` : '-', period],
          // Per-bucket order counts, kept aligned to the Metric/Value headers.
          ...analyticsData.ordersByDay.map(d => [`Orders (${d.day})`, d.orders, '', period] as (string | number)[]),
        ];
        break;
      case 'drivers': {
        // One export for the merged Drivers tab — roster stats plus the
        // utilization/idle figures that used to live on the Driver metrics tab.
        headers = ['Driver', 'Deliveries', 'On-time %', 'Accept %', 'Utilization %', 'Idle time', 'Rating'];
        const perfById = new Map<string, DriverPerformance>();
        for (const row of driverPerfData ?? []) perfById.set(String(row.driver_id), row);
        rows = filteredDrivers.map((d) => {
          const perf = perfById.get(d.id);
          const onlineMin = perf?.online_minutes ?? null;
          const activeMin = perf?.active_minutes ?? null;
          const idleMin = perf?.idle_minutes ?? null;
          // Utilization is ACTIVE ÷ ONLINE (matches the on-screen metric); the
          // old online ÷ (online + idle) was floored at 50% and overstated it.
          const util = (onlineMin != null && activeMin != null && onlineMin > 0)
            ? Math.round((activeMin / onlineMin) * 100)
            : null;
          return [
            d.name,
            d.completedDeliveries,
            d.onTimeRate,
            d.acceptanceRate,
            util == null ? '-' : util,
            idleMin == null ? '-' : `${Math.round(idleMin)} min`,
            perf?.rating ?? d.rating,
          ];
        });
        break;
      }
      case 'dispatch':
        headers = ['Period', 'Total dispatches', 'Auto', 'Manual', 'Reassignments', 'Avg assign'];
        rows = [[
          dateRangeLabel,
          dispatchMetricsData.totalDispatches,
          dispatchMetricsData.autoDispatches,
          dispatchMetricsData.manualDispatches,
          dispatchMetricsData.reassignments,
          dispatchMetricsData.avgAssignTime,
        ]];
        break;
      case 'customer':
        headers = ['Period', 'Total customers', 'Repeat customers', 'Repeat rate %', 'Failed deliveries', 'Refunds', 'Refund amount'];
        rows = [[
          dateRangeLabel,
          customerMetricsData.totalCustomers,
          customerMetricsData.repeatCustomers,
          customerMetricsData.repeatRate,
          customerMetricsData.failedDeliveries,
          customerMetricsData.refunds,
          formatMoney(customerMetricsData.refundAmount, currency),
        ]];
        break;
      default:
        headers = ['Day', 'Orders']; rows = analyticsData.ordersByDay.map(d => [d.day, d.orders]);
    }
    // downloadCsv always emits a text/csv blob, so the file extension must be .csv
    // — exposing only the CSV option keeps the on-disk format honest.
    downloadCsv(headers, rows, `analytics-${section}-${rangeDays}d.csv`);
  }, [rangeDays, dateRangeLabel, currency, analyticsData, completedOrders, cancelledOrders, changes, filteredDrivers, driverPerfData, dispatchMetricsData, customerMetricsData]);
}
