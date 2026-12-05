import React, { useMemo, useState } from 'react';
import type { MerchantCatalogPlan } from '../../../../../../services/merchantBilling';
import type { FeatureDefinition } from '../../../../../../services/platformBilling';
import HoverTooltip from '../../../../../../components/common/HoverTooltip';
import { describePrice, groupFeatures, planHighlights } from '../helpers';

interface PlanCatalogProps {
  plans: MerchantCatalogPlan[];
  features: FeatureDefinition[];
  /** Whether a request is already waiting, which locks the request path. */
  hasOpenRequest: boolean;
  canManage: boolean;
  /** False on a deployment with no Stripe keys: everything falls back to requests. */
  stripeEnabled: boolean;
  /**
   * Whether this merchant's one free trial is unused. Plans with trial days
   * then offer "Start free trial" — and, with no online payment, that trial
   * is the one thing that can be started without asking an admin.
   */
  trialAvailable?: boolean;
  /** A Stripe call is in flight — disable the buy buttons, not the page. */
  working: boolean;
  /** Buy this plan now. Only offered on plans the server marked purchasable. */
  onSubscribe: (plan: MerchantCatalogPlan) => void;
  /** Ask an admin for this plan. The path for private and custom plans. */
  onChoose: (plan: MerchantCatalogPlan) => void;
}

const Tick: React.FC = () => (
  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100" aria-label="Included">
    <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  </span>
);

const Dash: React.FC = () => (
  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gray-100 text-gray-400 ring-1 ring-gray-200 dark:bg-slate-800 dark:ring-slate-700" aria-label="Not included">
    <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 12h12" />
    </svg>
  </span>
);

/**
 * Every plan the merchant could be on, side by side, with the one they are
 * on marked. Cards lead with the handful of things that differ; the full
 * comparison is a toggle away so the page does not open on a wall of ticks.
 */
export const PlanCatalog: React.FC<PlanCatalogProps> = ({
  plans,
  features,
  hasOpenRequest,
  canManage,
  stripeEnabled,
  trialAvailable = false,
  working,
  onSubscribe,
  onChoose,
}) => {
  const [showComparison, setShowComparison] = useState(false);
  const groups = useMemo(() => groupFeatures(features), [features]);

  if (plans.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-[13px] text-gray-500 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
        No plans are on offer right now. Contact support if you would like to change what you are on.
      </div>
    );
  }

  const columns = plans.length >= 3 ? 'lg:grid-cols-3' : plans.length === 2 ? 'sm:grid-cols-2' : '';

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Plans</h3>
          <p className="text-[12px] text-gray-500 dark:text-slate-400">
            {stripeEnabled
              ? 'Move up or down whenever you like. Changes take effect straight away and are prorated.'
              : 'Ask to move up or down at any time. A person reviews every request, usually within one business day.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowComparison((value) => !value)}
          aria-expanded={showComparison}
          className="text-[12px] font-semibold text-[#2548AB] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/40"
        >
          {showComparison ? 'Hide full comparison' : 'Compare everything'}
        </button>
      </div>

      <div className={`grid grid-cols-1 gap-4 ${columns}`}>
        {plans.map((plan) => {
          const price = describePrice(plan.price_cents, plan.currency, plan.interval);
          const highlights = planHighlights(plan.features, features);

          // Buy directly when the server says the plan is actually live in
          // Stripe. A plan that is priced but not yet pushed falls back to
          // the request path rather than showing a button that 422s.
          const offersTrial = trialAvailable && plan.trial_days > 0 && !plan.is_current;
          // With no online payment, a plan's free trial can still be started
          // on the spot; everything else falls back to a request.
          const buyable = !plan.is_current && (stripeEnabled ? plan.is_purchasable : offersTrial);
          // An open request only blocks the request path. It has no bearing
          // on buying: a merchant who gave up waiting and paid should not be
          // stopped by their own pending ticket.
          const locked = buyable
            ? !canManage || working
            : !canManage || hasOpenRequest || plan.is_current;

          return (
            <div
              key={plan.id}
              className={`flex flex-col rounded-xl border bg-white p-5 shadow-sm dark:bg-slate-900 ${
                plan.is_current
                  ? 'border-[#2548AB] ring-2 ring-[#2548AB]/15'
                  : 'border-gray-200 dark:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-base font-bold text-gray-900 dark:text-white">{plan.name}</h4>
                  {plan.description && <p className="mt-1 text-[12px] text-gray-500 dark:text-slate-400">{plan.description}</p>}
                </div>
                {plan.is_current && (
                  <span className="shrink-0 rounded-full bg-[#2548AB] px-2.5 py-0.5 text-[11px] font-semibold text-white">Your plan</span>
                )}
              </div>

              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">{price.amount}</span>
                {price.per && <span className="text-[12px] text-gray-500 dark:text-slate-400">{price.per}</span>}
              </div>
              {offersTrial && (
                <p className="mt-0.5 text-[11px] text-gray-400 dark:text-slate-500">{plan.trial_days}-day free trial, then {price.amount}{price.per ? ` ${price.per}` : ''}</p>
              )}

              <ul className="mt-4 flex-1 space-y-2">
                {highlights.map((label) => (
                  <li key={label} className="flex items-center gap-2 text-[12px] text-gray-700 dark:text-slate-300">
                    <Tick />
                    {label}
                  </li>
                ))}
                {highlights.length === 0 && (
                  <li className="text-[12px] text-gray-400 dark:text-slate-500">The essentials, nothing gated.</li>
                )}
              </ul>

              <button
                type="button"
                disabled={locked}
                onClick={() => (buyable ? onSubscribe(plan) : onChoose(plan))}
                className={`mt-5 w-full rounded-xl px-4 py-2 text-[12px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/40 ${
                  plan.is_current
                    ? 'cursor-default border border-gray-200 text-gray-400 dark:border-slate-700 dark:text-slate-500'
                    : locked
                      ? 'cursor-not-allowed border border-gray-200 text-gray-400 dark:border-slate-700 dark:text-slate-500'
                      : 'bg-[#2548AB] text-white hover:bg-[#1e3b8f]'
                }`}
              >
                {plan.is_current
                  ? 'Current plan'
                  : buyable
                    ? offersTrial
                      ? `Start ${plan.trial_days}-day free trial`
                      : 'Subscribe'
                    : plan.interval === 'none'
                      ? 'Ask about this plan'
                      : 'Request this plan'}
              </button>
              {buyable && stripeEnabled && (
                <p className="mt-2 text-center text-[11px] text-gray-400 dark:text-slate-500">
                  Secure checkout. Cancel any time.
                </p>
              )}
            </div>
          );
        })}
      </div>

      {stripeEnabled && (
        // Prices are quoted in dollars everywhere in the product, but Stripe
        // presents and charges in the merchant's local currency when it can
        // (a configured currency option, or its own conversion). A merchant
        // who meets a taka/rupee figure for the first time on the checkout
        // page reads it as a price change, so say it here, where the dollar
        // price is doing the persuading.
        <p className="mt-3 text-[11px] text-gray-400 dark:text-slate-500">
          Prices are shown in US dollars. At checkout, Stripe may charge your card in your local
          currency at the day's exchange rate — the checkout page always shows the exact amount
          before you confirm.
        </p>
      )}

      {showComparison && (
        <div className="mt-4 overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <table className="w-full min-w-[560px] border-collapse text-[12px]">
            <thead className="bg-gray-50 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Feature</th>
                {plans.map((plan) => (
                  <th key={plan.id} className="px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-gray-600 dark:text-slate-300">
                    {plan.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => (
                <React.Fragment key={group.group}>
                  <tr className="bg-gray-50/70 dark:bg-slate-800/40">
                    <td colSpan={plans.length + 1} className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                      {group.group}
                    </td>
                  </tr>
                  {group.rows.map((feature) => (
                    <tr key={feature.key} className="border-t border-gray-100 dark:border-slate-800">
                      <td className="px-4 py-2.5 text-gray-800 dark:text-slate-200">
                        <span className="inline-flex items-center gap-1.5 align-middle">
                          {feature.label}
                          {feature.description && (
                            // Same "?" affordance the public pricing table uses,
                            // rendered through the portal tooltip so the table's
                            // horizontal scroll container cannot clip it.
                            <HoverTooltip content={feature.description} label={feature.description}>
                              <span
                                tabIndex={0}
                                className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full bg-gray-100 text-[10px] font-bold text-gray-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/40 dark:bg-slate-800 dark:text-slate-500"
                              >
                                ?
                              </span>
                            </HoverTooltip>
                          )}
                        </span>
                        {feature.is_service && (
                          <span className="ml-2 rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-500 dark:bg-slate-800 dark:text-slate-400">
                            Delivered by our team
                          </span>
                        )}
                      </td>
                      {plans.map((plan) => {
                        const grant = plan.features[feature.key];
                        let cell: React.ReactNode;
                        if (!grant || !grant.configured || (!feature.is_limit && !grant.enabled)) {
                          cell = <Dash />;
                        } else if (feature.is_limit) {
                          cell = (
                            <span className="rounded-md bg-gray-50 px-2 py-0.5 text-[11px] font-semibold text-gray-700 ring-1 ring-gray-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
                              {grant.limit_value === null ? 'Unlimited' : `Up to ${grant.limit_value.toLocaleString()}`}
                            </span>
                          );
                        } else {
                          cell = <Tick />;
                        }
                        return (
                          <td key={plan.id} className={`px-4 py-2.5 text-center ${plan.is_current ? 'bg-[#2548AB]/[0.03]' : ''}`}>
                            {cell}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
