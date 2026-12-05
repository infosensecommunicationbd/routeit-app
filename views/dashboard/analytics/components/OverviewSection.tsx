import React from 'react';
import {
  BarChart as RBarChart, Bar, AreaChart as RAreaChart, Area,
  PieChart as RPieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, ResponsiveContainer, Legend, LabelList,
// recharts is installed via package.json; tsc may report "Cannot find module" if node_modules
// has not been (re)installed locally — vite resolves it fine at runtime. Do not add/remove the dep.
} from 'recharts';
import { ChartCard } from './ChartCard';
import { ChartDefs, GRAD } from './ChartDefs';
import {
  CATEGORY_COLORS, CHART_GRID, CHART_PRIMARY, CHART_SECONDARY, CARD,
  chartAxisProps, chartMargins, chartTooltipStyle, labelStyle, pieLabelStyle,
} from '../constants';
import { compactCurrency, compactNum, formatCurrency } from '../helpers';
import type { Analytics } from '../../../../data/mockDashboardData';
import type { SlaMetrics } from '../../../../services/analytics';
import type { DrillDown, AnalyticsSection } from '../types';
import { formatHour12 } from '../ordersByHour';

interface OverviewSectionProps {
  analyticsData: Analytics;
  revenueChartData: { date: string; endDate?: string; amount: number }[];
  totalStatusCount: number;
  peakHourIndex: number;
  setActiveSection: (s: AnalyticsSection) => void;
  setDrillDown: (d: DrillDown) => void;
  slaData: SlaMetrics | null;
  slaLoading: boolean;
  slaError: string | null;
  slaDisplay: { onTime: string; response: string; breached: number | null };
}

/** One SLA tile — shares the StatCard surface language (icon badge, uppercase
 *  label, large value) so the SLA row and the KPI row read as one system. */
const SlaCard: React.FC<{
  label: string;
  icon: React.ReactNode;
  badge: string;
  loading: boolean;
  error: boolean;
  children: React.ReactNode;
  statusText?: React.ReactNode;
}> = ({ label, icon, badge, loading, error, children, statusText }) => (
  <div className={`${CARD} p-4`}>
    <div className="flex items-center justify-between">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">{label}</p>
      <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${badge}`}>{icon}</span>
    </div>
    {loading ? (
      <div className="mt-2 h-7 w-20 rounded bg-gray-100 animate-pulse" />
    ) : error ? (
      <>
        <p className="mt-1.5 text-xl font-bold text-gray-900">-</p>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-500 mt-1">Couldn't load SLA metrics</span>
      </>
    ) : (
      <>
        <p className="mt-1.5 text-xl font-bold text-gray-900 tabular-nums">{children}</p>
        {statusText && <span className="inline-flex items-center gap-1 text-xs font-semibold mt-1">{statusText}</span>}
      </>
    )}
  </div>
);

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  analyticsData, revenueChartData, totalStatusCount, peakHourIndex,
  setActiveSection, setDrillDown,
  slaData, slaLoading, slaError, slaDisplay,
}) => {
  // The series is bucketed by day (short ranges), week ("Wk n") or month
  // (long ranges) — title the chart by its real bucket.
  const firstDayLabel = analyticsData.ordersByDay[0]?.day ?? '';
  const ordersBucket = /^Wk\s/.test(firstDayLabel) ? 'week' : /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat)$/.test(firstDayLabel) || !firstDayLabel ? 'day' : 'month';
  const revenueBucketed = revenueChartData.some(d => d.endDate && d.endDate !== d.date);
  const onTimeHealthy = slaDisplay.onTime !== '-' && Number(String(slaDisplay.onTime).replace('%', '')) >= 95;
  return (
  <div className="space-y-4">
    {/* SLA row — 3 stat cards, all sourced from the SLA endpoint */}
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <SlaCard
        label="On-time SLA"
        badge="bg-emerald-500/10 text-emerald-600"
        icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
        loading={slaLoading && !slaData}
        error={!!slaError}
        statusText={
          <span className={onTimeHealthy ? 'text-emerald-600' : 'text-amber-600'}>
            {onTimeHealthy ? 'Healthy' : slaDisplay.onTime === '-' ? 'No data' : 'Needs watch'}
          </span>
        }
      >
        {slaDisplay.onTime}
      </SlaCard>

      <SlaCard
        label="Avg response SLA"
        badge="bg-[#2548AB]/10 text-[#2548AB]"
        icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>}
        loading={slaLoading && !slaData}
        error={!!slaError}
        statusText={<span className="text-gray-500 font-medium">{slaDisplay.response === '-' ? 'No data' : 'Time to first driver response'}</span>}
      >
        {slaDisplay.response}
      </SlaCard>

      <SlaCard
        label="Breached orders"
        badge="bg-red-500/10 text-red-600"
        icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /></svg>}
        loading={slaLoading && !slaData}
        error={!!slaError}
        statusText={
          <span className={(slaDisplay.breached ?? 0) > 20 ? 'text-amber-600' : 'text-emerald-600'}>
            {(slaDisplay.breached ?? 0) > 20 ? 'Needs watch' : 'Healthy'}
          </span>
        }
      >
        {slaDisplay.breached ?? '-'}
      </SlaCard>
    </div>

    {/* Charts: Orders by Day (bar) + Revenue by Day (area) */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <ChartCard
        title={`Orders by ${ordersBucket}`}
        badge={<span className="text-xs font-medium text-[#2548AB] bg-[#2548AB]/10 px-2 py-0.5 rounded-full">{`${analyticsData.ordersByDay.reduce((s, d) => s + d.orders, 0).toLocaleString()} total`}</span>}
        isEmpty={analyticsData.ordersByDay.length === 0 || analyticsData.ordersByDay.every(d => d.orders === 0)}
      >
        <ResponsiveContainer>
          <RBarChart
            data={analyticsData.ordersByDay.map(d => ({ day: d.day, orders: d.orders, _raw: d }))}
            margin={chartMargins}
            onClick={(e: any) => { const p = e?.activePayload?.[0]?.payload?._raw; if (p) setDrillDown({ type: 'orders', label: p.day, dayData: p }); }}
          >
            <ChartDefs />
            <CartesianGrid stroke={CHART_GRID} vertical={false} />
            <XAxis dataKey="day" {...chartAxisProps} />
            {/* Order counts are whole numbers — without this the axis
                auto-fits to a max of 1 with fractional ticks (0.25, 0.5…).
                allowDecimals={false} keeps ticks integer and lets the scale
                track the highest day's order count. */}
            <YAxis {...chartAxisProps} width={32} allowDecimals={false} />
            <RTooltip {...chartTooltipStyle} formatter={(v: any) => [v.toLocaleString(), 'Orders']} />
            <Bar dataKey="orders" fill={`url(#${GRAD.primaryBar})`} radius={[6, 6, 0, 0]} cursor="pointer" maxBarSize={44}>
              <LabelList dataKey="orders" position="top" formatter={compactNum} style={labelStyle} />
            </Bar>
          </RBarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title={revenueBucketed ? 'Average daily revenue' : 'Revenue by day'}
        badge={<span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">{`${formatCurrency(analyticsData.revenueByDay.reduce((s, d) => s + d.amount, 0))} total`}</span>}
        isEmpty={analyticsData.revenueByDay.length === 0 || analyticsData.revenueByDay.every(d => d.amount === 0)}
      >
        <ResponsiveContainer>
          <RAreaChart
            data={revenueChartData.map(d => ({
              // When a point represents a multi-day bucket, label the x-axis tick
              // as a date range so the average isn't mistaken for one day's revenue.
              date: d.endDate && d.endDate !== d.date ? `${d.date.slice(5)} – ${d.endDate.slice(5)}` : d.date.slice(5),
              amount: d.amount,
              _raw: d,
            }))}
            margin={chartMargins}
            onClick={(e: any) => { const p = e?.activePayload?.[0]?.payload?._raw; if (p) setDrillDown({ type: 'revenue', label: p.endDate && p.endDate !== p.date ? `${p.date.slice(5)} – ${p.endDate.slice(5)}` : p.date.slice(5), dayData: p }); }}
          >
            <ChartDefs />
            <CartesianGrid stroke={CHART_GRID} vertical={false} />
            <XAxis dataKey="date" {...chartAxisProps} />
            {/* compactCurrency keeps sub-$1k ticks as whole dollars — the fixed
                "$X.Xk" form produced duplicate tick labels on small ranges. */}
            <YAxis {...chartAxisProps} width={44} tickFormatter={(v) => compactCurrency(v)} />
            <RTooltip {...chartTooltipStyle} formatter={(v: any) => [formatCurrency(v), 'Revenue']} />
            <Area type="monotone" dataKey="amount" stroke={CHART_SECONDARY} strokeWidth={2.5} fill={`url(#${GRAD.revenueArea})`} dot={{ r: 3, fill: CHART_SECONDARY }} activeDot={{ r: 5 }}>
              <LabelList dataKey="amount" position="top" formatter={compactCurrency} style={labelStyle} />
            </Area>
          </RAreaChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>

    {/* Order Status (donut) + Hourly Distribution (bar) */}
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <ChartCard
        title="Order status"
        badge={<span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{`${totalStatusCount.toLocaleString()} total`}</span>}
        height={240}
        isEmpty={totalStatusCount === 0}
      >
        <ResponsiveContainer>
          <RPieChart>
            <Pie
              data={analyticsData.ordersByStatus.map(s => ({ name: s.status, value: s.count, percentage: s.percentage }))}
              dataKey="value"
              nameKey="name"
              innerRadius={55}
              outerRadius={85}
              paddingAngle={2}
              onClick={() => setActiveSection('orders')}
              cursor="pointer"
              label={({ cx, cy, midAngle, innerRadius, outerRadius, percentage }: any) => {
                if (!percentage || percentage < 5) return null;
                const RAD = Math.PI / 180;
                const r = (innerRadius + outerRadius) / 2;
                const x = cx + r * Math.cos(-midAngle * RAD);
                const y = cy + r * Math.sin(-midAngle * RAD);
                return <text x={x} y={y} textAnchor="middle" dominantBaseline="central" style={pieLabelStyle}>{percentage}%</text>;
              }}
              labelLine={false}
            >
              {analyticsData.ordersByStatus.map((s) => (
                <Cell key={s.status} fill={CATEGORY_COLORS[s.status] || '#9ca3af'} />
              ))}
            </Pie>
            <RTooltip {...chartTooltipStyle} formatter={(v: any, _n: any, e: any) => [`${v.toLocaleString()} (${e.payload.percentage}%)`, e.payload.name]} />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: '#6b7280' }} />
          </RPieChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Orders by hour"
        badge={<span className="text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">Peak: {formatHour12(analyticsData.ordersByHour[peakHourIndex]?.hour ?? 0)}</span>}
        className="lg:col-span-2"
        height={240}
        isEmpty={analyticsData.ordersByHour.every(h => h.orders === 0)}
      >
        <ResponsiveContainer>
          <RBarChart
            data={analyticsData.ordersByHour.map((h, i) => ({ hour: formatHour12(h.hour), orders: h.orders, isPeak: i === peakHourIndex }))}
            margin={chartMargins}
          >
            <CartesianGrid stroke={CHART_GRID} vertical={false} />
            <XAxis dataKey="hour" {...chartAxisProps} interval={2} />
            <YAxis {...chartAxisProps} width={32} allowDecimals={false} />
            <RTooltip {...chartTooltipStyle} formatter={(v: any) => [v.toLocaleString(), 'Orders']} labelFormatter={(h) => String(h)} />
            <Bar dataKey="orders" radius={[4, 4, 0, 0]} maxBarSize={26}>
              {analyticsData.ordersByHour.map((_, i) => (
                <Cell key={i} fill={i === peakHourIndex ? '#f59e0b' : CHART_PRIMARY} />
              ))}
              <LabelList dataKey="orders" position="top" formatter={compactNum} style={{ fontSize: 9, fill: '#475569', fontWeight: 600 }} />
            </Bar>
          </RBarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  </div>
  );
};
