import React, { useState } from 'react';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import RequiredMark from '../../../../components/common/RequiredMark';
import { adminCan } from '../../../../services/platformAdmin';
import { formatAdminDateTime } from '../../formatters';
import {
  cancelSubscriptionAsAdmin,
  grantBonusDays,
  syncSubscriptionFromStripe,
} from '../../../../services/platformCampaigns';
import type { Subscription } from '../../../../services/platformBilling';

interface MerchantStripeControlsProps {
  tenantId: string;
  subscription: Subscription | null;
  /** Reload the tab after anything here changes the subscription. */
  onChanged: () => void;
}

/**
 * The admin's hands-on controls for one merchant's subscription.
 *
 * Three things support actually needs, and nothing else:
 *
 * - **Sync from Stripe.** What you press when a merchant says "I paid and it
 *   still says I have not". Runs the same code path the webhook does, so the
 *   result is identical to the webhook having arrived — no second way for the
 *   subscription row to be written.
 * - **Grant bonus days.** A goodwill gesture, an apology for an outage, an
 *   opening offer applied after the fact. How it lands depends on where the
 *   merchant is, and the result message says which happened rather than
 *   guessing: a trial gets extended, an active subscription gets a balance
 *   credit worth those days (Stripe will not turn a paying subscription back
 *   into a trial), and a manually billed one has its period moved.
 * - **Cancel.** Including immediately, which the merchant's own cancel button
 *   deliberately does not offer. This is the fraud/abuse escalation; a
 *   merchant who cancels by accident should not lose a month they paid for,
 *   but a platform dealing with abuse should not have to wait one.
 *
 * Nothing here is shown for a merchant who is not billed through Stripe,
 * except bonus days — which work either way, because moving a manually billed
 * merchant's period needs no payment processor at all.
 */
export const MerchantStripeControls: React.FC<MerchantStripeControlsProps> = ({
  tenantId,
  subscription,
  onChanged,
}) => {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [days, setDays] = useState('30');
  const [reason, setReason] = useState('');
  const [cancelMode, setCancelMode] = useState<'period_end' | 'immediate' | null>(null);

  const canManage = adminCan('platform.billing.manage');

  if (!subscription || !canManage) return null;

  const stripeBilled = subscription.is_stripe_billed;

  const run = async (action: () => Promise<string>, fallback: string) => {
    setBusy(true);
    setResult(null);
    try {
      setResult({ tone: 'success', text: await action() });
      onChanged();
    } catch (err) {
      setResult({ tone: 'error', text: err instanceof Error ? err.message : fallback });
    } finally {
      setBusy(false);
    }
  };

  const doSync = () =>
    run(async () => {
      const state = await syncSubscriptionFromStripe(tenantId);
      return `Synced. Stripe says "${state.stripe_status ?? 'unknown'}" — access is ${state.access_level}.`;
    }, 'Could not sync from Stripe.');

  const doGrant = () => {
    const parsed = Number(days);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 730) {
      setResult({ tone: 'error', text: 'Enter between 1 and 730 days.' });
      return;
    }

    void run(async () => {
      const outcome = await grantBonusDays(tenantId, Math.round(parsed), reason);
      setReason('');
      return {
        trial_extended: `Trial extended by ${outcome.days} day(s).`,
        credited: `${outcome.days} day(s) credited to their Stripe balance — it comes off their next invoice.`,
        local: `${outcome.days} day(s) added to their current period.`,
        none: 'Nothing to apply — this subscription has no recurring amount.',
      }[outcome.method];
    }, 'Could not grant the bonus days.');
  };

  const doCancel = (immediately: boolean) =>
    run(async () => {
      const state = await cancelSubscriptionAsAdmin(tenantId, immediately);
      return immediately
        ? 'Subscription canceled immediately.'
        : `Subscription will end on ${formatAdminDateTime(state.cancel_at, 'the end of the period')}.`;
    }, 'Could not cancel the subscription.');

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] font-semibold tracking-wider text-gray-400">Admin controls</p>
        <span className="text-[10px] font-semibold text-gray-400">
          {stripeBilled
            ? `Stripe · ${subscription.stripe_status ?? 'unknown'}`
            : 'Invoiced by hand — not billed through Stripe'}
        </span>
      </div>

      {result && (
        <p
          role="status"
          className={`mt-2 rounded px-2 py-1.5 text-[11px] font-semibold ${
            result.tone === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
          }`}
        >
          {result.text}
        </p>
      )}

      {/* ---- Bonus days ---- */}
      <div className="mt-3 border-t border-gray-100 pt-3">
        <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-400" htmlFor="bonus-days">
          Grant free days<RequiredMark />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            id="bonus-days"
            required
            type="number"
            min={1}
            max={730}
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="w-24 rounded-lg border border-gray-200 px-2 py-1.5 text-[12px] text-gray-900 focus:border-gray-900 focus:outline-none"
          />
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why (recorded in the audit log)"
            className="min-w-[200px] flex-1 rounded-lg border border-gray-200 px-2 py-1.5 text-[12px] text-gray-900 focus:border-gray-900 focus:outline-none"
          />
          <button
            type="button"
            disabled={busy}
            onClick={doGrant}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-[12px] font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            Grant
          </button>
        </div>
        <p className="mt-1 text-[10px] text-gray-400">
          {stripeBilled
            ? 'A running trial is extended. A paying subscription is credited the value of those days instead — Stripe will not turn a paid subscription back into a trial.'
            : 'The current period is moved forward by this many days.'}
        </p>
      </div>

      {/* ---- Stripe-only actions ---- */}
      {stripeBilled && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-gray-100 pt-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void doSync()}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-[12px] font-bold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
          >
            Sync from Stripe
          </button>
          {!subscription.is_cancel_scheduled && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setCancelMode('period_end')}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-[12px] font-bold text-gray-500 transition hover:border-amber-200 hover:text-amber-700 disabled:opacity-50"
            >
              Cancel at period end
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => setCancelMode('immediate')}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-[12px] font-bold text-gray-500 transition hover:border-rose-200 hover:text-rose-600 disabled:opacity-50"
          >
            Cancel immediately
          </button>
        </div>
      )}

      <ConfirmDialog
        open={cancelMode !== null}
        title={cancelMode === 'immediate' ? 'Cancel immediately?' : 'Cancel at period end?'}
        variant="danger"
        confirmLabel="Cancel subscription"
        cancelLabel="Keep it"
        isBusy={busy}
        onCancel={() => setCancelMode(null)}
        onConfirm={() => {
          const immediate = cancelMode === 'immediate';
          setCancelMode(null);
          void doCancel(immediate);
        }}
        message={
          cancelMode === 'immediate' ? (
            <p className="text-[13px]">
              Access drops to restricted straight away, even though this merchant has paid through{' '}
              {formatAdminDateTime(subscription.current_period_end, 'the current period')}
              . Only do this for fraud, abuse, or at the merchant&rsquo;s own request — otherwise cancel at
              period end.
            </p>
          ) : (
            <p className="text-[13px]">
              They keep full access until the end of the period they have paid for, then move to restricted.
              Nothing is deleted, and they can resubscribe at any time.
            </p>
          )
        }
      />
    </div>
  );
};

export default MerchantStripeControls;
