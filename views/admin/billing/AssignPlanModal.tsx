import React, { useEffect, useState } from 'react';
import ModalShell from '../../../components/common/ModalShell';
import RequiredMark from '../../../components/common/RequiredMark';
import { formatCentsAsCurrency } from '../../../utils/money';
import SubscriptionOffers from './SubscriptionOffers';
import { formatAdminDateTime } from '../formatters';
import {
  assignPlan,
  updateSubscription,
  formatPlanPrice,
  describeTrialRemaining,
  type PlanSummary,
  type SubscriptionRow,
} from '../../../services/platformBilling';

const formatDate = (iso: string | null): string => formatAdminDateTime(iso);

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15';

const labelClass = 'mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500';

/**
 * Put a merchant on a plan, or manage the subscription they already have.
 *
 * Both jobs share a dialog because they share a decision — which plan, at what
 * price — and splitting them would mean two forms that differ only in whether
 * the plan select starts populated.
 */
const AssignPlanModal: React.FC<{
  open: boolean;
  row: SubscriptionRow | null;
  plans: PlanSummary[];
  onClose: () => void;
  onSaved: (message: string) => void;
}> = ({ open, row, plans, onClose, onSaved }) => {
  const [planId, setPlanId] = useState('');
  const [priceOverride, setPriceOverride] = useState('');
  const [trialDays, setTrialDays] = useState('');
  const [notes, setNotes] = useState('');
  const [extendDays, setExtendDays] = useState('14');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const subscription = row?.subscription ?? null;

  useEffect(() => {
    if (!open) return;
    setError('');
    setBusy(false);
    setPlanId(subscription?.plan?.id ? String(subscription.plan.id) : String(plans[0]?.id ?? ''));
    setPriceOverride(
      subscription?.price_cents_override !== null && subscription?.price_cents_override !== undefined
        ? String(subscription.price_cents_override / 100)
        : '',
    );
    setTrialDays('');
    setExtendDays('14');
    setNotes(subscription?.notes ?? '');
  }, [open, subscription, plans]);

  const selectedPlan = plans.find((plan) => String(plan.id) === planId) ?? null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || !row) return;

    if (!planId) {
      setError('Choose a plan.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      await assignPlan(row.tenant_id, {
        plan_id: Number(planId),
        // Blank means "use the plan's price", not zero — an empty override
        // field is the absence of a negotiated price, not a free plan.
        price_cents_override: priceOverride.trim() === '' ? null : Math.round(Number(priceOverride) * 100),
        trial_days: trialDays.trim() === '' ? null : Number(trialDays),
        notes: notes.trim() || null,
      });
      onSaved(`${row.merchant_name} is now on ${selectedPlan?.name ?? 'the selected plan'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the subscription.');
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (
    input: Parameters<typeof updateSubscription>[1],
    message: string,
  ) => {
    if (!row || busy) return;
    setBusy(true);
    setError('');
    try {
      await updateSubscription(row.tenant_id, input);
      onSaved(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open={open}
      title={row ? `${subscription ? 'Manage' : 'Assign a plan to'} ${row.merchant_name}` : ''}
      subtitle={
        subscription
          ? subscription.status === 'trialing' && subscription.trial_ends_at
            // The reviewer complaint: this popup said only "Currently
            // trialing." — no end date, no days left — so an admin
            // couldn't see the very number they were about to change.
            ? `Currently trialing — ends ${formatDate(subscription.trial_ends_at)}${describeTrialRemaining(subscription.trial_days_remaining) ? ` · ${describeTrialRemaining(subscription.trial_days_remaining)}` : ''}.`
            : `Currently ${subscription.status_label.toLowerCase()}.`
          : 'They are not on a plan yet.'
      }
      maxWidthClass="max-w-xl"
      isBusy={busy}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
          >
            Close
          </button>
          <button
            type="submit"
            form="assign-plan-form"
            disabled={busy || plans.length === 0}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700 disabled:opacity-50"
          >
            {busy ? 'Saving…' : subscription ? 'Save changes' : 'Assign plan'}
          </button>
        </div>
      }
    >
      <form id="assign-plan-form" onSubmit={submit} className="space-y-4">
        {error && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
            {error}
          </p>
        )}

        <div>
          <label htmlFor="assign-plan" className={labelClass}>
            Plan<RequiredMark />
          </label>
          <select id="assign-plan" required value={planId} onChange={(e) => setPlanId(e.target.value)} className={inputClass}>
            {plans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name} — {formatPlanPrice(plan.price_cents, plan.currency, plan.interval, formatCentsAsCurrency)}
              </option>
            ))}
          </select>
          {selectedPlan && selectedPlan.trial_days > 0 && (
            <p className="mt-1 text-[11px] text-slate-500">
              This plan includes a {selectedPlan.trial_days}-day trial by default.
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="assign-price" className={labelClass}>
              Negotiated price
            </label>
            <input
              id="assign-price"
              type="number"
              min="0"
              step="0.01"
              value={priceOverride}
              onChange={(e) => setPriceOverride(e.target.value)}
              placeholder="Plan price"
              className={inputClass}
            />
            <p className="mt-1 text-[11px] text-slate-400">Blank uses the plan price.</p>
          </div>

          <div>
            <label htmlFor="assign-trial" className={labelClass}>
              Trial days
            </label>
            <input
              id="assign-trial"
              type="number"
              min="0"
              max="365"
              value={trialDays}
              onChange={(e) => setTrialDays(e.target.value)}
              placeholder={String(selectedPlan?.trial_days ?? 0)}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor="assign-notes" className={labelClass}>
            Internal notes
          </label>
          <textarea
            id="assign-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contract reference, agreed terms, anything the next admin needs."
            className={inputClass}
          />
        </div>
      </form>

      {subscription && subscription.offers && subscription.offers.length > 0 && (
        <SubscriptionOffers offers={subscription.offers} currency={subscription.currency} />
      )}

      {subscription && (
        <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Subscription actions</p>

          <div className="flex flex-wrap gap-2">
            {subscription.status === 'trialing' && (
              <span className="inline-flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={extendDays}
                  onChange={(e) => setExtendDays(e.target.value)}
                  disabled={busy}
                  aria-label="Days to extend the trial by"
                  className="w-[4.5rem] rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-700 focus:border-slate-900 focus:outline-none disabled:opacity-50"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const days = Number(extendDays);
                    if (!Number.isInteger(days) || days < 1 || days > 365) {
                      setError('Enter between 1 and 365 days to extend the trial.');
                      return;
                    }
                    void runAction(
                      { extend_trial_days: days },
                      `Trial extended by ${days} day${days === 1 ? '' : 's'}.`,
                    );
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
                >
                  Extend trial
                </button>
              </span>
            )}

            {subscription.status === 'past_due' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction({ status: 'active' }, 'Subscription marked active.')}
                className="rounded-lg border border-emerald-200 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:border-emerald-400 disabled:opacity-50"
              >
                Mark active
              </button>
            )}

            {subscription.status === 'active' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction({ status: 'past_due' }, 'Subscription marked past due.')}
                className="rounded-lg border border-amber-200 px-3 py-1.5 text-[11px] font-semibold text-amber-700 transition hover:border-amber-400 disabled:opacity-50"
              >
                Mark past due
              </button>
            )}

            {subscription.grants_access && !subscription.cancel_at && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction({ cancel: true }, 'Cancellation scheduled for period end.')}
                className="rounded-lg border border-rose-200 px-3 py-1.5 text-[11px] font-semibold text-rose-600 transition hover:border-rose-400 disabled:opacity-50"
              >
                Cancel at period end
              </button>
            )}
          </div>

          <p className="text-[11px] text-slate-400">
            Past due keeps their access while payment is chased — it does not switch the merchant off.
          </p>
        </div>
      )}
    </ModalShell>
  );
};

export default AssignPlanModal;
