import React from 'react';

interface PerfMetric {
  label: string;
  value: string;
  unit: string;
  progress: number;
  color: string;
  trackColor: string;
}

// Ring geometry — shared across all four gauges.
const RADIUS = 26;
const STROKE = 5;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const PerformanceMetrics: React.FC<{ metrics: PerfMetric[] }> = ({ metrics }) => (
  <div className="mb-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
    {metrics.map((metric, idx) => {
      // The ring is a pure 0-100 gauge fill; `progress` is NOT the real figure
      // for most metrics (delivery time is inverted, satisfaction is rating/5,
      // order growth is 50% = flat). The true `value` sits centered inside the
      // ring so the gauge frames its own number instead of an empty circle.
      const clamped = Math.max(0, Math.min(100, metric.progress));
      const dashOffset = CIRCUMFERENCE * (1 - clamped / 100);
      // The ring's inner opening is ~44px on screen; step the font down as
      // the value grows so figures like "+180%" stay inside the stroke.
      const valueSize =
        metric.value.length <= 3 ? 'text-[13px]'
        : metric.value.length === 4 ? 'text-[11px]'
        : metric.value.length === 5 ? 'text-[10px]'
        : 'text-[9px]';
      return (
        <div key={idx} className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 flex items-center gap-3">
          <div className="relative w-14 h-14 flex-shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 60 60">
              <circle cx="30" cy="30" r={RADIUS} fill="none" stroke={metric.trackColor} strokeWidth={STROKE} />
              <circle
                cx="30"
                cy="30"
                r={RADIUS}
                fill="none"
                stroke={metric.color}
                strokeWidth={STROKE}
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                className="transition-[stroke-dashoffset] duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-[7px] flex items-center justify-center overflow-hidden leading-none">
              <span className={`${valueSize} font-bold text-gray-900 whitespace-nowrap`}>{metric.value}</span>
            </div>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-gray-500 leading-tight">{metric.label}</p>
            {metric.unit && <p className="text-[11px] font-semibold text-gray-700 leading-tight mt-0.5">{metric.unit}</p>}
          </div>
        </div>
      );
    })}
  </div>
);
