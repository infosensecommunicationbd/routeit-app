import React from 'react';

/**
 * Small presentational pieces shared by the setup guide's welcome screen,
 * step-by-step dialog, dashboard card and header chip.
 */

/** A step's icon, drawn from its raw SVG path. */
export const SetupStepIcon: React.FC<{ d: string; className?: string }> = ({ d, className = 'h-4 w-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d={d} />
  </svg>
);

export const SetupCheckIcon: React.FC<{ className?: string }> = ({ className = 'h-3 w-3' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
  </svg>
);

/**
 * A stop on the setup route: filled with a tick when done, ringed when it is
 * the one being looked at, hollow otherwise. `label` is the stop's number.
 */
export const SetupStop: React.FC<{ done: boolean; current?: boolean; label?: React.ReactNode }> = ({ done, current = false, label }) => {
  const tone = done
    ? 'border-[#2548AB] bg-[#2548AB] text-white'
    : current
      ? 'border-[#2548AB] bg-white text-[#2548AB] dark:bg-slate-900 dark:text-blue-300'
      : 'border-gray-300 bg-white text-gray-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-500';
  return (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[10px] font-bold tabular-nums ${tone} ${current ? 'ring-4 ring-[#2548AB]/15' : ''}`}
    >
      {done ? <SetupCheckIcon /> : label}
    </span>
  );
};

/** Straight progress bar. `percent` is clamped to 0–100. */
export const SetupProgressBar: React.FC<{ percent: number; className?: string }> = ({ percent, className = '' }) => {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-label="Store setup progress"
      className={`h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-slate-700 ${className}`}
    >
      <div className="h-full rounded-full bg-[#2548AB] transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${value}%` }} />
    </div>
  );
};

/** Circular progress with the figure in the middle, for the card and chip. */
export const SetupProgressRing: React.FC<{ percent: number; size?: number; stroke?: number; showLabel?: boolean }> = ({
  percent,
  size = 52,
  stroke = 5,
  showLabel = true,
}) => {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-gray-200 dark:stroke-slate-700" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - value / 100)}
          className="stroke-[#2548AB] transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none"
        />
      </svg>
      {showLabel && (
        <span className="absolute text-[12px] font-bold tabular-nums text-gray-900 dark:text-slate-100">{value}%</span>
      )}
    </span>
  );
};
