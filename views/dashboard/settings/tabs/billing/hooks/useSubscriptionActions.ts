import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cancelSubscription,
  pauseSubscription,
  unpauseSubscription,
  clearCheckoutReturn,
  openBillingPortal,
  readCheckoutReturn,
  resumeSubscription,
  startCheckout,
  SubscriptionActionError,
  syncSubscription,
} from '../../../../../../services/merchantSubscription';
import { formatMerchantDate, parseServerDate } from '../../../../../../utils/date';
import type { MerchantCatalogPlan } from '../../../../../../services/merchantBilling';
import type { BillingNotice } from './useBillingTab';

/**
 * The money-moving half of the billing tab: buy, manage card, cancel, resume.
 *
 * Kept apart from `useBillingTab`, which loads and renders. These actions all
 * end in a Stripe redirect or a state change the server owns, and they need
 * their own busy flag — a merchant should not see the whole tab greyed out
 * because one card is opening a portal link.
 *
 * ## The checkout round trip
 *
 * Stripe takes the merchant away and sends them back with `?checkout=success`.
 * The webhook that actually updates the subscription usually lands first, but
 * "usually" is not good enough for somebody who has just paid, so on return we
 * ask the server to pull from Stripe and then reload. `syncSubscription` never
 * throws — a sync that could not reach Stripe means "still confirming", not an
 * error to show someone who just handed over money.
 *
 * ## Why every action reloads rather than patching state
 *
 * A subscription change moves several things at once: the plan card, the
 * catalog's current-plan marker, the invoice list, the usage meters and the
 * session's feature grants. The server knows all of them; the client guessing
 * at any one is how the tab ends up internally inconsistent.
 */
export interface SubscriptionActions {
  /** True while a Stripe call is in flight. Disables the action buttons. */
  working: boolean;
  /** Set while returning from Stripe and waiting for the subscription to catch up. */
  confirming: boolean;
  subscribe: (plan: MerchantCatalogPlan, promotionCode?: string) => Promise<void>;
  manageBilling: () => Promise<void>;
  cancel: () => Promise<void>;
  resume: () => Promise<void>;
  /** Stop collection, keeping the plan and price. Optionally scheduled. */
  pause: (resumeOn?: string) => Promise<void>;
  unpause: () => Promise<void>;
}

export function useSubscriptionActions(
  reload: () => Promise<void>,
  notify: (notice: BillingNotice) => void,
): SubscriptionActions {
  const [working, setWorking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // Strict mode mounts effects twice; without this the return handler runs
  // two syncs and shows the success banner twice for one payment.
  const handledReturn = useRef(false);

  useEffect(() => {
    if (handledReturn.current) return;
    const outcome = readCheckoutReturn();
    if (!outcome) return;

    handledReturn.current = true;
    clearCheckoutReturn();

    if (outcome === 'cancelled') {
      notify({ tone: 'error', text: 'Checkout cancelled. Nothing has been charged.' });
      return;
    }

    setConfirming(true);
    void (async () => {
      const synced = await syncSubscription();
      await reload();
      setConfirming(false);
      notify(
        synced
          ? { tone: 'success', text: 'Payment received. Your new plan is active.' }
          : {
              tone: 'success',
              text: 'Payment received. We are confirming it with our payment provider — this page will catch up shortly.',
            },
      );
    })();
  }, [reload, notify]);

  const run = useCallback(
    async (action: () => Promise<void>, fallback: string) => {
      setWorking(true);
      try {
        await action();
      } catch (e) {
        const text =
          e instanceof SubscriptionActionError || e instanceof Error ? e.message : fallback;
        notify({ tone: 'error', text });
      } finally {
        setWorking(false);
      }
    },
    [notify],
  );

  const subscribe = useCallback(
    (plan: MerchantCatalogPlan, promotionCode?: string) =>
      run(async () => {
        const result = await startCheckout(plan.id, promotionCode);

        if (result.trial_started) {
          await reload();
          // The days the server actually granted, not the catalog figure.
          const days = result.trial_days ?? plan.trial_days;
          notify({ tone: 'success', text: `Your ${days}-day free trial of ${plan.name} has started.` });
          return;
        }

        // An existing Stripe subscription moves plan in place — prorated, card
        // already on file, no checkout page. Assuming a URL is always there is
        // how an upgrade silently does nothing.
        if (result.changed_in_place || !result.checkout_url) {
          await reload();
          notify({ tone: 'success', text: `You are now on ${plan.name}. The change is prorated from today.` });
          return;
        }

        // Full navigation, not window.open: a popup blocker silently eating
        // the checkout looks to the merchant like a button that does nothing.
        window.location.assign(result.checkout_url);
      }, 'Could not start the checkout.'),
    [run, reload, notify],
  );

  const manageBilling = useCallback(
    () =>
      run(async () => {
        window.location.assign(await openBillingPortal());
      }, 'Could not open the billing portal.'),
    [run],
  );

  const cancel = useCallback(
    () =>
      run(async () => {
        const { ends_at } = await cancelSubscription();
        await reload();
        notify({
          tone: 'success',
          text: ends_at
            ? `Your subscription will end on ${formatMerchantDate(parseServerDate(ends_at))}. You keep full access until then.`
            : 'Your subscription will end at the close of this billing period.',
        });
      }, 'Could not cancel the subscription.'),
    [run, reload, notify],
  );

  const resume = useCallback(
    () =>
      run(async () => {
        await resumeSubscription();
        await reload();
        notify({ tone: 'success', text: 'Your subscription will continue. Nothing else changes.' });
      }, 'Could not resume the subscription.'),
    [run, reload, notify],
  );

  const pause = useCallback(
    (resumeOn?: string) =>
      run(async () => {
        const { resumes_at } = await pauseSubscription(resumeOn);
        await reload();
        notify({
          tone: 'success',
          text: resumes_at
            ? `Paused. Billing restarts on ${formatMerchantDate(parseServerDate(resumes_at))}.`
            : 'Paused. Nothing will be charged until you start again — your plan and price are held for you.',
        });
      }, 'Could not pause the subscription.'),
    [run, reload, notify],
  );

  const unpause = useCallback(
    () =>
      run(async () => {
        await unpauseSubscription();
        await reload();
        notify({ tone: 'success', text: 'Welcome back. Your plan is active again.' });
      }, 'Could not restart the subscription.'),
    [run, reload, notify],
  );

  return { working, confirming, subscribe, manageBilling, cancel, resume, pause, unpause };
}
