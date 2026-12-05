import React, { useMemo, useState } from 'react';
import { tipCustomerOrder } from '../../../../../services/orders';
import { formatMoney, currencySymbol } from '../../../../../utils/money';
import { useMerchantBrand } from '../../../../../services/merchantBrand';
import { TIP_PRESETS, TIP_MAX } from '../constants';

/**
 * Inline tip modal. Local to this view so we don't grow a new top-level
 * file just for one customer-facing flow. Submits cents (the wire format)
 * derived from a USD entry — both presets and the custom input are
 * validated against the backend's 0–50000 cents (i.e. $0–$500) range.
 */
interface TipModalProps {
  orderNumber: string;
  driverFirstName: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const TipModal: React.FC<TipModalProps> = ({ orderNumber, driverFirstName, onClose, onSuccess }) => {
  const { currency } = useMerchantBrand();
  const [presetAmount, setPresetAmount] = useState<number | null>(null);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveAmount: number | null = useMemo(() => {
    if (presetAmount !== null) return presetAmount;
    if (customAmount.trim() === '') return null;
    const parsed = Number(customAmount);
    if (!Number.isFinite(parsed)) return null;
    return parsed;
  }, [presetAmount, customAmount]);

  // Require a positive tip — a $0 entry must keep "Send tip" disabled rather
  // than posting a zero-amount tip as a success.
  const usdValid = effectiveAmount !== null && effectiveAmount > 0 && effectiveAmount <= TIP_MAX;

  const handleSubmit = async () => {
    if (!usdValid || effectiveAmount === null) return;
    setSubmitting(true);
    setError(null);
    try {
      const cents = Math.round(effectiveAmount * 100);
      await tipCustomerOrder(orderNumber, cents);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send tip.');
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
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-500/15">
            <svg className="h-4 w-4 text-amber-600 dark:text-amber-300" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
            </svg>
          </div>
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-gray-900 dark:text-slate-100">Tip your driver</h3>
            <p className="mt-1 text-[12px] text-gray-500 dark:text-slate-400">
              {driverFirstName ? `${driverFirstName} delivered your order.` : 'Thanks for considering a tip!'}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2">
          {TIP_PRESETS.map((amt) => {
            const active = presetAmount === amt;
            return (
              <button
                key={amt}
                type="button"
                disabled={submitting}
                onClick={() => { setPresetAmount(amt); setCustomAmount(''); setError(null); }}
                className={`rounded-lg border px-2 py-2.5 text-[12px] font-semibold transition-colors ${
                  active
                    ? 'border-amber-500 bg-amber-500 text-white shadow-sm'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-amber-400 hover:bg-amber-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                } disabled:opacity-60`}
              >
                {formatMoney(amt, currency)}
              </button>
            );
          })}
        </div>

        <label className="mt-4 block text-[11px] font-semibold text-gray-700 dark:text-slate-300">
          Custom amount <span className="font-normal text-gray-400">({currency})</span>
        </label>
        <div className="relative mt-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-gray-400">{currencySymbol(currency)}</span>
          <input
            type="number"
            inputMode="decimal"
            min={0.01}
            max={TIP_MAX}
            step="0.01"
            value={customAmount}
            disabled={submitting}
            onChange={(e) => { setCustomAmount(e.target.value); setPresetAmount(null); setError(null); }}
            placeholder="0.00"
            className="w-full rounded-lg border border-gray-200 bg-white pl-7 pr-3 py-2 text-[12px] text-gray-800 placeholder:text-gray-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/15 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
        {effectiveAmount !== null && !usdValid && (
          <p className="mt-1 text-[11px] text-red-600 dark:text-red-300">Enter an amount between {formatMoney(0.01, currency)} and {formatMoney(TIP_MAX, currency)}.</p>
        )}
        {error && (
          <p className="mt-2 text-[11px] font-medium text-red-600 dark:text-red-300">{error}</p>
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
            disabled={submitting || !usdValid}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-amber-600 disabled:opacity-60"
          >
            {submitting ? 'Sending…' : 'Send tip'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default TipModal;
