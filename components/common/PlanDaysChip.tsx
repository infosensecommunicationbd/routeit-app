import React from 'react';
import { Link } from 'react-router-dom';
import { BILLING_SETTINGS_PATH, useSessionPlan } from '../../services/planFeatures';
import { describeTrialRemaining, isTrialEndingSoon } from '../../services/platformBilling';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days until an ISO date, floored like the server's trial count. */
const daysUntil = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const end = new Date(iso).getTime();
  if (Number.isNaN(end)) return null;
  return Math.max(0, Math.floor((end - Date.now()) / DAY_MS));
};

/**
 * "Trial · 52 days left" in the dashboard header, so the countdown is in
 * view on every page rather than only on the billing tab.
 *
 * A paid plan shows the days left in its current period instead. Nothing is
 * shown without a plan, or for a plan billed by agreement (no period end).
 * Uses the same wording as the billing tab (`describeTrialRemaining`); a
 * trial turns amber on the same day the billing badge does.
 */
export const PlanDaysChip: React.FC<{ className?: string }> = ({ className = '' }) => {
  const plan = useSessionPlan();
  if (!plan || plan.key === null) return null;

  const trialing = plan.status === 'trialing';
  const days = trialing ? plan.trial_days_remaining ?? daysUntil(plan.trial_ends_at) : daysUntil(plan.current_period_end);
  const remaining = describeTrialRemaining(days);
  if (!remaining) return null;

  // A paid period renews on its own, so only a trial earns the warning tone.
  const soon = trialing && isTrialEndingSoon(days);
  const tone = soon
    ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-200'
    : trialing
      ? 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-400/40 dark:bg-blue-500/15 dark:text-blue-200'
      : 'border-gray-200 bg-gray-50 text-gray-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';

  return (
    <Link
      to={BILLING_SETTINGS_PATH}
      title={trialing ? 'Free trial — manage your plan' : 'Current billing period — manage your plan'}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-80 ${tone} ${className}`}
    >
      <span className="font-semibold">{trialing ? 'Trial' : plan.name}</span>
      <span aria-hidden="true">·</span>
      <span className="tabular-nums">{trialing ? remaining : `${remaining} in period`}</span>
    </Link>
  );
};

export default PlanDaysChip;
