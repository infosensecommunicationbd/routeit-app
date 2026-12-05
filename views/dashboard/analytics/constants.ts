/* ══════════════════════════════════════════════════════════════
   Shared chart toolkit — one cohesive color, type, and card language
   across every Analytics chart. Semantic colors are stable (a status
   means the same thing on every surface); chrome colors track the
   tenant accent via the `--dash-accent` CSS variable where possible.
   ══════════════════════════════════════════════════════════════ */

import { orderStatusLabel, type OrderStatus } from '../../../services/orderStatus';

/** Hex hues aligned to ORDER_STATUS_BADGE (services/orderStatus.ts — the single
 *  source of truth) so analytics charts speak the same colour language as every
 *  status pill. Tailwind 500-weights. */
const STATUS_HEX: Record<OrderStatus, string> = {
  draft: '#94a3b8',      // slate-400
  pending: '#f97316',    // orange-500
  assigned: '#f59e0b',   // amber-500
  picked_up: '#8b5cf6',  // violet-500
  in_transit: '#3b82f6', // blue-500
  delivered: '#10b981',  // emerald-500
  failed: '#f43f5e',     // rose-500
  cancelled: '#ef4444',  // red-500
};

/** Canonical category colours. Order-status keys are DERIVED from the canonical
 *  vocabulary (orderStatusLabel) with hues from STATUS_HEX, so this is no longer
 *  a parallel status label/colour set. The 'In transit' bucket is an aggregate
 *  of assigned + in_transit + picked_up (see buildAnalytics), so it keeps that
 *  explicit label and takes the in-transit hue. The Delivered/Cancelled keys
 *  stay stable for the ordersByStatus.find() lookups. */
export const CATEGORY_COLORS: Record<string, string> = {
  [orderStatusLabel('delivered')]: STATUS_HEX.delivered,   // 'Delivered'
  'In transit': STATUS_HEX.in_transit,
  [orderStatusLabel('pending')]: STATUS_HEX.pending,       // 'Pending'
  [orderStatusLabel('cancelled')]: STATUS_HEX.cancelled,   // 'Cancelled'
  [orderStatusLabel('failed')]: STATUS_HEX.failed,         // 'Failed'
  Late: '#f59e0b',       // amber — 'late' has no canonical status hue
  Completed: STATUS_HEX.delivered,
  // assignment
  'Auto-assigned': '#10b981',
  'Manually assigned': '#f59e0b',
  Reassigned: '#ef4444',
  // fleet vehicle types
  Car: '#3b82f6',
  Motorbike: '#f59e0b',
  Van: '#10b981',
  Truck: '#8b5cf6',
};

export const CHART_PRIMARY = '#2548AB';        // brand blue — orders, neutral trend
export const CHART_PRIMARY_LIGHT = '#6d8be0';  // lighter brand — gradient tail
export const CHART_SECONDARY = '#10b981';      // green — revenue, success
export const CHART_MUTED = '#e5e7eb';          // tick lines / empty state
export const CHART_GRID = '#eef1f6';           // grid lines — softer than gray-100
export const CHART_AXIS_LABEL = '#94a3b8';
export const CHART_FONT = 11;

/** Ordered palette for series that have no fixed semantic meaning
 *  (e.g. vehicle mix, refund reasons). Cohesive, evenly spaced hues. */
export const SERIES_PALETTE = ['#2548AB', '#10b981', '#f59e0b', '#8b5cf6', '#3b82f6', '#ef4444', '#14b8a6', '#eab308'];

/** Unified card surface — every analytics card uses this exact treatment
 *  so radius / border / shadow read as one system. Compose with padding. */
export const CARD = 'rounded-2xl border border-gray-100 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_1px_3px_rgba(16,24,40,0.06)]';
/** Card title — consistent size + weight across every section. */
export const CARD_TITLE = 'text-[13px] font-semibold text-gray-900 tracking-tight';

export const labelStyle = { fontSize: 10, fill: '#475569', fontWeight: 600 };
export const pieLabelStyle = {
  fontSize: 11,
  fill: '#0f172a',
  fontWeight: 700,
  stroke: '#ffffff',
  strokeWidth: 3,
  paintOrder: 'stroke' as const,
};

export const chartTooltipStyle = {
  contentStyle: {
    backgroundColor: '#0f172a',
    border: 'none',
    borderRadius: 10,
    padding: '8px 12px',
    boxShadow: '0 8px 24px -6px rgba(15,23,42,0.35)',
    fontSize: 11,
  },
  itemStyle: { color: '#fff', fontSize: 11, fontWeight: 600 },
  labelStyle: { color: '#cbd5e1', fontWeight: 600, fontSize: 11, marginBottom: 4 },
  cursor: { fill: 'rgba(37, 72, 171, 0.06)' },
};

export const chartAxisProps = {
  tick: { fill: CHART_AXIS_LABEL, fontSize: CHART_FONT },
  tickLine: false,
  axisLine: { stroke: CHART_MUTED },
};
export const chartMargins = { top: 20, right: 8, bottom: 4, left: 0 };
