import React from 'react';
import { CHART_PRIMARY, CHART_PRIMARY_LIGHT, CHART_SECONDARY } from '../constants';

/** Gradient ids shared by every analytics chart — reference as `url(#id)`.
 *  Keeps bar/area fills identical across sections instead of each chart
 *  redeclaring its own gradient. Drop <ChartDefs /> as the first child of a
 *  recharts chart, then fill with the matching id. */
export const GRAD = {
  primaryBar: 'rt-grad-primary-bar',
  primaryArea: 'rt-grad-primary-area',
  revenueArea: 'rt-grad-revenue-area',
} as const;

export const ChartDefs: React.FC = () => (
  <defs>
    {/* Vertical bar fill — solid brand at the cap fading down */}
    <linearGradient id={GRAD.primaryBar} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={CHART_PRIMARY} stopOpacity={0.95} />
      <stop offset="100%" stopColor={CHART_PRIMARY_LIGHT} stopOpacity={0.85} />
    </linearGradient>
    {/* Area-under-line fill — brand tint dissolving into the card */}
    <linearGradient id={GRAD.primaryArea} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={CHART_PRIMARY} stopOpacity={0.22} />
      <stop offset="100%" stopColor={CHART_PRIMARY} stopOpacity={0.01} />
    </linearGradient>
    <linearGradient id={GRAD.revenueArea} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={CHART_SECONDARY} stopOpacity={0.24} />
      <stop offset="100%" stopColor={CHART_SECONDARY} stopOpacity={0.01} />
    </linearGradient>
  </defs>
);
