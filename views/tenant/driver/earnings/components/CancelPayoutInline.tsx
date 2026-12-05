import React, { useState } from 'react';
import type { PayoutRequest } from '../../../../../services/driverApp';
import { formatCentsAsCurrency } from '../../../../../utils/money';

const CancelPayoutInline: React.FC<{
  request: PayoutRequest | null;
  onClose: () => void;
  onConfirm: (request: PayoutRequest) => void;
}> = ({ request, onClose, onConfirm }) => {
  const [submitting, setSubmitting] = useState(false);
  if (!request) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await onConfirm(request);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-2xl border border-gray-200 w-full max-w-md mx-4 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg ring-4 bg-rose-500 ring-rose-500/20">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div>
            <h3 className="text-base font-bold text-gray-900">Cancel payout request?</h3>
            <p className="text-xs text-gray-500">This cannot be undone.</p>
          </div>
        </div>

        <div className="rounded-lg bg-gray-50 border border-gray-100 px-4 py-3 mb-5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] text-gray-500">Request</span>
            <span className="text-[12px] font-mono font-semibold text-gray-900">{`PR-${request.id}`}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-gray-500">Amount</span>
            <span className="text-[13px] font-bold text-gray-900 tabular-nums">
              {formatCentsAsCurrency(request.amount_cents, request.currency)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onClose}
            disabled={submitting}
            className="flex-1 px-4 py-2 text-[12px] font-medium text-gray-700 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50"
          >
            Keep request
          </button>
          <button
            onClick={handleConfirm}
            disabled={submitting}
            className="flex-1 px-4 py-2 text-[12px] font-medium bg-rose-600 text-white rounded-lg hover:bg-rose-700 transition-colors shadow-sm disabled:opacity-60"
          >
            {submitting ? 'Cancelling…' : 'Cancel request'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CancelPayoutInline;
