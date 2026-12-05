import React, { useState } from 'react';
import ConfirmDialog from '../../../../../../components/common/ConfirmDialog';
import type { Subscription } from '../../../../../../services/platformBilling';
import { formatDate } from '../helpers';

interface SubscriptionControlsProps {
  subscription: Subscription | null;
  /** False on a deployment with no Stripe keys — nothing here can work. */
  stripeEnabled: boolean;
  canManage: boolean;
  working: boolean;
  onManageBilling: () => void;
  onCancel: () => void;
  onResume: () => void;
  onPause: () => void;
  onUnpause: () => void;
}

/**
 * The buttons a merchant presses to look after their own subscription.
 *
 * Deliberately three narrow actions rather than one settings screen: update
 * the card, stop, or undo stopping. Everything else — invoices, receipts,
 * payment history — lives behind "Manage billing", which is Stripe's hosted
 * portal and stays current with card-network rules without anyone here
 * maintaining it.
 *
 * ## Cancel is confirmed, and says what actually happens
 *
 * The confirmation names the date access really ends and states plainly that
 * nothing is deleted. A cancel dialog that only says "are you sure" makes
 * people assume the worst — that their order history goes with it — and the
 * ones who assume that are the ones who charge back rather than cancel.
 *
 * ## A scheduled cancellation shows Resume, not Cancel
 *
 * Offering "cancel" to somebody who has already cancelled is how a merchant
 * ends up clicking it twice, getting an error, and opening a support ticket.
 */
export const SubscriptionControls: React.FC<SubscriptionControlsProps> = ({
  subscription,
  stripeEnabled,
  canManage,
  working,
  onManageBilling,
  onCancel,
  onResume,
  onPause,
  onUnpause,
}) => {
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [confirmingPause, setConfirmingPause] = useState(false);

  // Nothing to manage until there is a Stripe-billed subscription. A manually
  // invoiced merchant is handled by a person, and a portal button that opens
  // an empty Stripe page would just be confusing.
  if (!subscription || !subscription.is_stripe_billed || !stripeEnabled) return null;

  const scheduled = subscription.is_cancel_scheduled;
  const paused = subscription.status === 'paused';
  const endsAt = formatDate(subscription.cancel_at ?? subscription.current_period_end);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 px-6 py-4 dark:border-slate-800">
        <button
          type="button"
          disabled={!canManage || working}
          onClick={onManageBilling}
          className="rounded-xl border border-gray-200 px-4 py-2 text-[12px] font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Manage billing
        </button>

        {paused ? (
          <button
            type="button"
            disabled={!canManage || working}
            onClick={onUnpause}
            className="rounded-xl bg-[#2548AB] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[#1e3b8f] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Start my subscription again
          </button>
        ) : scheduled ? (
          <button
            type="button"
            disabled={!canManage || working}
            onClick={onResume}
            className="rounded-xl bg-[#2548AB] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[#1e3b8f] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Keep my subscription
          </button>
        ) : (
          <>
            {/* Offered BEFORE cancel, and worded as the softer option,
                because for a seasonal merchant it usually is the one they
                actually want — cancelling loses their plan and price. */}
            <button
              type="button"
              disabled={!canManage || working}
              onClick={() => setConfirmingPause(true)}
              className="rounded-xl border border-gray-200 px-4 py-2 text-[12px] font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Pause instead
            </button>
          <button
            type="button"
            disabled={!canManage || working}
            onClick={() => setConfirmingCancel(true)}
            className="rounded-xl border border-gray-200 px-4 py-2 text-[12px] font-semibold text-gray-500 transition hover:border-rose-200 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-400 dark:hover:border-rose-900/60 dark:hover:text-rose-300"
          >
            Cancel subscription
          </button>
          </>
        )}

        <p className="ml-auto text-[11px] text-gray-400 dark:text-slate-500">
          {paused ? 'Paused — nothing is being charged' : scheduled ? `Ends ${endsAt}` : `Renews ${endsAt}`}
        </p>
      </div>

      <ConfirmDialog
        open={confirmingPause}
        title="Pause your subscription?"
        variant="primary"
        confirmLabel="Pause billing"
        cancelLabel="Not now"
        isBusy={working}
        onCancel={() => setConfirmingPause(false)}
        onConfirm={() => {
          setConfirmingPause(false);
          onPause();
        }}
        message={
          <div className="space-y-2 text-[12px]">
            <p>
              We stop charging you, and we hold your plan and your price exactly as they are. Start
              again whenever you are ready and you pick up where you left off.
            </p>
            <p>
              While paused, new orders and dispatch are off — you are not paying for them. You keep
              full access to your history and exports, and anything already on the road still gets
              delivered.
            </p>
          </div>
        }
      />

      <ConfirmDialog
        open={confirmingCancel}
        title="Cancel your subscription?"
        variant="danger"
        confirmLabel="Cancel subscription"
        cancelLabel="Keep it"
        isBusy={working}
        onCancel={() => setConfirmingCancel(false)}
        onConfirm={() => {
          setConfirmingCancel(false);
          onCancel();
        }}
        message={
          <div className="space-y-2 text-[12px]">
            <p>
              You keep full access until <strong>{endsAt}</strong> — you have paid for that time and we are
              not taking it back.
            </p>
            <p>
              After that, new orders and dispatch pause, but nothing is deleted. You can still sign in, read
              your full order history, and export your data whenever you want. Drivers can finish any
              deliveries already on the road.
            </p>
            <p>
              You can resubscribe at any time. If this is only for a season, pausing holds your plan
              and price instead — resubscribing later may not get you the same deal.
            </p>
          </div>
        }
      />
    </>
  );
};

export default SubscriptionControls;
