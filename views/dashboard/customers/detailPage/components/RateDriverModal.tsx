import React, { useState } from 'react';
import { normalizeOrderNumber } from '../../../../../services/orders';
import type { ApiCustomerOrderEntry } from '../../../../../services/customers';
import StarRatingInput from '../../../../../components/common/StarRatingInput';

interface RateDriverModalProps {
  /** The delivered order whose driver is being rated. Null = closed. */
  order: ApiCustomerOrderEntry | null;
  isBusy: boolean;
  error: string | null;
  onSubmit: (rating: number, comment: string) => void;
  onCancel: () => void;
}

/**
 * Merchant rates the driver ON BEHALF of the customer for a delivered order.
 * The same review the customer would leave (feeds the driver's rating); the
 * merchant can re-open it to edit. Star selector + optional comment.
 */
const RateDriverModal: React.FC<RateDriverModalProps> = ({ order, isBusy, error, onSubmit, onCancel }) => {
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');

  if (!order) return null;

  return (
    <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/40 p-4" onClick={() => (isBusy ? null : onCancel())}>
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-800" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-[15px] font-bold text-gray-900 dark:text-slate-100">Rate the driver</h3>
        <p className="mt-0.5 text-[12px] text-gray-500 dark:text-slate-400">
          On behalf of the customer for order{' '}
          <span className="font-mono font-semibold text-gray-700 dark:text-slate-200">{normalizeOrderNumber(order.order_number)}</span>
          {order.driver_name && <> · {order.driver_name}</>}
        </p>

        <StarRatingInput
          className="mt-4 justify-center"
          value={rating}
          hover={hover}
          onChange={setRating}
          onHoverChange={setHover}
        />

        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="Add a comment (optional)…"
          className="mt-4 w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-[13px] text-gray-900 placeholder:text-gray-400 focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
        />

        {error && <p className="mt-2 text-[12px] text-rose-600 dark:text-rose-400">{error}</p>}

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[13px] font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSubmit(rating, comment.trim())}
            disabled={isBusy}
            className="rounded-lg bg-[#2548AB] px-3 py-1.5 text-[13px] font-semibold text-white transition hover:bg-[#1a3278] disabled:opacity-50"
          >
            {isBusy ? 'Saving…' : 'Submit rating'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RateDriverModal;
