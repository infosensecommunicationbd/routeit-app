import React, { useState } from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import type { Delivery, Order } from '../../../../../../data/mockDashboardData';
import type { DriverPanelOrder } from '../types';
import ProfileAvatar from '../../../../../../components/common/ProfileAvatar';
import CustomerRating from '../../../../../../components/common/CustomerRating';
import CustomerOrderCountChip from '../../../../../../components/common/CustomerOrderCountChip';
import CallAndChatActions from '../../../../chat/CallAndChatActions';
import RateCustomerDialog from './RateCustomerDialog';
import RatingSnapshotBlock from './RatingSnapshotBlock';
import { driverStatusLabel } from '../../statusLabels';

interface CustomerCardProps {
  delivery: Delivery;
  orderData: DriverPanelOrder | null;
  customer: NonNullable<Order['customer']> | null;
  isDone: boolean;
  /** True for either terminal-negative outcome (failed or cancelled). The card
   *  words the pill from the delivery's own status, so the two never collapse
   *  into a single "Failed". */
  isEnded: boolean;
}

// Customer card - mirrors the Driver card in the customer module:
// header with "Customer" label + assigned/delivered status pill,
// avatar + name + address, contact rows, and a prominent Call +
// Message button pair.
const CustomerCard: React.FC<CustomerCardProps> = ({ delivery, orderData, customer, isDone, isEnded }) => {
  const { t } = useTranslator();
  // Rate-customer state must be declared before any early return (hook rules).
  // `ratedLocally` bridges the gap between a successful submit and the next
  // 20s list refresh delivering the server's has_rated_customer flag.
  const [rateOpen, setRateOpen] = useState(false);
  const [ratedLocally, setRatedLocally] = useState(false);
  if (!customer) return null;
  // The database id of the order, never the digits of its number.
  const numericOrderId = Number(orderData?.api_order_id) || 0;
  // The rate-customer CTA is API-only: mock rows never carry api_order_id.
  // `customer_rating` null means walk-in/guest — no reputation to rate.
  const canRateCustomer = isDone
    && orderData?.api_order_id != null
    && orderData.customer_rating != null;
  const hasRated = ratedLocally || orderData?.has_rated_customer === true;
  const statusPillClass = isDone
    ? 'text-gray-600 bg-gray-50 border-gray-200'
    : isEnded
      ? 'text-rose-700 bg-rose-50 border-rose-200'
      : 'text-emerald-700 bg-emerald-50 border-emerald-200';
  // Label from the order's actual status so each stage reads correctly, using
  // the driver vocabulary so an assigned order reads the short "Assigned"
  // (matching the pane, table, and detail panel) rather than "Driver assigned".
  // driverStatusLabel humanises any unexpected mid-flight status — and keeps
  // "Cancelled" and "Failed" apart on the two terminal-negative outcomes.
  const statusPillLabel = isDone
    ? driverStatusLabel('delivered')
    : driverStatusLabel(delivery.status);
  return (
    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-[13px] font-semibold text-gray-900 dark:text-white">{t('driver.delivery.customer')}</h4>
        <span className={`inline-flex items-center gap-1 text-[10px] font-semibold rounded-full border px-2 py-[2px] ${statusPillClass}`}>
          {!isDone && !isEnded && <span className="w-[5px] h-[5px] rounded-full bg-emerald-500 animate-pulse" />}
          {statusPillLabel}
        </span>
      </div>

      <div className="flex items-center gap-3 min-w-0 mb-3">
        <ProfileAvatar name={customer.name} avatar={customer.avatar} size="md" />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            <p className="text-[13px] font-semibold text-gray-900 dark:text-white truncate">{customer.name}</p>
            {/* Reputation chip — same shared component the merchant surfaces
                render, so the driver sees the identical amber-star figure,
                plus how many ratings it rests on (one 5.0 ≠ forty 5.0s). */}
            {orderData?.customer_rating != null && (
              orderData.customer_rating > 0 ? (
                <CustomerRating
                  rating={orderData.customer_rating}
                  count={orderData.customer_rating_count}
                  className="shrink-0"
                />
              ) : (
                // An unrated customer is "—", not a 0.0 that reads as a bad score.
                <span className="shrink-0 text-[11px] text-gray-400" title={t('driver.deliveries.notRated')}>—</span>
              )
            )}
          </div>
          {customer.address && (
            <p className="text-[11px] text-gray-500 truncate">{customer.address}</p>
          )}
          {/* New vs repeat customer — the same intelligence chip the merchant
              order detail shows under the customer, so the driver knows at the
              doorstep whether this is a first order or a regular. */}
          <CustomerOrderCountChip orderCount={orderData?.customer_order_count} className="mt-1" />
        </div>
      </div>

      <div className="space-y-1.5 border-t border-gray-100 dark:border-gray-800 pt-3">
        {customer.phone && (
          <a href={`tel:${customer.phone}`} className="flex items-center gap-2 text-[11px] text-gray-600 hover:text-[#2548AB] transition-colors">
            <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a2 2 0 011.9 1.37l1.12 3.35a2 2 0 01-.45 2.05l-1.5 1.5a16 16 0 006.36 6.36l1.5-1.5a2 2 0 012.05-.45l3.35 1.12A2 2 0 0121 15.72V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
            </svg>
            <span className="truncate">{customer.phone}</span>
          </a>
        )}
        {customer.email && (
          <a href={`mailto:${customer.email}`} className="flex items-center gap-2 text-[11px] text-gray-600 hover:text-[#2548AB] transition-colors">
            <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 7l9 6 9-6m-18 0a2 2 0 012-2h14a2 2 0 012 2m-18 0v10a2 2 0 002 2h14a2 2 0 002-2V7" />
            </svg>
            <span className="truncate">{customer.email}</span>
          </a>
        )}
      </div>

      {/* Prominent Call + Message buttons - matches the Driver card in
          the customer Order-tracking view. Message opens the same
          real-time ChatPanel the customer side uses. */}
      {numericOrderId > 0 && (
        <div className="mt-3">
          <CallAndChatActions
            orderId={numericOrderId}
            role="driver"
            phoneNumber={customer.phone ?? null}
            counterpartName={customer.name}
            orderNumber={orderData?.orderNumber ? (orderData.orderNumber.startsWith('#') ? orderData.orderNumber : `#${orderData.orderNumber}`) : undefined}
            calleeRole="customer"
            avatarUrl={customer.avatar ?? null}
            variant="prominent"
            mobileOverlay
            disableMessage={isDone || isEnded}
          />
          {(isDone || isEnded) && (
            <p className="mt-2 text-[10px] text-gray-500 text-center">
              {t(isDone ? 'driver.chat.closedDelivered' : delivery.status === 'cancelled' ? 'driver.chat.closedCancelled' : 'driver.chat.closedFailed')}
            </p>
          )}
        </div>
      )}

      {/* Rate the customer — the mirror of the customer's post-delivery
          "Rate driver" action. Shown once the delivery is completed; flips to
          a rated confirmation after this driver has submitted (server flag or
          the just-submitted local state). One rating per order per driver —
          the backend 409s a second attempt. */}
      {canRateCustomer && (
        hasRated ? (
          // Rated: read the submitted score back (stars + comment + tags), the
          // way the merchant detail shows its "Rating on file". A rating that
          // was just submitted in this session has no server snapshot until the
          // next poll, so it falls back to the plain confirmation.
          orderData?.my_customer_rating ? (
            <div className="mt-3 rounded-lg border border-amber-100 bg-amber-50/60 px-3 py-2 dark:border-amber-500/20 dark:bg-amber-500/10">
              <RatingSnapshotBlock label={t('driver.rate.yours')} snapshot={orderData.my_customer_rating} />
            </div>
          ) : (
            <div className="mt-3 flex items-center justify-center gap-1.5 rounded-lg border border-amber-100 bg-amber-50/60 px-3 py-2 dark:border-amber-500/20 dark:bg-amber-500/10">
              <svg className="h-3.5 w-3.5 text-amber-500" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.951a1 1 0 00.95.69h4.152c.969 0 1.371 1.24.588 1.81l-3.36 2.44a1 1 0 00-.363 1.118l1.287 3.95c.3.921-.755 1.688-1.54 1.118l-3.36-2.44a1 1 0 00-1.175 0l-3.36 2.44c-.784.57-1.838-.197-1.538-1.118l1.285-3.95a1 1 0 00-.362-1.118l-3.36-2.44c-.785-.57-.38-1.81.588-1.81h4.153a1 1 0 00.95-.69l1.286-3.951z" />
              </svg>
              <span className="text-[11px] font-medium text-amber-700 dark:text-amber-200">{t('driver.rate.done')}</span>
            </div>
          )
        ) : (
          <button
            type="button"
            onClick={() => setRateOpen(true)}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-2 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1e3d8f]"
          >
            <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.951a1 1 0 00.95.69h4.152c.969 0 1.371 1.24.588 1.81l-3.36 2.44a1 1 0 00-.363 1.118l1.287 3.95c.3.921-.755 1.688-1.54 1.118l-3.36-2.44a1 1 0 00-1.175 0l-3.36 2.44c-.784.57-1.838-.197-1.538-1.118l1.285-3.95a1 1 0 00-.362-1.118l-3.36-2.44c-.785-.57-.38-1.81.588-1.81h4.153a1 1 0 00.95-.69l1.286-3.951z" />
            </svg>
            {t('driver.rate.action')}
          </button>
        )
      )}

      {rateOpen && orderData?.api_order_id != null && (
        <RateCustomerDialog
          orderId={orderData.api_order_id}
          orderNumber={orderData.orderNumber}
          customerName={customer.name}
          customerAvatar={customer.avatar ?? null}
          onClose={() => setRateOpen(false)}
          onRated={() => {
            setRateOpen(false);
            setRatedLocally(true);
          }}
        />
      )}
    </div>
  );
};

export default CustomerCard;
