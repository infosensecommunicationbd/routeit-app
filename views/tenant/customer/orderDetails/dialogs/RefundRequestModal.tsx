import React, { useMemo, useState } from 'react';
import {
  requestCustomerOrderRefund,
  type CustomerRefundReason,
} from '../../../../../services/orders';
import { formatMoney, currencySymbol } from '../../../../../utils/money';
import { useMerchantBrand } from '../../../../../services/merchantBrand';
import { REFUND_REASON_OPTIONS } from '../constants';

/**
 * Inline refund-request modal. Reason select (6 enum values), optional
 * notes (300-char cap), optional partial-refund toggle with amount input
 * (defaults to the full order total). Surfaces the backend error string
 * verbatim so the 409 "existing in-flight refund" message lands without
 * paraphrasing.
 */
interface RefundRequestModalProps {
  orderNumber: string;
  fullOrderTotalUsd: number;
  onClose: () => void;
  onSuccess: () => void;
}

export const RefundRequestModal: React.FC<RefundRequestModalProps> = ({ orderNumber, fullOrderTotalUsd, onClose, onSuccess }) => {
  const { currency } = useMerchantBrand();
  const [reason, setReason] = useState<CustomerRefundReason>('wrong_item');
  const [notes, setNotes] = useState('');
  const [partial, setPartial] = useState(false);
  const [partialAmount, setPartialAmount] = useState<string>(fullOrderTotalUsd.toFixed(2));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const partialUsd = useMemo(() => {
    const n = Number(partialAmount);
    return Number.isFinite(n) ? n : NaN;
  }, [partialAmount]);

  const partialValid = !partial || (Number.isFinite(partialUsd) && partialUsd > 0 && partialUsd <= fullOrderTotalUsd);

  const handleSubmit = async () => {
    if (!partialValid) return;
    setSubmitting(true);
    setError(null);
    try {
      await requestCustomerOrderRefund(orderNumber, {
        reason,
        notes: notes.trim() || undefined,
        amountCents: partial ? Math.round(partialUsd * 100) : undefined,
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request refund.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm dark:bg-black/60"
      onClick={() => (!submitting ? onClose() : null)}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-500/15">
            <svg className="h-4 w-4 text-[#2548AB] dark:text-[#7ea0e6]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
            </svg>
          </div>
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-gray-900 dark:text-slate-100">Request a refund</h3>
            <p className="mt-1 text-[12px] text-gray-500 dark:text-slate-400">We'll review it and notify you of the outcome here.</p>
          </div>
        </div>

        <label className="mt-4 block text-[11px] font-semibold text-gray-700 dark:text-slate-300">Reason</label>
        <select
          value={reason}
          onChange={(e) => setReason(e.target.value as CustomerRefundReason)}
          disabled={submitting}
          className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-[12px] text-gray-800 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          {REFUND_REASON_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>

        <label className="mt-3 block text-[11px] font-semibold text-gray-700 dark:text-slate-300">
          Notes <span className="font-normal text-gray-400">(optional, 300 chars)</span>
        </label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value.slice(0, 300))}
          disabled={submitting}
          rows={3}
          placeholder="Anything we should know about the issue?"
          className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-[12px] text-gray-800 placeholder:text-gray-400 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />

        <label className="mt-3 flex items-center gap-2 text-[12px] text-gray-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={partial}
            disabled={submitting}
            onChange={(e) => setPartial(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/30"
          />
          Request a partial refund
        </label>
        {partial && (
          <div className="mt-2">
            <label className="block text-[11px] font-semibold text-gray-700 dark:text-slate-300">
              Refund amount <span className="font-normal text-gray-400">({currency}, up to {formatMoney(fullOrderTotalUsd, currency)})</span>
            </label>
            <div className="relative mt-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-gray-400">{currencySymbol(currency)}</span>
              <input
                type="number"
                inputMode="decimal"
                min={0.01}
                max={fullOrderTotalUsd}
                step="0.01"
                value={partialAmount}
                disabled={submitting}
                onChange={(e) => setPartialAmount(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white pl-7 pr-3 py-2 text-[12px] text-gray-800 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            {!partialValid && (
              <p className="mt-1 text-[11px] text-red-600 dark:text-red-300">Enter an amount between {formatMoney(0.01, currency)} and {formatMoney(fullOrderTotalUsd, currency)}.</p>
            )}
          </div>
        )}

        {error && (
          <p className="mt-3 text-[11px] font-medium text-red-600 dark:text-red-300">{error}</p>
        )}

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || !partialValid}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1e3d8f] disabled:opacity-60"
          >
            {submitting ? 'Submitting…' : 'Submit request'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RefundRequestModal;
