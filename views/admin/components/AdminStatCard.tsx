import React from 'react';
import type { DeltaPct } from '../../../services/platformMetrics';

/**
 * Stat tile for the console's KPI row: label, value, optional delta, optional
 * sparkline.
 *
 * Two deliberate choices about the delta:
 *
 * - Direction is carried by an arrow glyph and a sign, not by colour alone,
 *   so it survives colour-blind vision and greyscale.
 * - A null delta renders as "no comparison" rather than 0% or +100%. When the
 *   previous period was zero there is no percentage to state, and inventing
 *   one is the difference between a dashboard and a decorated guess.
 *
 * The value uses the font's default proportional figures. `tabular-nums` is
 * for columns that must align vertically; at display size it makes a number
 * like 121 read loose.
 */

/** Compact a count for display: 1,284 · 12.9K · 4.2M. */
export function compactNumber(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (Math.abs(value) >= 10_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return value.toLocaleString();
}

const DeltaChip: React.FC<{ delta: DeltaPct; period: string; higherIsBetter: boolean }> = ({
  delta,
  period,
  higherIsBetter,
}) => {
  if (delta === null) {
    return <span className="text-[11px] font-medium text-slate-400">No comparison · {period}</span>;
  }

  const flat = Math.abs(delta) < 0.05;
  const rising = delta > 0;
  const good = higherIsBetter ? rising : !rising;

  const tone = flat ? 'text-slate-500' : good ? 'text-emerald-600' : 'text-rose-600';
  const arrow = flat ? '→' : rising ? '▲' : '▼';

  return (
    <span className={`text-[11px] font-semibold ${tone}`}>
      <span aria-hidden>{arrow}</span> {rising && !flat ? '+' : ''}
      {delta.toFixed(1)}%<span className="font-medium text-slate-400"> {period}</span>
    </span>
  );
};

/**
 * Single-series sparkline.
 *
 * The trailing point is emphasised with a marker; the rest of the line stays
 * recessive. No axis, no gridlines, no per-point labels — at this size they
 * would be noise, and the tile's value already states where the line ends.
 */
export const Sparkline: React.FC<{ points: number[]; label: string; className?: string }> = ({
  points,
  label,
  className = '',
}) => {
  if (points.length < 2) return null;

  const width = 120;
  const height = 28;
  // Inset by the marker radius so the endpoint dot is never clipped by the
  // viewBox, and so a flat series does not sit on the exact edge.
  const pad = 3;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const span = max - min || 1;

  const x = (index: number) => pad + (index / (points.length - 1)) * (width - pad * 2);
  const y = (value: number) => height - pad - ((value - min) / span) * (height - pad * 2);

  const path = points.map((value, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
  const lastIndex = points.length - 1;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`h-7 w-full ${className}`}
      role="img"
      aria-label={`${label}: ${points[lastIndex]} most recently, ranging ${min} to ${max}`}
      preserveAspectRatio="none"
    >
      <path d={path} fill="none" stroke="#94A3B8" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(lastIndex)} cy={y(points[lastIndex])} r={3} fill="#2548AB" />
    </svg>
  );
};

const AdminStatCard: React.FC<{
  label: string;
  value: string;
  /** Secondary line under the value — a breakdown, unit, or qualifier. */
  hint?: string;
  delta?: DeltaPct;
  deltaPeriod?: string;
  /** Whether a rising number is good. Drives the delta colour only. */
  higherIsBetter?: boolean;
  sparkline?: number[];
  sparklineLabel?: string;
}> = ({
  label,
  value,
  hint,
  delta,
  deltaPeriod = 'vs previous 30 days',
  higherIsBetter = true,
  sparkline,
  sparklineLabel,
}) => (
  <article className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold leading-none text-slate-900">{value}</p>
      {hint && <p className="mt-1.5 text-[11px] font-medium text-slate-500">{hint}</p>}
    </div>

    {sparkline && sparkline.length > 1 && (
      <Sparkline points={sparkline} label={sparklineLabel ?? label} />
    )}

    {delta !== undefined && (
      <DeltaChip delta={delta} period={deltaPeriod} higherIsBetter={higherIsBetter} />
    )}
  </article>
);

export default AdminStatCard;
