import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import InlineLoader from '../../../../components/common/InlineLoader';
import MerchantStripeControls from './MerchantStripeControls';
import { formatAdminDateTime } from '../../formatters';
import { formatCentsAsCurrency } from '../../../../utils/money';
import {
  fetchMerchantBilling,
  formatPlanPrice,
  SUBSCRIPTION_STATUS_STYLES,
  type MerchantBillingDetail,
  describeTrialRemaining,
} from '../../../../services/platformBilling';

/**
 * What this merchant is on, what it grants them, and how much of it they use.
 *
 * Replaces the previous version, which rendered hardcoded caps labelled
 * "Sample" against a disabled Upgrade button because no billing system
 * existed. Every figure here is now real, including the honest ones:
 *
 *  - A merchant on no plan is not restricted. The tab says so rather than
 *    showing an empty plan card, because "no plan" is a real and currently
 *    common state, not a missing value.
 *  - A limit of null is unlimited, shown as "No limit" rather than a blank.
 *  - A usage count that could not be read shows as "—", never as 0.
 */

const formatDate = (iso: string | null | undefined): string => formatAdminDateTime(iso);

const MerchantPlanTab: React.FC<{ merchantId: string; merchantName: string }> = ({ merchantId, merchantName }) => {
  const [data, setData] = useState<MerchantBillingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchMerchantBilling(merchantId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load billing for this merchant.');
    } finally {
      setLoading(false);
    }
  }, [merchantId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="py-8">
        <InlineLoader message="Loading plan…" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium">{error}</span>
          <button type="button" onClick={() => void load()} className="font-semibold underline">
            Retry
          </button>
        </div>
      </div>
    );
  }

  const subscription = data?.subscription ?? null;
  const usage = data?.usage ?? {};
  const entitlements = data?.entitlements ?? {};
  const noPlansExist = (data?.plans.length ?? 0) === 0;

  return (
    <div className="space-y-4">
      {/* ---- Plan card ---- */}
      <div className="rounded-lg border border-gray-200 bg-white p-4">
        {subscription ? (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold tracking-wider text-gray-400">Current plan</p>
                <p className="mt-1 text-lg font-bold text-gray-900">{subscription.plan?.name ?? 'Unknown plan'}</p>
                <p className="text-[11px] text-gray-500">
                  {subscription.plan
                    ? formatPlanPrice(
                        subscription.effective_price_cents,
                        subscription.currency,
                        subscription.plan.interval,
                        formatCentsAsCurrency,
                      )
                    : '-'}
                  {subscription.price_cents_override !== null && (
                    <span className="ml-1.5 rounded bg-violet-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-violet-700">
                      Negotiated
                    </span>
                  )}
                </p>
              </div>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${SUBSCRIPTION_STATUS_STYLES[subscription.status]}`}
              >
                {subscription.status_label}
              </span>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-gray-100 pt-3 text-[11px] sm:grid-cols-3">
              <div>
                <dt className="text-gray-400">Seats</dt>
                <dd className="font-semibold text-gray-900">{subscription.seats ?? 'Unlimited'}</dd>
              </div>
              {/* While trialing, the period end IS the trial end shown
                  right below — printing it twice as "Renews" and
                  "Trial ends" made one date look like two events. */}
              {subscription.status !== 'trialing' && (
                <div>
                  <dt className="text-gray-400">Renews</dt>
                  <dd className="font-semibold text-gray-900">{formatDate(subscription.current_period_end)}</dd>
                </div>
              )}
              {subscription.trial_ends_at && (
                <div>
                  <dt className="text-gray-400">Trial ends</dt>
                  <dd className="font-semibold text-gray-900">
                    {formatDate(subscription.trial_ends_at)}
                    {describeTrialRemaining(subscription.trial_days_remaining) && (
                      <span
                        className={
                          (subscription.trial_days_remaining ?? 99) <= 3
                            ? 'ml-1.5 font-semibold text-amber-600'
                            : 'ml-1.5 font-medium text-blue-600'
                        }
                      >
                        ({describeTrialRemaining(subscription.trial_days_remaining)})
                      </span>
                    )}
                  </dd>
                </div>
              )}
              {subscription.cancel_at && (
                <div>
                  <dt className="text-gray-400">Ends</dt>
                  <dd className="font-semibold text-amber-700">{formatDate(subscription.cancel_at)}</dd>
                </div>
              )}
            </dl>

            {subscription.notes && (
              <p className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-[11px] text-gray-600">{subscription.notes}</p>
            )}
          </>
        ) : (
          <>
            <p className="text-[10px] font-semibold tracking-wider text-gray-400">Current plan</p>
            <p className="mt-1 text-lg font-bold text-gray-900">Not on a plan</p>
            <p className="mt-1 text-[11px] leading-relaxed text-gray-500">
              {noPlansExist
                ? 'No plans exist yet. This merchant is locked out of their dashboard until a plan is created and they start a trial or subscribe.'
                : 'This merchant is locked out of their dashboard until they start a trial, subscribe, or you assign them a plan.'}
            </p>
          </>
        )}

        <Link
          to="/admin/subscriptions"
          className="mt-4 inline-block rounded-lg border border-gray-200 px-3 py-1.5 text-[11px] font-semibold text-gray-600 transition hover:border-gray-400 hover:text-gray-900"
        >
          {subscription ? 'Manage subscription' : 'Assign a plan'}
        </Link>
      </div>

      {/* Sync, bonus days and cancellation. Sits under the plan card
          because the person deciding to grant free days is already
          looking at what the merchant is on. */}
      <MerchantStripeControls
        tenantId={merchantId}
        subscription={subscription}
        onChanged={() => void load()}
      />

      {/* ---- Usage against limits ---- */}
      <div>
        <h4 className="mb-2 text-[10px] font-semibold tracking-wider text-gray-400">Usage against limits</h4>
        <div className="space-y-2">
          {Object.entries(usage).map(([key, entry]) => {
            const label = key
              .replace(/_/g, ' ')
              .replace(/^./, (character) => character.toUpperCase());

            return (
              <div
                key={key}
                className={`rounded-lg border p-3 ${
                  entry.over_limit ? 'border-amber-200 bg-amber-50' : 'border-gray-100 bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-gray-700">{label}</span>
                  <span className="font-semibold tabular-nums text-gray-900">
                    {/* Null usage is unknown, not zero. */}
                    {entry.usage === null ? '—' : entry.usage.toLocaleString()}
                    <span className="text-gray-400">
                      {' / '}
                      {entry.limit === null ? 'No limit' : entry.limit.toLocaleString()}
                    </span>
                  </span>
                </div>
                {entry.over_limit && (
                  <p className="mt-1 text-[10px] font-semibold text-amber-700">
                    Over limit — {entry.enforcement === 'block' ? 'new ones are blocked' : 'allowed with a warning'}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ---- Features ---- */}
      <div>
        <h4 className="mb-2 text-[10px] font-semibold tracking-wider text-gray-400">Features</h4>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {Object.entries(entitlements)
            .filter(([key]) => !(key in usage))
            .map(([key, entitlement]) => {
              const label = key.replace(/_/g, ' ').replace(/^./, (character) => character.toUpperCase());

              return (
                <div key={key} className="flex items-center gap-2 rounded-lg border border-gray-100 px-3 py-2">
                  <span
                    aria-hidden
                    className={`h-2 w-2 shrink-0 rounded-full ${entitlement.enabled ? 'bg-emerald-500' : 'bg-gray-300'}`}
                  />
                  <span className="text-[11px] font-medium text-gray-700">{label}</span>
                  {entitlement.source === 'no_subscription' && (
                    <span className="ml-auto text-[9px] font-semibold uppercase tracking-wider text-gray-400">
                      No plan
                    </span>
                  )}
                </div>
              );
            })}
        </div>
        <p className="mt-2 text-[10px] italic text-gray-400">
          {subscription
            ? `Granted by the ${subscription.plan?.name ?? 'current'} plan.`
            : `${merchantName} has no plan, so nothing is withheld.`}
        </p>
      </div>
    </div>
  );
};

export default MerchantPlanTab;
