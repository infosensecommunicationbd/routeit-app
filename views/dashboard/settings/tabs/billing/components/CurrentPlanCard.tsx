import React from 'react';
import {
  describeTrialRemaining,
  isTrialEndingSoon,
  SUBSCRIPTION_STATUS_STYLES,
  type Subscription,
} from '../../../../../../services/platformBilling';
import { describePrice, formatDate } from '../helpers';

interface CurrentPlanCardProps {
  subscription: Subscription | null;
  /**
   * Drop the card's own border and background.
   *
   * Set when the caller wraps this together with SubscriptionControls in
   * one surface — two nested bordered boxes read as a rendering bug.
   */
  bare?: boolean;
}

/**
 * What the merchant is on right now.
 *
 * A merchant on no plan is told so plainly, with the honest consequence
 * (the dashboard is locked until they pick one) rather than an empty card.
 */
export const CurrentPlanCard: React.FC<CurrentPlanCardProps> = ({ subscription, bare = false }) => {
  const shell = bare
    ? ''
    : 'rounded-xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900';

  if (!subscription || !subscription.plan) {
    return (
      <div className={`p-6 ${shell}`}>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Current plan</p>
        <h3 className="mt-1 text-lg font-bold text-gray-900 dark:text-white">No plan yet</h3>
        <p className="mt-2 max-w-lg text-[12px] text-gray-500 dark:text-slate-400">
          Your dashboard stays locked until you choose a plan below.
        </p>
      </div>
    );
  }

  const price = describePrice(subscription.effective_price_cents, subscription.currency, subscription.plan.interval);
  const negotiated = subscription.price_cents_override !== null;
  const trialing = subscription.status === 'trialing';

  // A taken discount campaign changes what the merchant actually pays, and
  // the plan price alone does not say so — a founding merchant shown the
  // full $219 cannot tell whether their half price survived a plan change.
  // Work it out from the campaign's own terms (the percent), not the
  // granted snapshot, which was priced against the plan they took the
  // offer on and goes stale the moment they move.
  const discountOffer = (subscription.offers ?? []).find(
    (offer) => offer.status !== 'released' && (offer.type === 'percent_off' || offer.type === 'amount_off'),
  );
  const discountedCents =
    discountOffer?.value && subscription.effective_price_cents > 0
      ? discountOffer.type === 'percent_off'
        ? Math.round((subscription.effective_price_cents * (100 - discountOffer.value)) / 100)
        : Math.max(0, subscription.effective_price_cents - discountOffer.value)
      : null;
  const discountedPrice =
    discountedCents !== null && discountedCents < subscription.effective_price_cents
      ? describePrice(discountedCents, subscription.currency, subscription.plan.interval)
      : null;

  const rows: Array<{ label: string; value: string }> = [
    trialing
      ? {
          label: 'Trial ends',
          // The date alone makes a merchant do the arithmetic. The count is
          // the thing they actually want to know.
          value: [formatDate(subscription.trial_ends_at), describeTrialRemaining(subscription.trial_days_remaining)]
            .filter(Boolean)
            .join(' · '),
        }
      : { label: 'Current period ends', value: formatDate(subscription.current_period_end) },
    // Seats are the plan's team-seats limit; null is unlimited (every
    // plan currently sold), which is what the pricing page promises.
    { label: 'Seats', value: subscription.seats === null ? 'Unlimited' : String(subscription.seats) },
    // The method, not a claim about a stored card: a trial asks for no card
    // at all, so "Card on file" told trialing merchants something untrue.
    { label: 'Billing', value: subscription.collection_method === 'stripe' ? 'Card (Stripe)' : 'Invoiced' },
  ];
  if (subscription.cancel_at) {
    rows.push({ label: 'Ends', value: formatDate(subscription.cancel_at) });
  }
  if (subscription.bonus_days_granted > 0) {
    // Free time somebody deliberately gave them. Shown so a renewal date
    // that moved has a visible reason rather than looking like a glitch.
    rows.push({ label: 'Bonus days', value: `+${subscription.bonus_days_granted}` });
  }

  return (
    <div className={shell}>
      <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Current plan</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">{subscription.plan.name}</h3>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${SUBSCRIPTION_STATUS_STYLES[subscription.status]}`}>
              {subscription.status_label}
            </span>
            {trialing && describeTrialRemaining(subscription.trial_days_remaining) && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                  isTrialEndingSoon(subscription.trial_days_remaining)
                    ? 'bg-amber-50 text-amber-800 ring-amber-200'
                    : 'bg-blue-50 text-blue-700 ring-blue-200'
                }`}
              >
                {describeTrialRemaining(subscription.trial_days_remaining)}
              </span>
            )}
            {negotiated && (
              <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 ring-1 ring-violet-200">
                Negotiated price
              </span>
            )}
          </div>
          {subscription.status === 'past_due' && (
            <p className="mt-2 text-[12px] font-medium text-amber-700 dark:text-amber-300">
              A payment is overdue. Your plan keeps working while we sort it out. See the invoices below.
            </p>
          )}
          {subscription.is_cancel_scheduled && (
            <p className="mt-2 text-[12px] font-medium text-amber-700 dark:text-amber-300">
              This plan ends on {formatDate(subscription.cancel_at)}. You keep everything until then — use
              “Keep my subscription” below if you change your mind.
            </p>
          )}
        </div>
        <div className="text-left sm:text-right">
          <p className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">{price.amount}</p>
          {price.per && <p className="text-[12px] text-gray-500 dark:text-slate-400">{price.per}</p>}
          {discountedPrice && discountOffer && (
            <p className="mt-1 text-[12px] font-semibold text-emerald-600 dark:text-emerald-400">
              {discountOffer.type === 'percent_off' ? `${discountOffer.value}% off` : 'Discount applied'}
              {' — you pay '}
              {discountedPrice.amount}
              {discountedPrice.per ? ` ${discountedPrice.per.toLowerCase()}` : ''}
              {trialing ? ' after your trial' : ''}
            </p>
          )}
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-gray-100 px-6 py-4 sm:grid-cols-4 dark:border-slate-800">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-[11px] font-medium text-gray-400 dark:text-slate-500">{row.label}</dt>
            <dd className="mt-0.5 text-[13px] font-semibold text-gray-800 dark:text-slate-200">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
