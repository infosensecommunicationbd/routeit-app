import React, { useState } from 'react';
import ProfileAvatar from '../../../../../../components/common/ProfileAvatar';
import StarRatingInput, { RATING_LABELS, CUSTOMER_RATING_TAGS } from '../../../../../../components/common/StarRatingInput';
import { rateDriverOrderCustomer } from '../../../../../../services/driverApp';

/**
 * Driver-side "rate this customer" flow, surfaced from the delivery detail's
 * customer card once a delivery is completed. The mirror of the customer's
 * post-delivery CustomerOrderReviewModal — tappable 1–5 stars, optional tag
 * chips, and an optional comment — and the same layout as the merchant's
 * on-behalf RateCustomerModal, but pointed at the driver endpoint.
 *
 * Submit POSTs to `/driver/orders/{id}/rate-customer` via
 * `rateDriverOrderCustomer`. The backend answers 409 when this driver already
 * rated the customer for this order; that message is surfaced inline. On
 * success the parent flips the CTA to its rated state.
 */
interface RateCustomerDialogProps {
  orderId: number;
  orderNumber: string;
  customerName: string;
  customerAvatar: string | null;
  onClose: () => void;
  onRated: () => void;
}

const COMMENT_MAX = 200;

const RateCustomerDialog: React.FC<RateCustomerDialogProps> = ({
  orderId,
  orderNumber,
  customerName,
  customerAvatar,
  onClose,
  onRated,
}) => {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const handleSubmit = async () => {
    if (rating < 1) {
      setError('Please tap a star to rate.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const trimmedComment = comment.trim();
      await rateDriverOrderCustomer(orderId, {
        rating,
        comment: trimmedComment || undefined,
        tags: tags.length > 0 ? tags : undefined,
      });
      onRated();
    } catch (err) {
      // The backend's 409 ("already rated") and 422 messages surface verbatim
      // so the driver knows why the rating didn't land.
      setError(err instanceof Error ? err.message : 'Failed to submit rating.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayRating = hover || rating;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm dark:bg-black/60"
      onClick={() => (!submitting ? onClose() : null)}
    >
      <div
        className="flex max-h-[calc(100vh-2rem)] w-full max-w-[30rem] flex-col overflow-hidden rounded-[24px] border border-white/70 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-3.5 dark:border-slate-700">
          <div className="flex items-center gap-3 min-w-0">
            <ProfileAvatar name={customerName} avatar={customerAvatar} size="md" />
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-gray-900 dark:text-slate-100">Rate this customer</h2>
              <p className="mt-0.5 truncate text-[11px] text-gray-500 dark:text-slate-400">
                {orderNumber} &middot; {customerName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
            className="rounded-lg p-1.5 text-gray-400 transition-all hover:bg-gray-100 hover:text-gray-600 disabled:opacity-60 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 overflow-y-auto p-5 lg:p-6">
          <div>
            <h3 className="text-[13px] font-semibold text-gray-900 dark:text-slate-100">How was this customer?</h3>
            <p className="mt-1 text-[11px] text-gray-500 dark:text-slate-400">{RATING_LABELS[displayRating] ?? RATING_LABELS[0]}</p>
            <StarRatingInput
              className="mt-3"
              value={rating}
              hover={hover}
              onChange={setRating}
              onHoverChange={setHover}
            />
          </div>

          <div className="mt-5">
            <p className="text-[12px] font-semibold text-gray-900 dark:text-slate-100">What stood out?</p>
            <p className="mt-0.5 text-[11px] text-gray-500 dark:text-slate-400">Optional - pick anything that applies.</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {CUSTOMER_RATING_TAGS.map((tag) => {
                const selected = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-medium transition-all ${
                      selected
                        ? 'border-[#2548AB] bg-[#2548AB]/10 text-[#2548AB] dark:border-[#7ea0e6] dark:bg-[#2548AB]/30 dark:text-[#bcd0ff]'
                        : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {selected && (
                      <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5">
            <div className="flex items-baseline justify-between">
              <label htmlFor="driver-rate-customer-comment" className="text-[12px] font-semibold text-gray-900 dark:text-slate-100">
                Anything else?
              </label>
              <span className="text-[10px] tabular-nums text-gray-400 dark:text-slate-500">
                {comment.length}/{COMMENT_MAX}
              </span>
            </div>
            <textarea
              id="driver-rate-customer-comment"
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value.slice(0, COMMENT_MAX))}
              placeholder="Share more about this customer…"
              className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-[12px] text-gray-800 placeholder:text-gray-400 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          {error && (
            <p className="mt-3 text-[11px] font-medium text-red-600 dark:text-red-300">{error}</p>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-gray-100 px-5 py-3.5 dark:border-slate-700">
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
            disabled={submitting || rating < 1}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-4 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1e3d8f] disabled:opacity-60"
          >
            {submitting ? 'Submitting…' : 'Submit rating'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RateCustomerDialog;
