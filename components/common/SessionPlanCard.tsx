import React from 'react';
import { Link } from 'react-router-dom';
import { BILLING_SETTINGS_PATH, SUBSCRIBE_PATH, useSessionPlan } from '../../services/planFeatures';
import { SUBSCRIPTION_STATUS_STYLES } from '../../services/platformBilling';
import { formatMerchantDate } from '../../utils/date';

const formatDate = (iso: string | null | undefined): string | null => {
  if (!iso) return null;
  const date = new Date(iso);
  // The merchant's calendar day, in the same form as every other date on
  // the page: the browser's own clock printed "12/18/2026" for a trial that
  // ends on the 17th where the merchant is.
  return Number.isNaN(date.getTime()) ? null : formatMerchantDate(date);
};

/**
 * The merchant's plan at a glance, from the session block.
 *
 * Deliberately small: name, state, the next date that matters, and the way
 * to the full billing page. Usage, invoices and plan changes live there.
 */
export const SessionPlanCard: React.FC = () => {
  const plan = useSessionPlan();
  const onPlan = plan !== null && plan.key !== null;
  const statusKey = plan?.status ?? 'none';
  const trialEnds = formatDate(plan?.trial_ends_at);
  const renews = formatDate(plan?.current_period_end);

  return (
    <div className="rounded-xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Your plan</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              {onPlan ? plan.name : 'No plan assigned'}
            </h3>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${SUBSCRIPTION_STATUS_STYLES[statusKey]}`}>
              {onPlan ? plan.status_label : 'Not chosen'}
            </span>
          </div>
          <p className="mt-1 text-[12px] text-gray-500 dark:text-slate-400">
            {!onPlan && 'Choose a plan to open your dashboard.'}
            {onPlan && plan.status === 'trialing' && trialEnds && `Free trial ends ${trialEnds}.`}
            {onPlan && plan.status !== 'trialing' && renews && `Current period ends ${renews}.`}
            {onPlan && plan.status !== 'trialing' && !renews && 'Billed by agreement.'}
          </p>
        </div>
        <Link
          to={onPlan ? BILLING_SETTINGS_PATH : SUBSCRIBE_PATH}
          className="inline-flex items-center justify-center rounded-xl bg-[#2548AB] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[#1e3b8f] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/40"
        >
          {onPlan ? 'Manage plan' : 'See plans'}
        </Link>
      </div>
    </div>
  );
};

export default SessionPlanCard;
