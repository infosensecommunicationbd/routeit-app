import React from 'react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import { CARD } from '../constants';

type Accent = 'blue' | 'emerald' | 'amber' | 'violet' | 'red' | 'gray';

const ACCENT_TEXT: Record<Accent, string> = {
  blue: 'text-[#2548AB]', emerald: 'text-emerald-600', amber: 'text-amber-600',
  violet: 'text-violet-600', red: 'text-red-600', gray: 'text-gray-900',
};
const ACCENT_BADGE: Record<Accent, string> = {
  blue: 'bg-[#2548AB]/10 text-[#2548AB]', emerald: 'bg-emerald-500/10 text-emerald-600',
  amber: 'bg-amber-500/10 text-amber-600', violet: 'bg-violet-500/10 text-violet-600',
  red: 'bg-red-500/10 text-red-600', gray: 'bg-gray-100 text-gray-500',
};
const ACCENT_SPARK: Record<Accent, string> = {
  blue: '#2548AB', emerald: '#10b981', amber: '#f59e0b',
  violet: '#8b5cf6', red: '#ef4444', gray: '#94a3b8',
};

/** Uniform stat card — one surface, radius and type ramp for every KPI-summary
 *  tile across the analytics sections. Icon + sparkline are optional. */
export const StatCard: React.FC<{
  label: string;
  value: React.ReactNode;
  trend?: { value: string; positive?: boolean };
  hint?: React.ReactNode;
  accent?: Accent;
  icon?: React.ReactNode;
  /** Optional real per-period series for a sparkline under the value. */
  spark?: number[];
}> = ({ label, value, trend, hint, accent = 'gray', icon, spark }) => {
  const sparkData = spark && spark.length > 1 ? spark.map((v, i) => ({ i, v })) : null;
  return (
    <div className={`${CARD} p-4`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-semibold tracking-wider text-gray-400 uppercase">{label}</p>
        {icon && (
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${ACCENT_BADGE[accent]}`}>{icon}</span>
        )}
      </div>
      <p className={`mt-1.5 text-xl font-bold tabular-nums ${ACCENT_TEXT[accent]}`}>{value}</p>
      <div className="flex items-center gap-1.5 mt-1">
        {trend && (
          <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${trend.positive ? 'text-emerald-600' : 'text-red-600'}`}>
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d={trend.positive ? 'M5 15l7-7 7 7' : 'M19 9l-7 7-7-7'} />
            </svg>
            {trend.value}
          </span>
        )}
        {hint && <p className="text-xs text-gray-500 truncate">{hint}</p>}
      </div>
      {sparkData && (
        <div className="mt-2 h-8 w-full">
          <ResponsiveContainer>
            <AreaChart data={sparkData} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
              <Area type="monotone" dataKey="v" stroke={ACCENT_SPARK[accent]} strokeWidth={1.5} fill={ACCENT_SPARK[accent]} fillOpacity={0.12} dot={false} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
