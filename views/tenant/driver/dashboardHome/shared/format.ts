/** Shared formatting helpers for the driver dashboard widgets. */

import { formatMoney, formatUsd } from '../../../../../utils/money';

/** Format a driver-dashboard money value through the shared money helpers so
 *  Home matches the Earnings page (no bespoke rounding). Pass the earnings
 *  summary's `currency` code for summary-derived figures to honour the tenant
 *  currency; omit it (no currency context) to fall back to USD. */
export const currency = (n: number, code?: string | null) =>
  code ? formatMoney(n, code) : formatUsd(n);

export const pct = (n: number) => `${Math.round(n)}%`;

/** First token of a display name, or '' when unknown. */
export const firstNameOf = (name?: string | null) => name?.trim().split(/\s+/)[0] || '';
