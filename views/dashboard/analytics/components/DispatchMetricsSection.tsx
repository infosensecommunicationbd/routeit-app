import React from 'react';
import {
  PieChart as RPieChart, Pie, Cell,
  Tooltip as RTooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { ChartCard } from './ChartCard';
import { StatCard } from './StatCard';
import { ExportButton } from './ExportButton';
import { CATEGORY_COLORS, chartTooltipStyle, pieLabelStyle } from '../constants';
import type { DispatchMetrics } from '../../../../services/analytics';

interface DispatchMetricsSectionProps {
  dispatchData: DispatchMetrics | null;
  dispatchLoading: boolean;
  dispatchError: string | null;
  dispatchMetricsData: {
    autoDispatches: number;
    manualDispatches: number;
    totalDispatches: number;
    autoDispatchPct: number;
    manualDispatchPct: number;
    avgAssignTime: string;
    avgAssignSeconds: number | null;
    reassignments: number;
    reassignmentRate: number | null;
    firstAttemptRate: number | null;
  };
  handleExport: (section: string, format: string) => void;
}

/** Each dispatch stat appears exactly once: the KPI cards carry the numbers,
 *  the donut carries the split. The former "SLA compliance" and "Dispatch
 *  totals" cards repeated the same four figures and were removed. */
export const DispatchMetricsSection: React.FC<DispatchMetricsSectionProps> = ({
  dispatchData, dispatchLoading, dispatchError,
  dispatchMetricsData, handleExport,
}) => {
  const reassignmentRate = dispatchMetricsData.reassignmentRate;
  const firstAttemptRate = dispatchMetricsData.firstAttemptRate;
  // Auto + manual already covers EVERY order (each is bucketed as one or the
  // other), so the donut must not add a third "Reassigned" slice — that
  // double-counts reassigned orders and deflates the auto/manual percentages.
  // Reassignments are shown as their own KPI card above.
  const splitTotal = dispatchMetricsData.autoDispatches + dispatchMetricsData.manualDispatches;
  const skeletonVal = <span className="inline-block h-5 w-16 rounded bg-gray-100 animate-pulse" />;
  return (
    <div className="space-y-3">
      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Avg assign time"
          value={dispatchLoading && !dispatchData ? skeletonVal : dispatchMetricsData.avgAssignTime}
          accent="blue"
          hint={dispatchError ? (<span className="text-red-500">Couldn't load dispatch metrics</span>) : `${dispatchMetricsData.totalDispatches.toLocaleString()} total dispatches`}
        />
        <StatCard
          label="Auto-assign rate"
          value={dispatchLoading && !dispatchData ? skeletonVal : `${dispatchMetricsData.autoDispatchPct}%`}
          accent="emerald"
          hint={`${dispatchMetricsData.autoDispatches.toLocaleString()} auto · ${dispatchMetricsData.manualDispatches.toLocaleString()} manual`}
        />
        <StatCard
          label="First attempt rate"
          value={dispatchLoading && !dispatchData ? skeletonVal : firstAttemptRate == null ? '-' : `${firstAttemptRate}%`}
          accent="violet"
          hint={firstAttemptRate == null ? 'Delivered on first assignment' : firstAttemptRate >= 90 ? 'Healthy' : 'At risk'}
        />
        <StatCard
          label="Reassignments"
          value={dispatchLoading && !dispatchData ? skeletonVal : dispatchMetricsData.reassignments}
          accent="red"
          hint={reassignmentRate == null ? 'Orders moved to another driver' : `${reassignmentRate}% of dispatches`}
        />
      </div>

      {/* Assignment split donut */}
      <ChartCard
        title="Auto vs manual assignment"
        toolbar={<ExportButton onExport={(f) => handleExport('dispatch', f)} />}
        height={260}
        isEmpty={!!dispatchError || (!dispatchLoading && splitTotal === 0)}
        emptyMessage={dispatchError ? "Couldn't load dispatch metrics" : 'No data available for this period'}
      >
        <ResponsiveContainer>
          <RPieChart>
            <Pie
              data={[
                { name: 'Auto-assigned', value: dispatchMetricsData.autoDispatches },
                { name: 'Manually assigned', value: dispatchMetricsData.manualDispatches },
              ]}
              dataKey="value"
              nameKey="name"
              innerRadius={60}
              outerRadius={90}
              paddingAngle={2}
              label={({ value, cx, cy, midAngle, outerRadius }: any) => {
                if (!splitTotal) return null;
                const pct = Math.round((value / splitTotal) * 100);
                if (pct < 5) return null;
                const RAD = Math.PI / 180;
                const r = outerRadius - 16;
                const x = cx + r * Math.cos(-midAngle * RAD);
                const y = cy + r * Math.sin(-midAngle * RAD);
                return <text x={x} y={y} textAnchor="middle" dominantBaseline="central" style={pieLabelStyle}>{pct}%</text>;
              }}
              labelLine={false}
            >
              <Cell fill={CATEGORY_COLORS['Auto-assigned']} />
              <Cell fill={CATEGORY_COLORS['Manually assigned']} />
            </Pie>
            <RTooltip {...chartTooltipStyle} formatter={(v: any, n: any) => [v.toLocaleString(), n]} />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: '#6b7280' }} />
          </RPieChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
};
