import React from 'react';
import { Link } from 'react-router-dom';
import type { PlanQuota } from '../../services/planUsage';
import { BILLING_SETTINGS_PATH } from '../../services/planFeatures';
import { formatMerchantShortDate } from '../../utils/date';

interface PlanQuotaChipProps {
  quota: PlanQuota | null;
  /** Plural noun for what is counted, e.g. "orders", "locations". */
  noun: string;
  /** Appended after the count, e.g. "this month". */
  period?: string;
  className?: string;
}

const formatResetDate = (iso: string | null): string | null => {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : formatMerchantShortDate(date);
};

/**
 * "120 of 500 orders left this month" — shown only when the plan actually
 * caps the thing. An unlimited plan (limit null) renders nothing, so pages
 * stay clean for merchants who never think about limits.
 *
 * Turns amber at 20% left and red at zero, with a link to the billing tab
 * once it is worth acting on.
 */
export const PlanQuotaChip: React.FC<PlanQuotaChipProps> = ({ quota, noun, period, className = '' }) => {
  if (!quota || quota.limit === null || quota.remaining === null) return null;

  const { remaining, limit } = quota;
  const exhausted = remaining <= 0;
  const low = !exhausted && remaining <= Math.max(1, Math.floor(limit * 0.2));
  const resets = formatResetDate(quota.resets_at);

  const tone = exhausted
    ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-400/40 dark:bg-red-500/15 dark:text-red-200'
    : low
      ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-200'
      : 'border-gray-200 bg-gray-50 text-gray-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${tone} ${className}`}
      title={resets ? `Resets ${resets}` : undefined}
    >
      <span className="tabular-nums font-semibold">{remaining.toLocaleString()}</span>
      <span>of {limit.toLocaleString()} {noun} left{period ? ` ${period}` : ''}</span>
      {(exhausted || low) && (
        <Link to={BILLING_SETTINGS_PATH} className="font-semibold underline underline-offset-2 hover:no-underline">
          Upgrade
        </Link>
      )}
    </span>
  );
};

export default PlanQuotaChip;
