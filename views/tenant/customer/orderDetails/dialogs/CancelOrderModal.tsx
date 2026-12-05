import React from 'react';
import {
  CUSTOMER_CANCEL_REASON_LABELS,
  type CustomerCancelReasonCode,
} from '../../../../../services/orders';

interface CancelOrderModalProps {
  /** Picked preset code, or null when nothing's selected yet. The
   *  parent owns the state so the modal can re-open with the previous
   *  pick remembered. */
  reasonCode: CustomerCancelReasonCode | null;
  /** Free-form text. Always allowed alongside a preset for extra
   *  context ("Wrong address" + "typo in unit number"). Required
   *  when reasonCode === 'other'. */
  reason: string;
  /** How the order was paid, when the money comes back on cancelling. */
  paidFrom?: 'wallet' | 'card';
  submitting: boolean;
  onReasonCodeChange: (code: CustomerCancelReasonCode | null) => void;
  onReasonChange: (value: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}

const PRESET_ORDER: CustomerCancelReasonCode[] = [
  'changed_mind',
  'wrong_address',
  'taking_too_long',
  'driver_not_responding',
  'duplicate_order',
  'other',
];

export const CancelOrderModal: React.FC<CancelOrderModalProps> = ({
  reasonCode,
  reason,
  paidFrom,
  submitting,
  onReasonCodeChange,
  onReasonChange,
  onConfirm,
  onClose,
}) => {
  // 'other' requires the custom text; everything else allows the
  // textarea as optional context. Disable the confirm button when
  // 'other' is picked but no text was typed so the user can't fire
  // a request the backend will 422.
  const requiresText = reasonCode === 'other';
  const canSubmit = !requiresText || reason.trim() !== '';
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
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 dark:bg-red-500/10">
            <svg className="h-4 w-4 text-red-600 dark:text-red-300" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-gray-900 dark:text-slate-100">Cancel this order?</h3>
            <p className="mt-1 text-[12px] text-gray-500 dark:text-slate-400">Are you sure? This can't be undone.</p>
            {paidFrom === 'wallet' && (
              <p className="mt-1 text-[12px] text-gray-500 dark:text-slate-400">What you paid goes straight back to your wallet.</p>
            )}
            {paidFrom === 'card' && (
              <p className="mt-1 text-[12px] text-gray-500 dark:text-slate-400">What you paid is refunded to your card. Your bank may take a few days to show it.</p>
            )}
          </div>
        </div>

        {/* Preset reason chips. Picking one highlights it; the
            textarea below stays available for extra context. */}
        <label className="mt-4 block text-[11px] font-semibold text-gray-700 dark:text-slate-300">
          Reason
        </label>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {PRESET_ORDER.map((code) => {
            const isActive = code === reasonCode;
            return (
              <button
                key={code}
                type="button"
                onClick={() => onReasonCodeChange(isActive ? null : code)}
                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  isActive
                    ? 'border-[#2548AB] bg-[#2548AB]/10 text-[#2548AB]'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {CUSTOMER_CANCEL_REASON_LABELS[code]}
              </button>
            );
          })}
        </div>

        <textarea
          value={reason}
          onChange={(e) => onReasonChange(e.target.value.slice(0, 300))}
          rows={3}
          placeholder={requiresText ? 'Tell us what happened…' : 'Anything else we should know? (optional)'}
          className="mt-3 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-[12px] text-gray-800 placeholder:text-gray-400 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Keep order
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting || !canSubmit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-60"
          >
            {submitting ? 'Cancelling…' : 'Yes, cancel order'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CancelOrderModal;
