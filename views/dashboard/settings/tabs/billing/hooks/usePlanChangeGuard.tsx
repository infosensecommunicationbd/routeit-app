import React, { useCallback, useState } from 'react';
import ConfirmDialog from '../../../../../../components/common/ConfirmDialog';
import type { MerchantCatalogPlan } from '../../../../../../services/merchantBilling';
import type { Subscription } from '../../../../../../services/platformBilling';
import { describePrice, formatDate } from '../helpers';

/**
 * A confirmation in front of an in-place plan change.
 *
 * Buying a first plan goes to Stripe checkout, which is its own review
 * screen. But a merchant who already has a Stripe subscription moves plan
 * the moment they click — prorated, no checkout, no summary — and one
 * misclick on the wrong card changed their plan before this existed. The
 * server also clears a scheduled cancellation when a plan changes (the
 * Stripe update sets cancel_at_period_end=false), which nobody was told.
 *
 * The guard mirrors the server's rule for when a click becomes an in-place
 * change: a Stripe-billed subscription on a different plan that has not
 * ended. Anything else falls through to the normal subscribe path, whose
 * own screens (checkout, request dialog) do the explaining there.
 */
export function usePlanChangeGuard(
  subscription: Subscription | null | undefined,
  subscribe: (plan: MerchantCatalogPlan) => void,
  working: boolean,
) {
  const [pendingPlan, setPendingPlan] = useState<MerchantCatalogPlan | null>(null);

  const guardedSubscribe = useCallback(
    (plan: MerchantCatalogPlan) => {
      const current = subscription?.plan;
      const inPlace =
        Boolean(subscription?.is_stripe_billed) &&
        current != null &&
        current.id !== plan.id &&
        subscription?.status !== 'canceled' &&
        !subscription?.canceled_at;
      if (inPlace) {
        setPendingPlan(plan);
      } else {
        subscribe(plan);
      }
    },
    [subscription, subscribe],
  );

  let dialog: React.ReactNode = null;
  if (pendingPlan && subscription?.plan) {
    const price = describePrice(pendingPlan.price_cents, pendingPlan.currency, pendingPlan.interval);
    const trialing = subscription.status === 'trialing';
    dialog = (
      <ConfirmDialog
        open
        title={`Switch to ${pendingPlan.name}?`}
        variant="primary"
        confirmLabel={`Switch to ${pendingPlan.name}`}
        cancelLabel={`Keep ${subscription.plan.name}`}
        isBusy={working}
        onCancel={() => setPendingPlan(null)}
        onConfirm={() => {
          setPendingPlan(null);
          subscribe(pendingPlan);
        }}
        message={
          <div className="space-y-2 text-[12px]">
            <p>
              You move from <strong>{subscription.plan.name}</strong> to{' '}
              <strong>{pendingPlan.name}</strong> ({price.amount}
              {price.per ? ` ${price.per.toLowerCase()}` : ''}) straight away. The change is
              prorated from today, and there is no new checkout — it happens on this page.
            </p>
            {trialing && subscription.trial_ends_at && (
              <p>
                Your free trial still ends on {formatDate(subscription.trial_ends_at)}. Switching
                plans does not restart it.
              </p>
            )}
            {subscription.is_cancel_scheduled && (
              <p>
                You have a cancellation scheduled
                {subscription.cancel_at ? ` for ${formatDate(subscription.cancel_at)}` : ''}.
                Switching plans cancels that cancellation — your subscription will keep renewing
                on the new plan.
              </p>
            )}
          </div>
        }
      />
    );
  }

  return { guardedSubscribe, planChangeDialog: dialog };
}

export default usePlanChangeGuard;
