import React from 'react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import { CARD } from '../constants';
import type { AnalyticsSection } from '../types';

export interface Kpi {
  label: string;
  value: string;
  change: string;
  positive: boolean;
  section: AnalyticsSection;
  /** Tailwind bg class for the icon badge, e.g. 'bg-[#2548AB]'. */
  iconBg: string;
  icon: React.ReactNode;
  /** Hex for the sparkline stroke/fill. */
  sparkColor: string;
  /** Real per-day series for the sparkline; omitted when no series exists. */
  spark?: number[];
}

export const KpiRow: React.FC<{ kpis: Kpi[]; setActiveSection: (s: AnalyticsSection) => void }> = ({ kpis, setActiveSection }) => (
  <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
    {kpis.map((kpi) => {
      const spark = kpi.spark && kpi.spark.length > 1 ? kpi.spark.map((v, i) => ({ i, v })) : null;
      return (
        <button
          key={kpi.label}
          type="button"
          onClick={() => setActiveSection(kpi.section)}
          className={`${CARD} group p-4 text-left transition-all duration-200 hover:shadow-[0_6px_20px_-6px_rgba(16,24,40,0.18)] hover:-translate-y-0.5`}
        >
          <div className="flex items-center justify-between">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm ${kpi.iconBg}`}>
              {kpi.icon}
            </span>
            <span className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${kpi.positive ? 'text-emerald-700 bg-emerald-50' : 'text-red-700 bg-red-50'}`}>
              {kpi.change}
            </span>
          </div>
          <p className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-gray-400">{kpi.label}</p>
          <p className="text-xl font-bold text-gray-900 tabular-nums truncate">{kpi.value}</p>
          {spark ? (
            <div className="mt-2 h-8 w-full">
              <ResponsiveContainer>
                <AreaChart data={spark} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
                  <Area type="monotone" dataKey="v" stroke={kpi.sparkColor} strokeWidth={1.5} fill={kpi.sparkColor} fillOpacity={0.12} dot={false} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-2 h-8" />
          )}
        </button>
      );
    })}
  </div>
);
