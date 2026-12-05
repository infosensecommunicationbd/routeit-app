import React from 'react';
import { isDriverOnline } from '../../../../services/driverStatus';
import {
  BarChart as RBarChart, Bar,
  PieChart as RPieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, ResponsiveContainer, Legend, LabelList,
} from 'recharts';
import { ChartCard, AnalyticsEmptyState } from './ChartCard';
import ProfileAvatar from '../../../../components/common/ProfileAvatar';
import { StatCard } from './StatCard';
import { IconStar } from './Icons';
import { ExportButton } from './ExportButton';
import {
  CATEGORY_COLORS, CHART_GRID,
  chartAxisProps, chartMargins, chartTooltipStyle, labelStyle, pieLabelStyle,
} from '../constants';
import type { Driver } from '../../../../data/mockDashboardData';
import { getVehicleLabel } from '../../drivers/components/DriverHelpers';
import type { DriverFilter, DriverSortKey, DriverExtendedMetrics } from '../types';

interface DriversSectionProps {
  drivers: Driver[];
  filteredDrivers: Driver[];
  driverFilter: DriverFilter;
  setDriverFilter: (f: DriverFilter) => void;
  driverSortKey: DriverSortKey;
  driverSortDir: 'asc' | 'desc';
  handleDriverSort: (k: DriverSortKey) => void;
  driverAvgTimes: Record<string, number>;
  driverExtendedMetrics: Record<string, DriverExtendedMetrics>;
  expandedDriverIds: Set<string>;
  toggleDriverExpand: (id: string) => void;
  driverMetricsData: {
    totalDrivers: number;
    activeDrivers: number;
    utilization: number;
    ordersPerDriver: number;
    avgIdleMinutes: number | null;
    avgAcceptanceRate: number;
  };
  driverPerfLoading: boolean;
  driverPerfError: string | null;
  handleExport: (section: string, format: string) => void;
}

export const DriversSection: React.FC<DriversSectionProps> = ({
  drivers, filteredDrivers, driverFilter, setDriverFilter,
  driverSortKey, driverSortDir, handleDriverSort,
  driverAvgTimes, driverExtendedMetrics,
  expandedDriverIds, toggleDriverExpand,
  driverMetricsData, driverPerfLoading, driverPerfError, handleExport,
}) => {
  const onlineCount = drivers.filter(d => isDriverOnline(d.status)).length;
  const fleetAvgRating = drivers.length > 0 ? (drivers.reduce((s, d) => s + d.rating, 0) / drivers.length).toFixed(1) : '-';
  const fleetAvgOnTime = drivers.length > 0 ? Math.round(drivers.reduce((s, d) => s + d.onTimeRate, 0) / drivers.length) : 0;
  const ratingBuckets = [
    { label: '4.5+', count: drivers.filter(d => d.rating >= 4.5).length, fill: '#10b981' },
    { label: '4.0–4.4', count: drivers.filter(d => d.rating >= 4.0 && d.rating < 4.5).length, fill: '#3b82f6' },
    { label: '3.5–3.9', count: drivers.filter(d => d.rating >= 3.5 && d.rating < 4.0).length, fill: '#f59e0b' },
    { label: '<3.5', count: drivers.filter(d => d.rating < 3.5).length, fill: '#ef4444' },
  ];
  const topRated = ratingBuckets[0].count;

  return (
    <>
      {/* Fleet summary cards — roster + efficiency in one row set (the former
          "Driver metrics" tab is merged here so each stat appears exactly once) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-3">
        <StatCard label="Total drivers" value={drivers.length} hint={`${onlineCount} currently online`} />
        <StatCard label="Fleet utilization" value={`${driverMetricsData.utilization}%`} accent="blue" hint={`${driverMetricsData.activeDrivers} of ${driverMetricsData.totalDrivers} drivers active`} />
        <StatCard label="Orders per driver" value={driverMetricsData.ordersPerDriver} accent="emerald" hint="Avg across active drivers" />
        <StatCard
          label="Avg idle time"
          value={driverPerfLoading && driverMetricsData.avgIdleMinutes == null ? (
            <span className="inline-block h-5 w-12 rounded bg-gray-100 animate-pulse" />
          ) : driverMetricsData.avgIdleMinutes == null ? '-' : `${driverMetricsData.avgIdleMinutes} min`}
          accent="amber"
          hint={
            driverPerfError ? (<span className="text-red-500">Couldn't load driver metrics</span>)
            : driverMetricsData.avgIdleMinutes == null ? 'No location pings in window'
            : driverMetricsData.avgIdleMinutes <= 30 ? 'Low'
            : driverMetricsData.avgIdleMinutes <= 45 ? 'Moderate' : 'High'
          }
        />
        <StatCard label="Fleet avg rating" value={<span className="inline-flex items-center gap-1"><IconStar className="w-4 h-4 text-amber-400" />{fleetAvgRating}</span>} hint={`${topRated} drivers rated 4.5+`} />
        <StatCard label="Avg on-time rate" value={drivers.length > 0 ? `${fleetAvgOnTime}%` : '-'} accent={fleetAvgOnTime >= 90 ? 'emerald' : 'amber'} hint="Fleet-wide average" />
        <StatCard label="Acceptance rate" value={`${driverMetricsData.avgAcceptanceRate}%`} accent="violet" hint="Fleet-wide average" />
        <StatCard label="Needs attention" value={drivers.filter(d => d.onTimeRate < 85 || d.acceptanceRate < 80 || d.rating < 4.0).length} accent="red" hint="Below performance targets" />
      </div>

      {/* Fleet analytics: on-time + rating distributions (horizontal bars) + Fleet composition (donut) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-3">
        {(() => {
          const buckets = [
            { label: '95%+', count: drivers.filter(d => d.onTimeRate >= 95).length, fill: '#10b981' },
            { label: '90–94%', count: drivers.filter(d => d.onTimeRate >= 90 && d.onTimeRate < 95).length, fill: '#34d399' },
            { label: '85–89%', count: drivers.filter(d => d.onTimeRate >= 85 && d.onTimeRate < 90).length, fill: '#3b82f6' },
            { label: '80–84%', count: drivers.filter(d => d.onTimeRate >= 80 && d.onTimeRate < 85).length, fill: '#f59e0b' },
            { label: '<80%', count: drivers.filter(d => d.onTimeRate < 80).length, fill: '#ef4444' },
          ];
          return (
            <ChartCard
              title="On-time rate distribution"
              badge={<span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{`${drivers.length} drivers`}</span>}
              height={200}
              isEmpty={drivers.length === 0}
            >
              <ResponsiveContainer>
                <RBarChart data={buckets} layout="vertical" margin={{ ...chartMargins, left: 28, right: 28 }}>
                  <CartesianGrid stroke={CHART_GRID} horizontal={false} />
                  <XAxis type="number" {...chartAxisProps} hide />
                  <YAxis type="category" dataKey="label" {...chartAxisProps} width={56} />
                  <RTooltip {...chartTooltipStyle} formatter={(v: any) => [v, 'Drivers']} />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                    {buckets.map((b, i) => <Cell key={i} fill={b.fill} />)}
                    <LabelList dataKey="count" position="right" style={labelStyle} />
                  </Bar>
                </RBarChart>
              </ResponsiveContainer>
            </ChartCard>
          );
        })()}

        <ChartCard
          title="Rating distribution"
          badge={<span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{`${drivers.length} drivers`}</span>}
          height={200}
          isEmpty={drivers.length === 0}
        >
          <ResponsiveContainer>
            <RBarChart data={ratingBuckets} layout="vertical" margin={{ ...chartMargins, left: 28, right: 28 }}>
              <CartesianGrid stroke={CHART_GRID} horizontal={false} />
              <XAxis type="number" {...chartAxisProps} hide />
              <YAxis type="category" dataKey="label" {...chartAxisProps} width={56} />
              <RTooltip {...chartTooltipStyle} formatter={(v: any) => [v, 'Drivers']} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                {ratingBuckets.map((b, i) => <Cell key={i} fill={b.fill} />)}
                <LabelList dataKey="count" position="right" style={labelStyle} />
              </Bar>
            </RBarChart>
          </ResponsiveContainer>
        </ChartCard>

        {(() => {
          const vehicleCounts: Record<string, number> = {};
          drivers.forEach(d => { vehicleCounts[d.vehicle.type] = (vehicleCounts[d.vehicle.type] || 0) + 1; });
          const vehicleData = Object.entries(vehicleCounts).sort((a, b) => b[1] - a[1]).map(([type, count]) => ({
            name: getVehicleLabel(type),
            value: count,
          }));
          const statusCounts: Record<string, number> = {};
          drivers.forEach(d => { statusCounts[d.status] = (statusCounts[d.status] || 0) + 1; });
          const statusDotColors: Record<string, string> = { online: 'bg-emerald-500', available: 'bg-blue-500', busy: 'bg-amber-500', idle: 'bg-gray-400', offline: 'bg-gray-300' };
          return (
            <div className="rounded-2xl border border-gray-100 bg-white shadow-sm p-4 flex flex-col">
              <h2 className="text-[13px] font-semibold text-gray-900 tracking-tight mb-2">Fleet composition</h2>
              <div style={{ height: 180 }}>
                {vehicleData.length === 0 ? (
                  <AnalyticsEmptyState message="No data available for this period" />
                ) : (
                  <ResponsiveContainer>
                    <RPieChart>
                      <Pie
                        data={vehicleData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={45}
                        outerRadius={70}
                        paddingAngle={2}
                        label={({ value, cx, cy, midAngle, outerRadius }: any) => {
                          const total = vehicleData.reduce((s, v) => s + v.value, 0);
                          const pct = Math.round((value / total) * 100);
                          if (pct < 5) return null;
                          const RAD = Math.PI / 180;
                          const r = outerRadius - 14;
                          const x = cx + r * Math.cos(-midAngle * RAD);
                          const y = cy + r * Math.sin(-midAngle * RAD);
                          return <text x={x} y={y} textAnchor="middle" dominantBaseline="central" style={pieLabelStyle}>{pct}%</text>;
                        }}
                        labelLine={false}
                      >
                        {vehicleData.map((v) => <Cell key={v.name} fill={CATEGORY_COLORS[v.name] || '#9ca3af'} />)}
                      </Pie>
                      <RTooltip {...chartTooltipStyle} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 10, color: '#6b7280' }} />
                    </RPieChart>
                  </ResponsiveContainer>
                )}
              </div>
              <div className="border-t border-gray-100 pt-3 mt-2">
                <p className="text-[10px] font-semibold text-gray-400 tracking-wider uppercase mb-2">Status</p>
                {Object.keys(statusCounts).length === 0 ? (
                  <p className="text-[11px] text-gray-400 italic py-2 text-center">No driver status data</p>
                ) : (
                <div className="flex gap-1.5 flex-wrap">
                  {Object.entries(statusCounts).sort((a, b) => b[1] - a[1]).map(([status, count]) => (
                    <div key={status} className="flex-1 min-w-[60px] bg-gray-50 rounded-lg p-2 text-center">
                      <div className="flex items-center justify-center gap-1 mb-0.5">
                        <span className={`w-1.5 h-1.5 rounded-full ${statusDotColors[status] || 'bg-gray-400'}`} />
                        <span className="text-[11px] text-gray-500 capitalize">{status}</span>
                      </div>
                      <p className="text-xs font-bold text-gray-900">{count}</p>
                    </div>
                  ))}
                </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-50">
          <div className="flex items-center gap-3">
            <h2 className="text-[13px] font-semibold text-gray-900 tracking-tight">Driver efficiency reports</h2>
            <div className="flex items-center gap-1 bg-gray-100/80 rounded-lg p-0.5">
              {([
                { key: 'all' as const, label: 'All drivers' },
                { key: 'top' as const, label: 'Top drivers' },
                { key: 'attention' as const, label: 'Needs attention' },
                { key: 'inactive' as const, label: 'Inactive' },
              ] as const).map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setDriverFilter(tab.key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                    driverFilter === tab.key
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
            {filteredDrivers.length} {driverFilter === 'all' ? 'drivers' : `of ${drivers.length}`}
          </span>
          <ExportButton onExport={(f) => handleExport('drivers', f)} />
        </div>
        <div className="routeit-table-scroll">
          <table className="routeit-table min-w-[860px]">
            <thead>
              <tr className="bg-gray-50/60">
                {([
                  { key: 'name' as DriverSortKey, label: 'Driver', align: 'text-left' },
                  { key: 'deliveries' as DriverSortKey, label: 'Deliveries', align: 'text-center' },
                  { key: 'onTime' as DriverSortKey, label: 'On-time', align: 'text-center' },
                  { key: 'accept' as DriverSortKey, label: 'Accepted', align: 'text-center' },
                  { key: 'avgTime' as DriverSortKey, label: 'Avg time', align: 'text-center' },
                  { key: 'rating' as DriverSortKey, label: 'Rating', align: 'text-center' },
                ]).map((col) => (
                  <th key={col.key} className={`${col.align} py-2.5 px-3`}>
                    <button
                      onClick={() => handleDriverSort(col.key)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600 tracking-wider hover:text-gray-600 transition-colors"
                    >
                      {col.label}
                      <svg className={`w-3 h-3 transition-all duration-200 ${driverSortKey === col.key ? 'text-[#2548AB] opacity-100' : 'text-gray-300 opacity-60'} ${driverSortKey === col.key && driverSortDir === 'desc' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                      </svg>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredDrivers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center">
                    <p className="text-sm text-gray-500">No drivers match this filter.</p>
                  </td>
                </tr>
              )}
              {filteredDrivers.map((driver) => {
                const avgTime = driverAvgTimes[driver.id];
                const onTimeColor = driver.onTimeRate >= 90 ? 'text-emerald-600' : driver.onTimeRate >= 80 ? 'text-amber-600' : 'text-red-500';
                const acceptColor = driver.acceptanceRate >= 90 ? 'text-emerald-600' : driver.acceptanceRate >= 80 ? 'text-amber-600' : 'text-red-500';
                const isExpanded = expandedDriverIds.has(driver.id);
                const ext = driverExtendedMetrics[driver.id];

                return (
                  <React.Fragment key={driver.id}>
                    <tr className="hover:bg-gray-50/50 transition-colors cursor-pointer" onClick={() => toggleDriverExpand(driver.id)}>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <svg className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 flex-shrink-0 ${isExpanded ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                          <ProfileAvatar name={driver.name} avatar={driver.avatar} size="sm" className="shadow-sm" />
                          <div>
                            <span className="text-xs font-medium text-gray-900">{driver.name}</span>
                            <p className="text-xs text-gray-500">{getVehicleLabel(driver.vehicle.type)} - {driver.vehicle.model}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="text-xs font-semibold text-gray-900 tabular-nums">{driver.completedDeliveries}</span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`text-xs font-semibold tabular-nums ${onTimeColor}`}>{driver.onTimeRate}%</span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`text-xs font-semibold tabular-nums ${acceptColor}`}>{driver.acceptanceRate}%</span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="text-xs text-gray-700 tabular-nums">{avgTime ? `${avgTime} min` : '-'}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center justify-center gap-1">
                          <IconStar className="w-3 h-3 text-amber-400" />
                          <span className="text-xs font-semibold text-gray-900 tabular-nums">{driver.rating.toFixed(1)}</span>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && ext && (
                      <tr>
                        <td colSpan={6} className="p-0">
                          <div className="bg-slate-50/80 border-t border-b border-slate-200/60">
                            <div className="px-4 py-3 ml-9">
                              {/* done 2026-05-18 — rejected/late/online/active/idle/deliveries-per-hour
                                  are sourced from /platform/merchant/analytics/drivers. Honest nulls:
                                  when the backend reports null (e.g. no location pings), the cell
                                  shows "—" rather than a fabricated 0. */}
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                <div className="bg-white rounded-lg border border-gray-100 px-3 py-2.5 text-center shadow-sm">
                                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Rejected</p>
                                  <span className={`text-[14px] font-bold tabular-nums ${ext.rejected == null ? 'text-gray-300' : ext.rejected > 5 ? 'text-amber-600' : 'text-gray-800'}`}>{ext.rejected ?? '-'}</span>
                                </div>
                                <div className="bg-white rounded-lg border border-gray-100 px-3 py-2.5 text-center shadow-sm">
                                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Late</p>
                                  <span className={`text-[14px] font-bold tabular-nums ${ext.lateDeliveries == null ? 'text-gray-300' : ext.lateDeliveries > 3 ? 'text-red-500' : 'text-gray-800'}`}>{ext.lateDeliveries ?? '-'}</span>
                                </div>
                                <div className="bg-white rounded-lg border border-gray-100 px-3 py-2.5 text-center shadow-sm">
                                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Failed</p>
                                  <span className={`text-[14px] font-bold tabular-nums ${ext.failed > 5 ? 'text-red-500' : 'text-gray-800'}`}>{ext.failed}</span>
                                </div>
                                <div className="bg-white rounded-lg border border-gray-100 px-3 py-2.5 text-center shadow-sm">
                                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Utilization</p>
                                  <span className={`text-[14px] font-bold tabular-nums ${ext.utilization == null ? 'text-gray-300' : 'text-gray-800'}`}>{ext.utilization == null ? '-' : `${ext.utilization}%`}</span>
                                </div>
                                <div className="bg-white rounded-lg border border-gray-100 px-3 py-2.5 text-center shadow-sm">
                                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Online time</p>
                                  <span className={`text-[14px] font-bold tabular-nums ${ext.onlineTime === '-' ? 'text-gray-300' : 'text-gray-800'}`}>{ext.onlineTime}</span>
                                </div>
                                <div className="bg-white rounded-lg border border-gray-100 px-3 py-2.5 text-center shadow-sm">
                                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Active time</p>
                                  <span className={`text-[14px] font-bold tabular-nums ${ext.activeTime === '-' ? 'text-gray-300' : 'text-gray-800'}`}>{ext.activeTime}</span>
                                </div>
                                <div className="bg-white rounded-lg border border-gray-100 px-3 py-2.5 text-center shadow-sm">
                                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Idle time</p>
                                  <span className={`text-[14px] font-bold tabular-nums ${ext.idleTime === '-' ? 'text-gray-300' : 'text-gray-800'}`}>{ext.idleTime}</span>
                                </div>
                                <div className="bg-white rounded-lg border border-gray-100 px-3 py-2.5 text-center shadow-sm">
                                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Deliveries/hr</p>
                                  <span className={`text-[14px] font-bold tabular-nums ${ext.deliveriesPerHour == null ? 'text-gray-300' : 'text-gray-800'}`}>{ext.deliveriesPerHour == null ? '-' : ext.deliveriesPerHour.toFixed(1)}</span>
                                </div>
                              </div>
                              {driverPerfError && (
                                <p className="mt-2 text-xs font-medium text-red-500">Couldn't load driver metrics</p>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};
