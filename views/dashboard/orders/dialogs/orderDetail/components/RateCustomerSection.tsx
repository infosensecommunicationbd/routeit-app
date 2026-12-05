import React, { useState } from 'react';
import type { DummyOrder } from '../../../types';
import CustomerRating from '../../../../../../components/common/CustomerRating';
import RateCustomerModal from '../../RateCustomerModal';

interface RateCustomerSectionProps {
  order: DummyOrder;
  /** Re-fetch the order so the submitted score replaces the form. Optional —
   *  surfaces without a reload can still rate, they just won't live-refresh. */
  onReload?: () => void | Promise<void>;
  onToast?: (message: string) => void;
}

/**
 * "Rate this customer" section on the merchant order detail. The mirror of the
 * customer's post-delivery review: the merchant scores the CUSTOMER's
 * reputation once an order is completed.
 *
 * Only shown for completed orders (delivered, or collected) that have a linked
 * customer record — walk-in / guest orders have no reputation to build.
 * Store-pickup orders are the primary case (the store hands the order over in
 * person), so they get an explicit callout. When this merchant has already
 * rated the customer for this order, the submitted score renders read-only in
 * place of the form.
 */
export const RateCustomerSection: React.FC<RateCustomerSectionProps> = ({ order, onReload, onToast }) => {
  const [modalOpen, setModalOpen] = useState(false);

  // Only once the order is finished: delivered, or collected for a store
  // pickup (which is stored as `delivered`). `picked_up` is the courier's
  // in-progress stage on a delivery and, on a pickup, just "ready for pickup".
  const isCompleted = order.status === 'delivered';
  const hasCustomer = order.customerId != null || order.customer.id != null;
  if (!isCompleted || !hasCustomer) return null;

  // On-behalf ratings for DELIVERY orders are stored under the driver rater
  // slot (`rater_type='driver'` — the merchant rates on the driver's behalf),
  // so `driver_rating` is the populated side there; `merchant_rating` only
  // fills for store-pickup (no-driver) orders. Read both or the section never
  // flips to read-only after rating a delivery order.
  const existing = order.customerRatings?.driver_rating ?? order.customerRatings?.merchant_rating ?? null;
  const isStorePickup = order.fulfillmentType === 'store_pickup';

  const handleRated = () => {
    setModalOpen(false);
    onToast?.('Thanks — customer rated');
    void onReload?.();
  };

  return (
    <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-4 dark:border-amber-500/20 dark:bg-amber-500/10">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <svg className="h-4 w-4 text-amber-500" fill="currentColor" viewBox="0 0 20 20">
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
            <p className="text-[12px] font-semibold text-gray-900 dark:text-slate-100">Rate this customer</p>
          </div>
          <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-200">
            {existing
              ? 'This customer has been rated for this order.'
              : isStorePickup
                ? 'This order was collected in store — rate how the handover went.'
                : 'Help build this customer’s reputation for future orders.'}
          </p>
        </div>

        {existing ? (
          <div className="flex flex-col items-end gap-0.5 shrink-0">
            <CustomerRating rating={existing.rating} />
            <span className="text-[10px] text-amber-700 dark:text-amber-200">Rating on file</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1e3d8f]"
          >
            <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
            Rate customer
          </button>
        )}
      </div>

      {existing?.comment && (
        <p className="mt-2 text-[11px] leading-relaxed text-gray-700 dark:text-slate-200">{existing.comment}</p>
      )}

      {modalOpen && (
        <RateCustomerModal
          order={order}
          onClose={() => setModalOpen(false)}
          onRated={handleRated}
        />
      )}
    </div>
  );
};
