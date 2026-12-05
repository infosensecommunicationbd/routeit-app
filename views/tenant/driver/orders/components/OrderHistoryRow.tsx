import React, { useMemo } from 'react';
import type { Delivery } from '../../../../../data/mockDashboardData';
import type { DriverOrder } from '../../../../../services/driverApp';
import ProfileAvatar from '../../../../../components/common/ProfileAvatar';
import CustomerRating from '../../../../../components/common/CustomerRating';
import OrderAge from '../../../../../components/common/OrderAge';
import DriverDeliveryDetailPanel from '../../deliveries/components/DriverDeliveryDetailPanel';
import { driverOrderToPanelOrder, formatTime, toDelivery } from '../../deliveries/pane/helpers';
import { FALLBACK_DRIVER } from '../../deliveries/pane/constants';
import { orderStatusBadge, orderStatusLabel } from '../../../../../services/orderStatus';
import { resolvePodPhotoUrl } from '../../../../../services/orders';
import { formatCentsAsCurrency, formatMoney } from '../../../../../utils/money';
import { formatMerchantDateTime } from '../../../../../utils/date';

interface OrderHistoryRowProps {
  order: DriverOrder;
  /** Merchant timezone the stamps render in. */
  tz: string;
  expanded: boolean;
  onToggle: () => void;
  /** Open the report-a-problem dialog for this finished run. */
  onReportIssue: (delivery: Delivery) => void;
}

/**
 * One finished run in the Order history: the summary row, expanding into the
 * same delivery detail panel the Deliveries board uses — so a delivered,
 * failed or cancelled order can be looked up in full (proof of delivery,
 * tip, the customer's review, why a run ended) and the customer can still be
 * rated after the run has left the live board. The merchant can open any
 * order's detail from its list; this is the driver's equivalent.
 *
 * Read-only by construction: the panel hides every status action once a run
 * is delivered / cancelled / failed, so `onStatusChange` is a no-op here.
 */
const OrderHistoryRow: React.FC<OrderHistoryRowProps> = ({ order, tz, expanded, onToggle, onReportIssue }) => {
  const badge = orderStatusBadge(order.status);
  const dropoff = order.stops?.[order.stops.length - 1]?.address ?? order.customer?.address ?? null;
  const stamp = order.delivered_at ?? order.failed_at ?? order.cancelled_at ?? order.created_at;
  const isDelivered = order.status === 'delivered';
  // What this run paid the driver — the same "Your take" figure the
  // Deliveries table and the detail's earnings breakdown show. A cancelled /
  // failed run is never credited, so it reads as no earnings rather than
  // quoting a fee that was never paid.
  const takeLabel = isDelivered
    ? (order.fee_components
      ? formatCentsAsCurrency(order.fee_components.driver_take_cents, order.currency ?? undefined)
      : formatMoney(order.delivery_fee ?? 0, order.currency ?? undefined))
    : null;

  // Project once per expansion — the panel reads the Delivery shape for the
  // route/notes and the panel-order shape for everything else.
  const delivery = useMemo(() => (expanded ? toDelivery(order, FALLBACK_DRIVER) : null), [expanded, order]);
  const panelOrder = useMemo(
    () => (expanded && delivery ? driverOrderToPanelOrder(order, delivery.id) : null),
    [expanded, delivery, order],
  );

  return (
    <li className={expanded ? 'bg-[#2548AB]/[0.03]' : ''}>
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={onToggle}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(); } }}
        className="flex w-full cursor-pointer flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-left transition-colors hover:bg-gray-50"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-gray-900">{order.order_number}</span>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.bg} ${badge.text}`}>
              {orderStatusLabel(order.status)}
            </span>
            {order.is_multi_stop && (
              <span className="rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
                {order.stops.length} stops
              </span>
            )}
          </div>
          <div className="mt-1 flex items-center gap-2 min-w-0">
            {/* Who the run was for — photo, name and reputation, the way the
                merchant Orders list identifies the customer on every row. */}
            <ProfileAvatar name={order.customer?.name || 'Customer'} avatar={resolvePodPhotoUrl(order.customer?.avatar)} size="xs" />
            <p className="truncate text-[12px] text-gray-600">
              {order.customer?.name || 'Customer'}
              {dropoff ? <span className="text-gray-400"> · {dropoff}</span> : null}
            </p>
            {order.customer?.rating != null && (
              <CustomerRating rating={order.customer.rating} className="shrink-0" />
            )}
          </div>
        </div>

        <div className="shrink-0 text-right">
          {takeLabel ? (
            <p className="text-[13px] font-semibold text-gray-900 tabular-nums">
              {takeLabel}
              <span className="ml-1 text-[10px] font-normal text-gray-400">your take</span>
            </p>
          ) : (
            <p className="text-[12px] font-medium text-gray-400">No earnings</p>
          )}
          <p className="flex items-center justify-end gap-1.5 text-[11px] text-gray-400">
            {stamp ? formatMerchantDateTime(stamp, tz) : '—'}
            {/* Elapsed from placed to finished. */}
            <OrderAge createdAt={order.created_at} endedAt={order.delivered_at ?? order.failed_at ?? order.cancelled_at} status={order.status} icon={false} />
          </p>
        </div>

        <svg
          className={`h-3.5 w-3.5 shrink-0 text-gray-400 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {expanded && delivery && (
        <DriverDeliveryDetailPanel
          delivery={delivery}
          order={panelOrder}
          onClose={onToggle}
          onStatusChange={() => undefined}
          onReportIssue={onReportIssue}
          formatTime={formatTime}
        />
      )}
    </li>
  );
};

export default OrderHistoryRow;
