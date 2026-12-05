import React from 'react';
import { AnalyticsEmptyState } from './ChartCard';
import { StatCard } from './StatCard';
import { IconStar } from './Icons';
import { ExportButton } from './ExportButton';
import { formatCurrency } from '../helpers';
import DataTable, { type ColDef } from '../../../../components/common/DataTable';
import type { Analytics } from '../../../../data/mockDashboardData';
import type { RefundMetrics } from '../../../../services/analytics';

interface CustomerMetricsSectionProps {
  analyticsData: Analytics;
  refundsData: RefundMetrics | null;
  refundsLoading: boolean;
  refundsError: string | null;
  customerMetricsData: {
    totalCustomers: number;
    repeatCustomers: number;
    repeatRate: string;
    failedDeliveries: number;
    failedRate: string;
    refunds: number;
    refundRate: string;
    refundAmount: number;
    topRefundReasons: { reason: string; count: number }[];
  };
  handleExport: (section: string, format: string) => void;
}

export const CustomerMetricsSection: React.FC<CustomerMetricsSectionProps> = ({
  analyticsData, refundsData, refundsLoading, refundsError,
  customerMetricsData, handleExport,
}) => {
  // Divide PERIOD revenue by customers who actually ordered in the SAME period,
  // not the all-time registered base — otherwise shrinking the date range shrank
  // the numerator while the denominator stayed fixed, collapsing the metric
  // toward zero and making it meaningless across ranges. Falls back to the
  // all-time count only when the period figure isn't available (mock data).
  const perCustomerDenom = analyticsData.overview.periodCustomers ?? customerMetricsData.totalCustomers;
  const revenuePerCustomer = perCustomerDenom > 0 ? analyticsData.overview.totalRevenue / perCustomerDenom : 0;
  const newCustomers = customerMetricsData.totalCustomers - customerMetricsData.repeatCustomers;
  const csatScore = analyticsData.overview.customerSatisfaction;
  return (
    <div className="space-y-3">
      {/* KPI cards — Refunds done 2026-05-18, wired to /analytics/refunds.
          Avg order value lives on the Orders tab; this row keeps customer-scoped stats only. */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Repeat rate" value={`${customerMetricsData.repeatRate}%`} accent="violet" hint={`${customerMetricsData.repeatCustomers.toLocaleString()} repeat of ${customerMetricsData.totalCustomers.toLocaleString()}`} />
        <StatCard label="Revenue per customer" value={formatCurrency(revenuePerCustomer)} accent="blue" hint="Per customer who ordered this period" />
        <StatCard label="Failed delivery rate" value={`${customerMetricsData.failedRate}%`} accent="red" hint={`${customerMetricsData.failedDeliveries} failed deliveries`} />
        <StatCard
          label="Refunds"
          value={refundsLoading && !refundsData ? (
            <span className="inline-block h-5 w-16 rounded bg-gray-100 animate-pulse" />
          ) : formatCurrency(customerMetricsData.refundAmount)}
          accent="amber"
          hint={
            refundsError ? (<span className="text-red-500">Couldn't load refund metrics</span>)
            : `${customerMetricsData.refunds} refunds${customerMetricsData.refundRate === '-' ? '' : ` (${customerMetricsData.refundRate}%)`}`
          }
        />
      </div>

      {/* Top refund reasons — only shows when backend returned data */}
      {customerMetricsData.topRefundReasons.length > 0 && (
        <div className="rounded-2xl border border-gray-100 bg-white shadow-sm p-4">
          <h2 className="text-[13px] font-semibold text-gray-900 tracking-tight mb-3">Top refund reasons</h2>
          <div className="space-y-2">
            {customerMetricsData.topRefundReasons.slice(0, 5).map((r) => {
              const maxCount = Math.max(...customerMetricsData.topRefundReasons.map(x => x.count), 1);
              const pct = Math.round((r.count / maxCount) * 100);
              return (
                <div key={r.reason} className="flex items-center gap-3">
                  <span className="text-xs font-medium text-gray-700 w-40 truncate">{r.reason}</span>
                  <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-xs font-semibold text-gray-900 tabular-nums w-10 text-right">{r.count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Charts row: Satisfaction (horizontal bar) + Customer segmentation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-gray-100 bg-white shadow-sm p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[13px] font-semibold text-gray-900 tracking-tight">Customer satisfaction</h2>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-900">
              <IconStar className="w-3.5 h-3.5 text-amber-400" />
              {csatScore ? `${csatScore}/5.0` : '-'}
            </span>
          </div>
          {!csatScore ? (
            <AnalyticsEmptyState message="No data available for this period" />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <div className="flex items-center gap-1.5 mb-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n}>
                    <IconStar className={`w-6 h-6 ${n <= Math.round(csatScore) ? 'text-amber-400' : 'text-gray-200'}`} />
                  </span>
                ))}
              </div>
              <p className="text-3xl font-bold text-gray-900 tabular-nums">{csatScore.toFixed(1)}</p>
              <p className="text-xs text-gray-500 mt-1">Average rating across all delivered orders</p>
            </div>
          )}
        </div>

        {/* Customer segmentation — counts only; the rates already live in the
            KPI row above, so they are not repeated here. */}
        <div className="rounded-2xl border border-gray-100 bg-white shadow-sm p-4">
          <h2 className="text-[13px] font-semibold text-gray-900 tracking-tight mb-3">Customer segments</h2>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs font-semibold tracking-wider text-gray-400 mb-1">Total customers</p>
              <p className="text-lg font-bold text-gray-900">{customerMetricsData.totalCustomers.toLocaleString()}</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs font-semibold tracking-wider text-gray-400 mb-1">New customers</p>
              <p className="text-lg font-bold text-blue-600">{newCustomers.toLocaleString()}</p>
              <p className="text-xs text-gray-500">{customerMetricsData.totalCustomers > 0 ? `${((newCustomers / customerMetricsData.totalCustomers) * 100).toFixed(0)}% of total` : '-'}</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs font-semibold tracking-wider text-gray-400 mb-1">Repeat customers</p>
              <p className="text-lg font-bold text-violet-600">{customerMetricsData.repeatCustomers.toLocaleString()}</p>
              <p className="text-xs text-gray-500">Ordered more than once</p>
            </div>
          </div>
        </div>
      </div>

      {/* Daily breakdown (real per-day orders + failed; repeat/refund/rating are period-level only) */}
      {(() => {
        // No per-day "late" figure exists in the order schema (lateDeliveries is
        // hardwired 0 in buildTimeBuckets), so the Late column is omitted here
        // rather than showing a column of zeros for every day.
        const rows = analyticsData.ordersByDay.map((day) => ({
          id: day.day,
          day: day.day,
          orders: day.orders,
          failed: day.failedDeliveries,
        }));
        type Row = typeof rows[0];
        const cols: ColDef<Row>[] = [
          { field: 'day', headerName: 'Day', flex: 1, minWidth: 80, cellClass: 'text-xs font-medium text-gray-900' },
          { field: 'orders', headerName: 'Orders', flex: 1, minWidth: 80, cellClass: 'text-xs font-semibold text-gray-900 tabular-nums' },
          {
            field: 'failed', headerName: 'Failed', flex: 1, minWidth: 80,
            cellRenderer: ({ data }) => <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${data.failed > 3 ? 'text-red-700 bg-red-50' : 'text-gray-600 bg-gray-100'}`}>{data.failed}</span>,
          },
        ];
        return (
          <div className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
            <DataTable
              rows={rows}
              columns={cols}
              pagination={false}
              showSearch={false}
              showColumnToggle={false}
              toolbarStart={<h2 className="text-[13px] font-semibold text-gray-900 tracking-tight">Daily order breakdown</h2>}
              toolbarRight={<ExportButton onExport={(f) => handleExport('customer', f)} />}
            />
          </div>
        );
      })()}
    </div>
  );
};
