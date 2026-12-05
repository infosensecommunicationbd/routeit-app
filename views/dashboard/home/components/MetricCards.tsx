import React from 'react';
import { useNavigate } from 'react-router-dom';

interface Metric {
  label: string;
  value: string | number;
  change: string;
  changeUp: boolean | null;
  changeSuffix: string;
  sub?: string;
  gradient: string;
  iconBg: string;
  ringColor: string;
  link: string;
  state?: Record<string, string>;
  icon: React.ReactNode;
}

export const MetricCards: React.FC<{ metrics: Metric[] }> = ({ metrics }) => {
  const navigate = useNavigate();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {metrics.map((metric, idx) => (
        <div
          key={idx}
          onClick={() => navigate(metric.link, metric.state ? { state: metric.state } : undefined)}
          className={`relative overflow-hidden bg-linear-to-br ${metric.gradient} bg-white rounded-xl border border-gray-200 shadow p-5 group hover:shadow-md transition-shadow duration-200 cursor-pointer`}
        >
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-gray-500 tracking-wider">{metric.label}</p>
              <p className="text-xl font-bold text-gray-900 truncate mt-1">{metric.value}</p>
              <div className="flex items-center gap-1 mt-1 flex-wrap">
                {metric.changeUp === true && (
                  <svg className="w-3.5 h-3.5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" /></svg>
                )}
                {metric.changeUp === false && (
                  <svg className="w-3.5 h-3.5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" /></svg>
                )}
                <span className={`text-[12px] font-semibold ${metric.changeUp === true ? 'text-emerald-600' : metric.changeUp === false ? 'text-red-600' : 'text-gray-500'}`}>{metric.change}</span>
                {/* The comparison suffix only reads after a percentage — "New vs yesterday" is not a sentence. */}
                {metric.change.endsWith('%') && (
                  <span data-no-sentence-case="true" className="text-[11px] text-gray-500">{metric.changeSuffix}</span>
                )}
                {metric.change === 'New' && <span className="text-[11px] text-gray-500">None yesterday</span>}
              </div>
              {metric.sub && <p className="text-xs text-blue-500 font-medium mt-1">{metric.sub}</p>}
            </div>
            <div className={`relative flex-shrink-0 w-11 h-11 ${metric.iconBg} rounded-xl flex items-center justify-center text-white shadow-lg ring-4 ${metric.ringColor}`}>{metric.icon}</div>
          </div>
        </div>
      ))}
    </div>
  );
};
