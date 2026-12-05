import React from 'react';
import {
  BarChart as RBarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, ResponsiveContainer, Legend, LabelList,
} from 'recharts';
import { ChartCard, AnalyticsEmptyState } from './ChartCard';
import ProfileAvatar from '../../../../components/common/ProfileAvatar';
import { StatCard } from './StatCard';
import { IconStar } from './Icons';
import {
  CATEGORY_COLORS, CHART_GRID,
  chartAxisProps, chartMargins, chartTooltipStyle, labelStyle,
} from '../constants';
import { compactNum, formatCurrency, formatMinutes } from '../helpers';
import type { Analytics, Driver } from '../../../../data/mockDashboardData';
import type { DriverPerformance } from '../../../../services/analytics';
import type { ItemSortBy } from '../types';

interface OrdersSectionProps {
  analyticsData: Analytics;
  drivers: Driver[];
  driverPerfData: DriverPerformance[] | null;
  driverAvgTimes: Record<string, number>;
  completedOrders: number;
  /** Late deliveries in range, summed from the driver-performance endpoint.
   *  Null while unloaded/failed — rendered as "—", never a fabricated 0. */
  lateCount: number | null;
  changes: { orderChange: string; orderPositive: boolean; deliveryChange: string; deliveryPositive: boolean };
  sortedPopularItems: Analytics['popularItems'];
  maxPopularOrders: number;
  maxPopularRevenue: number;
  itemSortBy: ItemSortBy;
  setItemSortBy: (v: ItemSortBy) => void;
  expandedDrivers: boolean;
  setExpandedDrivers: (b: boolean) => void;
  setSelectedDriver: (id: string | null) => void;
}

export const OrdersSection: React.FC<OrdersSectionProps> = ({
  analyticsData, drivers, driverPerfData, driverAvgTimes,
  completedOrders, lateCount, changes,
  sortedPopularItems, maxPopularOrders, maxPopularRevenue,
  itemSortBy, setItemSortBy,
  expandedDrivers, setExpandedDrivers, setSelectedDriver,
}) => {
  const totalOrders = analyticsData.overview.totalOrders;
  const avgDeliveryTime = analyticsData.overview.averageDeliveryTime;
  const successRate = totalOrders > 0 ? ((completedOrders / totalOrders) * 100).toFixed(1) : '0';
  const failedOrders = analyticsData.ordersByDay.reduce((s, d) => s + d.failedDeliveries, 0);
  // Revenue excludes voided (cancelled/failed) orders, so the average must divide
  // by the matching non-voided count — not totalOrders, which counted voided
  // orders in the denominator and understated the value.
  const paidOrders = Math.max(totalOrders - failedOrders, 0);
  const avgOrderValue = paidOrders > 0 ? analyticsData.overview.totalRevenue / paidOrders : 0;
  return (
    <>
      {/* Order KPI summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <StatCard label="Total orders" value={totalOrders.toLocaleString()} trend={{ value: changes.orderChange, positive: changes.orderPositive }} />
        <StatCard label="Success rate" value={`${successRate}%`} accent="emerald" hint={`${completedOrders.toLocaleString()} delivered`} />
        <StatCard label="Avg order value" value={formatCurrency(avgOrderValue)} accent="blue" hint={`${formatCurrency(analyticsData.overview.totalRevenue)} total`} />
        <StatCard label="Avg delivery time" value={avgDeliveryTime ? formatMinutes(avgDeliveryTime) : '—'} accent="amber" trend={avgDeliveryTime ? { value: changes.deliveryChange, positive: changes.deliveryPositive } : undefined} />
      </div>

      {/* Order performance chart (stacked bar) + Delivery quality
          (the status donut lives on the Overview tab only — not repeated here) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <ChartCard
          title="Order performance by day"
          className="lg:col-span-2"
          height={240}
          isEmpty={analyticsData.ordersByDay.length === 0 || analyticsData.ordersByDay.every(d => d.orders === 0)}
        >
          <ResponsiveContainer>
            <RBarChart
              // No per-day "late" split exists in the order schema — the chart
              // stacks only the two series we can actually source per day.
              data={analyticsData.ordersByDay.map(d => ({
                day: d.day,
                // Real delivered count for the bucket — NOT orders − cancelled,
                // which counted pending/in-transit orders as "Completed" and
                // contradicted the Success-rate card. Falls back to the old
                // subtraction only for mock data that lacks the field.
                Completed: d.deliveredDeliveries ?? Math.max(d.orders - d.failedDeliveries, 0),
                Failed: d.failedDeliveries,
              }))}
              margin={chartMargins}
            >
              <CartesianGrid stroke={CHART_GRID} vertical={false} />
              <XAxis dataKey="day" {...chartAxisProps} />
              <YAxis {...chartAxisProps} width={32} allowDecimals={false} />
              <RTooltip {...chartTooltipStyle} />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: '#6b7280' }} />
              <Bar dataKey="Completed" stackId="a" fill={CATEGORY_COLORS.Completed} radius={[0, 0, 0, 0]}>
                <LabelList
                  position="top"
                  content={({ x, y, width, index }: any) => {
                    const row = analyticsData.ordersByDay[index];
                    if (!row || !row.orders || row.failedDeliveries > 0) return null;
                    // Print the STACK total (completed + failed), not row.orders,
                    // which includes pending/in-transit orders the bar never shows.
                    const completed = row.deliveredDeliveries ?? Math.max(row.orders - row.failedDeliveries, 0);
                    return <text x={(x || 0) + (width || 0) / 2} y={(y || 0) - 6} textAnchor="middle" style={labelStyle}>{compactNum(completed + row.failedDeliveries)}</text>;
                  }}
                />
              </Bar>
              <Bar dataKey="Failed" stackId="a" fill={CATEGORY_COLORS.Failed} radius={[4, 4, 0, 0]}>
                <LabelList
                  position="top"
                  content={({ x, y, width, index }: any) => {
                    const row = analyticsData.ordersByDay[index];
                    if (!row || row.failedDeliveries === 0) return null;
                    // Stack total = completed + failed (the two series actually stacked).
                    const completed = row.deliveredDeliveries ?? Math.max(row.orders - row.failedDeliveries, 0);
                    return <text x={(x || 0) + (width || 0) / 2} y={(y || 0) - 6} textAnchor="middle" style={labelStyle}>{compactNum(completed + row.failedDeliveries)}</text>;
                  }}
                />
              </Bar>
            </RBarChart>
          </ResponsiveContainer>
        </ChartCard>

        <div className="rounded-2xl border border-gray-100 bg-white shadow-sm p-4 flex flex-col">
          <h2 className="text-[13px] font-semibold text-gray-900 tracking-tight mb-2">Delivery quality</h2>
          <div className="flex-1 flex flex-col gap-2.5">
            <div className="flex-1 bg-amber-50 rounded-lg p-3 flex flex-col items-center justify-center text-center">
              <p className="text-[10px] text-amber-700 font-semibold uppercase tracking-wider">Late</p>
              <p className="text-xl font-bold text-amber-700 tabular-nums">{lateCount == null ? '—' : lateCount.toLocaleString()}</p>
              <p className="text-xs text-amber-600/80">Delivered past the promised time</p>
            </div>
            <div className="flex-1 bg-red-50 rounded-lg p-3 flex flex-col items-center justify-center text-center">
              <p className="text-[10px] text-red-700 font-semibold uppercase tracking-wider">Failed</p>
              <p className="text-xl font-bold text-red-700 tabular-nums">{failedOrders.toLocaleString()}</p>
              <p className="text-xs text-red-600/80">Cancelled before delivery</p>
            </div>
          </div>
        </div>
      </div>

      {/* Top Drivers + Popular Items */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        {/* Top Drivers */}
        <div className="rounded-2xl border border-gray-100 bg-white shadow-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[13px] font-semibold text-gray-900 tracking-tight">Top drivers</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setExpandedDrivers(!expandedDrivers)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-md transition-all ${
                  expandedDrivers ? 'bg-[#2548AB] text-white' : 'text-gray-500 bg-gray-100 hover:bg-gray-200'
                }`}
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={expandedDrivers ? 'M4 6h16M4 12h16M4 18h16' : 'M3 10h18M3 14h18'} /></svg>
                {expandedDrivers ? 'Table' : 'Compact'}
              </button>
              <span className="text-xs text-gray-500">By deliveries</span>
            </div>
          </div>

          {analyticsData.topDrivers.length === 0 ? (
            <AnalyticsEmptyState message="No driver data available for this period" />
          ) : !expandedDrivers ? (
            /* ── Compact view ── */
            <div className="space-y-2">
              {analyticsData.topDrivers.map((driver, i) => {
                const avatar = drivers.find(d => d.id === driver.id)?.avatar;
                return (
                  <div key={driver.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-gray-50/80 hover:bg-blue-50/80 transition-colors">
                    {i === 0 ? (
                      <span className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shadow-sm bg-yellow-400 text-yellow-900">
                        {i + 1}
                      </span>
                    ) : (
                      <span className="flex-shrink-0 w-7 h-7 rounded-full bg-gray-200 text-gray-500 flex items-center justify-center text-xs font-semibold">
                        {i + 1}
                      </span>
                    )}
                    <div className="flex-shrink-0 cursor-pointer" onClick={() => setSelectedDriver(driver.id)}>
                      <ProfileAvatar name={driver.name} avatar={avatar} size="sm" className="shadow-sm" />
                    </div>
                    <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setSelectedDriver(driver.id)}>
                      <p className="text-xs font-semibold text-gray-900 truncate">{driver.name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-gray-500">{driver.deliveries} deliveries</span>
                        <div className="flex items-center gap-0.5">
                          <IconStar className="w-3 h-3 text-amber-400" />
                          <span className="text-xs font-medium text-gray-700">{driver.rating}</span>
                        </div>
                      </div>
                    </div>
                    <svg className="w-3.5 h-3.5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                  </div>
                );
              })}
            </div>
          ) : (
            /* ── Expanded table view ── */
            <div className="routeit-table-scroll -mx-1">
              <table className="routeit-table min-w-[760px]">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left py-2 px-2 text-xs font-semibold text-gray-600 tracking-wider">#</th>
                    <th className="text-left py-2 px-2 text-xs font-semibold text-gray-600 tracking-wider">Driver</th>
                    <th className="text-center py-2 px-2 text-xs font-semibold text-gray-600 tracking-wider">Accept %</th>
                    <th className="text-center py-2 px-2 text-xs font-semibold text-gray-600 tracking-wider">On-time %</th>
                    <th className="text-center py-2 px-2 text-xs font-semibold text-gray-600 tracking-wider">Late</th>
                    <th className="text-center py-2 px-2 text-xs font-semibold text-gray-600 tracking-wider">Avg time</th>
                    <th className="text-center py-2 px-2 text-xs font-semibold text-gray-600 tracking-wider">Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {analyticsData.topDrivers.map((driver, i) => {
                    const fullDriver = drivers.find(d => d.id === driver.id);
                    const avgTime = driverAvgTimes[driver.id];
                    const acceptRate = fullDriver?.acceptanceRate ?? 0;
                    const onTimeRate = fullDriver?.onTimeRate ?? 0;
                    const perf = (driverPerfData ?? []).find(p => String(p.driver_id) === driver.id);
                    const lateDeliveries = perf?.late_deliveries ?? null;
                    return (
                      <tr key={driver.id} className="hover:bg-gray-50/60 transition-colors">
                        <td className="py-2.5 px-2">
                          {i === 0 ? (
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full text-xs font-bold bg-yellow-400 text-yellow-900">{i + 1}</span>
                          ) : (
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full text-xs font-semibold bg-gray-200 text-gray-500">{i + 1}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setSelectedDriver(driver.id)}>
                            <ProfileAvatar name={driver.name} avatar={fullDriver?.avatar} size="xs" />
                            <span className="text-xs font-medium text-gray-900 hover:text-[#2548AB] transition-colors">{driver.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <span className={`text-xs font-semibold tabular-nums ${acceptRate >= 90 ? 'text-emerald-600' : acceptRate >= 80 ? 'text-amber-600' : 'text-red-500'}`}>{acceptRate}%</span>
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <span className={`text-xs font-semibold tabular-nums ${onTimeRate >= 90 ? 'text-emerald-600' : onTimeRate >= 80 ? 'text-amber-600' : 'text-red-500'}`}>{onTimeRate}%</span>
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          {lateDeliveries == null ? (
                            <span className="text-xs font-semibold text-gray-300 tabular-nums">-</span>
                          ) : (
                            <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${lateDeliveries > 20 ? 'text-red-700 bg-red-50' : 'text-amber-700 bg-amber-50'}`}>{lateDeliveries}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <span className="text-xs text-gray-700 tabular-nums">{avgTime ? `${avgTime} min` : '-'}</span>
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <div className="flex items-center justify-center gap-0.5">
                            <IconStar className="w-3 h-3 text-amber-400" />
                            <span className="text-xs font-semibold text-gray-900 tabular-nums">{driver.rating}</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Popular items — aggregated from real order line items */}
        <div className="rounded-2xl border border-gray-100 bg-white shadow-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[13px] font-semibold text-gray-900 tracking-tight">Popular items</h2>
            <div className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5">
              <button
                onClick={() => setItemSortBy('orders')}
                className={`px-2 py-0.5 text-xs font-medium rounded-md transition-all ${
                  itemSortBy === 'orders' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                By orders
              </button>
              <button
                onClick={() => setItemSortBy('revenue')}
                className={`px-2 py-0.5 text-xs font-medium rounded-md transition-all ${
                  itemSortBy === 'revenue' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                By revenue
              </button>
            </div>
          </div>

          {sortedPopularItems.length === 0 ? (
            <AnalyticsEmptyState message="No item data available for this period" />
          ) : (
            <div className="routeit-table-scroll">
              <table className="routeit-table min-w-[760px]">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left py-2 pr-2 text-xs font-semibold text-gray-600 tracking-wider w-6">#</th>
                    <th className="text-left py-2 text-xs font-semibold text-gray-600 tracking-wider">Item</th>
                    <th className="text-right py-2 text-xs font-semibold text-gray-600 tracking-wider">Orders</th>
                    <th className="text-right py-2 pl-3 text-xs font-semibold text-gray-600 tracking-wider min-w-[120px]">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedPopularItems.map((item, idx) => {
                    const orderPct = (item.orders / maxPopularOrders) * 100;
                    const revPct = (item.revenue / maxPopularRevenue) * 100;
                    return (
                      <tr key={item.name} className="border-b border-gray-50 hover:bg-gray-50/60 transition-colors">
                        <td className="py-2.5 pr-2">
                          <span className={`inline-flex items-center justify-center w-5 h-5 rounded text-xs font-bold ${
                            idx === 0 ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'
                          }`}>{idx + 1}</span>
                        </td>
                        <td className="py-2.5">
                          <span className="text-xs font-medium text-gray-900">{item.name}</span>
                        </td>
                        <td className="py-2.5 text-right">
                          <span className="text-xs font-semibold text-gray-900 tabular-nums">{item.orders}</span>
                          <div className="mt-0.5 h-1 w-full max-w-[70px] bg-gray-100 rounded-full overflow-hidden ml-auto">
                            <div className="h-full bg-blue-400 rounded-full" style={{ width: `${orderPct}%` }} />
                          </div>
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <span className="text-xs font-semibold text-gray-900 tabular-nums">{formatCurrency(item.revenue)}</span>
                          <div className="mt-0.5 h-1 w-full max-w-[90px] bg-gray-100 rounded-full overflow-hidden ml-auto">
                            <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${revPct}%` }} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
