import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CustomerOrder } from '../orderData';
import { customerOrderTotal } from '../orders/orderTotal';
import { submitCustomerOrderReview } from '../../../../services/orders';
import { formatMoney } from '../../../../utils/money';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import ProfileAvatar from '../../../../components/common/ProfileAvatar';
import DriverRating from '../../../../components/common/DriverRating';
import { formatVehicle } from '../orders/components/DriverCell';
import StarRatingInput, { RATING_LABELS } from '../../../../components/common/StarRatingInput';

/**
 * Post-delivery review flow surfaced to the customer once an order is
 * `delivered`. Mirrors the merchant CustomerDetailModal Feedback tab so
 * the rating-flow shape is symmetric across both roles.
 *
 * The 80rem two-column treatment matches the merchant detail modal style:
 * order recap rail on the left + rating form on the right. Stars use the
 * same SVG path as DriverReviewsView's StarRow for visual consistency,
 * but make each star a clickable button so the customer can pick a score.
 *
 * Submit POSTs to `/customer/orders/{id}/review` via the
 * `submitCustomerOrderReview` helper in services/orders.ts. On success the
 * parent is told via `onSubmitted`; on failure the server's message is
 * surfaced inline (and a parent-side toast surfaces it too via the throw).
 */

export interface CustomerOrderReview {
  rating: number;
  comment: string;
  tags: string[];
}

interface CustomerOrderReviewModalProps {
  order: CustomerOrder;
  onClose: () => void;
  onSubmitted: (review: CustomerOrderReview) => void;
}

const COMMENT_MAX = 200;

const REVIEW_TAGS = [
  'On time',
  'Friendly driver',
  'Careful with package',
  'Late',
  'Communicated well',
  'Easy to find',
  'Damaged item',
] as const;

const CustomerOrderReviewModal: React.FC<CustomerOrderReviewModalProps> = ({
  order,
  onClose,
  onSubmitted,
}) => {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { currency } = useMerchantBrand();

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
      await submitCustomerOrderReview(order.id, {
        rating,
        comment: trimmedComment || undefined,
        tags: tags.length > 0 ? tags : undefined,
      });
      onSubmitted({ rating, comment: trimmedComment, tags });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayRating = hover || rating;

  // Tapping the driver opens the customer driver-profile page; close the modal
  // first so the customer lands cleanly on the profile route.
  // Same count the order detail's items section prints (one per line), not the
  // sum of quantities.
  const itemCount = order.itemsList?.length ?? order.items;
  const driverId = order.driverInfo?.id ?? null;
  const openDriverProfile = () => {
    if (driverId == null) return;
    onClose();
    navigate(`/customer/dashboard/drivers/${driverId}`);
  };

  const driverIdentity = (
    <>
      <ProfileAvatar
        name={order.driverInfo?.name ?? order.driver ?? ''}
        avatar={order.driverInfo?.avatarUrl ?? null}
        size="md"
      />
      <div className="min-w-0">
        <p
          className={`text-[12px] font-semibold text-gray-900 dark:text-slate-100 ${
            driverId != null ? 'group-hover:text-[#2548AB] group-hover:underline' : ''
          }`}
        >
          {order.driverInfo?.name ?? order.driver}
        </p>
        {order.driverInfo && (order.driverInfo.rating != null || order.driverInfo.vehicle || order.driverInfo.plate) ? (
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-gray-500 dark:text-slate-400">
            {order.driverInfo.rating != null && (
              order.driverInfo.rating > 0
                ? <DriverRating rating={order.driverInfo.rating} />
                : <span>No ratings yet</span>
            )}
            {order.driverInfo.vehicle && (
              <span>
                {formatVehicle(order.driverInfo.vehicle)}
                {order.driverInfo.plate && <span className="font-mono"> · {order.driverInfo.plate}</span>}
              </span>
            )}
            {!order.driverInfo.vehicle && order.driverInfo.plate && <span className="font-mono">{order.driverInfo.plate}</span>}
          </div>
        ) : (
          <p className="text-[11px] text-gray-500 dark:text-slate-400">Your delivery driver</p>
        )}
      </div>
    </>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm dark:bg-black/60"
      onClick={() => (!submitting ? onClose() : null)}
    >
      <div
        className="flex h-[calc(100vh-2rem)] w-full max-w-[80rem] flex-col overflow-hidden rounded-[28px] border border-white/70 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-3.5 shadow-sm dark:border-slate-700 lg:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-500/15">
              <svg className="h-4 w-4 text-amber-500" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.951a1 1 0 00.95.69h4.152c.969 0 1.371 1.24.588 1.81l-3.36 2.44a1 1 0 00-.363 1.118l1.287 3.95c.3.921-.755 1.688-1.54 1.118l-3.36-2.44a1 1 0 00-1.175 0l-3.36 2.44c-.784.57-1.838-.197-1.538-1.118l1.285-3.95a1 1 0 00-.362-1.118l-3.36-2.44c-.785-.57-.38-1.81.588-1.81h4.153a1 1 0 00.95-.69l1.286-3.951z" />
              </svg>
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-gray-900 dark:text-slate-100">Rate this delivery</h2>
              <p className="mt-0.5 truncate text-[11px] text-gray-500 dark:text-slate-400">
                {order.orderNumber} &middot; {order.driver || 'Driver'}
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

        {/* Two-column body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto xl:grid-cols-[minmax(0,1fr)_minmax(26rem,30rem)] xl:overflow-hidden">
          {/* Left rail — order recap */}
          <aside className="min-h-0 overflow-y-auto bg-gradient-to-b from-slate-50 via-white to-white dark:from-slate-900 dark:via-slate-900 dark:to-slate-900">
            <div className="space-y-4 p-5 lg:p-6">
              <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Order</p>
                <p className="mt-1 text-[14px] font-semibold text-gray-900 dark:text-slate-100">{order.orderNumber}</p>
                <p className="mt-0.5 text-[11px] text-gray-500 dark:text-slate-400">
                  {itemCount} item{itemCount === 1 ? '' : 's'} &middot; {formatMoney(customerOrderTotal(order), currency)}
                </p>
              </div>

              <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Delivered to</p>
                <p className="mt-1 text-[12px] text-gray-700 dark:text-slate-200">{order.address}</p>
              </div>

              {order.driver && (
                <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Driver</p>
                  {driverId != null ? (
                    <button
                      type="button"
                      onClick={openDriverProfile}
                      title={`View ${order.driverInfo?.name ?? order.driver}'s profile`}
                      className="group -m-1 mt-1 flex w-full items-center gap-3 rounded-xl p-1 text-left transition-colors hover:bg-gray-50 dark:hover:bg-slate-800/60"
                    >
                      {driverIdentity}
                    </button>
                  ) : (
                    <div className="mt-2 flex items-center gap-3">{driverIdentity}</div>
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-amber-100 bg-amber-50/70 p-4 text-[11px] text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
                Your feedback helps us match you with the best drivers next time.
              </div>
            </div>
          </aside>

          {/* Right column — rating form */}
          <section className="min-h-0 border-t border-gray-100 bg-white dark:border-slate-700 dark:bg-slate-900 xl:border-l xl:border-t-0">
            <div className="flex h-full flex-col overflow-y-auto p-5 lg:p-6">
              <div>
                <h3 className="text-[13px] font-semibold text-gray-900 dark:text-slate-100">How was your delivery?</h3>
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
                  {REVIEW_TAGS.map((tag) => {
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
                  <label htmlFor="review-comment" className="text-[12px] font-semibold text-gray-900 dark:text-slate-100">
                    Anything else?
                  </label>
                  <span className="text-[10px] tabular-nums text-gray-400 dark:text-slate-500">
                    {comment.length}/{COMMENT_MAX}
                  </span>
                </div>
                <textarea
                  id="review-comment"
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value.slice(0, COMMENT_MAX))}
                  placeholder="Share more about your experience…"
                  className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-[12px] text-gray-800 placeholder:text-gray-400 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              {error && (
                <p className="mt-3 text-[11px] font-medium text-red-600 dark:text-red-300">{error}</p>
              )}

              <div className="mt-6 flex items-center justify-end gap-2 border-t border-gray-100 pt-4 dark:border-slate-700">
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
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-4 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1e3d8f] disabled:opacity-60"
                >
                  {submitting ? 'Submitting…' : 'Submit review'}
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default CustomerOrderReviewModal;
