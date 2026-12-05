import React, { useEffect, useState } from 'react';
import ModalShell from '../../../../../../components/common/ModalShell';
import type { MerchantCatalogPlan } from '../../../../../../services/merchantBilling';
import type { Subscription } from '../../../../../../services/platformBilling';
import { describePrice } from '../helpers';

interface RequestPlanDialogProps {
  plan: MerchantCatalogPlan | null;
  current: Subscription | null;
  busy: boolean;
  onClose: () => void;
  onSubmit: (plan: MerchantCatalogPlan, note: string) => Promise<boolean>;
}

/**
 * Confirm a plan request, with room for a sentence to the reviewer.
 *
 * States what changes and that nothing changes until a person approves it,
 * so a merchant never mistakes sending a request for having moved.
 */
export const RequestPlanDialog: React.FC<RequestPlanDialogProps> = ({ plan, current, busy, onClose, onSubmit }) => {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (plan) setNote('');
  }, [plan]);

  if (!plan) return null;

  const price = describePrice(plan.price_cents, plan.currency, plan.interval);
  const fromName = current?.plan?.name ?? null;
  const contract = plan.interval === 'none';

  return (
    <ModalShell
      open
      title={contract ? `Ask about ${plan.name}` : `Request ${plan.name}`}
      subtitle={
        fromName
          ? `You are on ${fromName}. Your plan stays as it is until we approve the move.`
          : 'Your account stays as it is until we approve the move.'
      }
      isBusy={busy}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-xl border border-gray-200 px-4 py-2 text-[12px] font-semibold text-gray-700 transition hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/40 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="request-plan-form"
            disabled={busy}
            className="rounded-xl bg-[#2548AB] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[#1e3b8f] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/40 disabled:opacity-60"
          >
            {busy ? 'Sending…' : 'Send request'}
          </button>
        </>
      }
    >
      <form
        id="request-plan-form"
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit(plan, note);
        }}
        className="space-y-4"
      >
        <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/60">
          <div>
            <p className="text-[13px] font-semibold text-gray-900 dark:text-white">{plan.name}</p>
            {plan.description && <p className="text-[12px] text-gray-500 dark:text-slate-400">{plan.description}</p>}
          </div>
          <div className="text-right">
            <p className="text-base font-bold text-gray-900 dark:text-white">{price.amount}</p>
            {price.per && <p className="text-[11px] text-gray-500 dark:text-slate-400">{price.per}</p>}
          </div>
        </div>

        {contract && (
          <p className="text-[12px] text-gray-600 dark:text-slate-300">
            This plan is priced by agreement. Sending the request starts that conversation; nothing is charged.
          </p>
        )}

        <div>
          <label htmlFor="request-plan-note" className="text-[12px] font-medium text-gray-700 dark:text-slate-200">
            Anything we should know?
          </label>
          <textarea
            id="request-plan-note"
            value={note}
            onChange={(event) => setNote(event.target.value.slice(0, 1000))}
            rows={3}
            maxLength={1000}
            placeholder="For example: we are opening a second location next month."
            className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-[13px] text-gray-900 placeholder:text-gray-400 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </form>
    </ModalShell>
  );
};
