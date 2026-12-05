import React from 'react';
import ProfileAvatar from '../../../../components/common/ProfileAvatar';
import DriverRating from '../../../../components/common/DriverRating';
import CustomerRating from '../../../../components/common/CustomerRating';
import { KebabMenu } from '../../../../components/common/KebabMenu';
import type { AvailableDriver, DummyOrder, OrderStatus } from '../types';
import { formatShortDate } from '../constants';
import { deliveryTypeLabelForOrder } from '../../../../services/orderVocabulary';
import { formatMerchantTime } from '../../../../utils/date';
import { formatMoney } from '../../../../utils/money';
import { IMPLAUSIBLE_ROUTE_KM, formatRouteDistance, orderEtaLabel } from '../../../../utils/formatRouteSummary';
import { normalizeOrderNumber } from '../../../../services/orders';
import { canArchiveOrder, canEditOrderContent } from '../../../../services/orderStatus';
import { StatusBadge, PriorityBadge } from './StatusBadge';
import { OrderStatusDropdown } from './OrderStatusDropdown';
import { SourceBadge } from './SourceBadge';
import { isStorePickupOrder } from '../fulfillment';
import type { OrderRouteInfo } from '../../../../utils/useOrderRouteEta';
import { StorePickupBadge } from './StorePickupBadge';
import { TagChips } from './TagChips';
import MarkCollectedButton from '../../../../components/common/MarkCollectedButton';
import { driverStatusDotClass, driverStatusLabel, driverStatusTextClass } from '../../../../services/driverStatus';

interface OrderCardGridProps {
  orders: DummyOrder[];
  /** Empty-state copy shown when `orders` is empty. Threaded from OrdersTable
   *  so the card grid and the table's noRowsMessage stay in sync (filter/search
   *  active vs. genuinely no orders). Falls back to the plain no-orders line. */
  emptyMessage?: string;
  orderDistanceEta: Record<string, OrderRouteInfo | null>;
  dummyDrivers: AvailableDriver[];
  onOpenDetail: (order: DummyOrder) => void;
  /** Open the detail modal already in edit mode (table action: Edit). */
  /* Action callbacks are omitted when the role cannot perform them — the
     matching control is hidden. */
  onEditOrder?: (order: DummyOrder) => void;
  onAssignDriver?: (order: DummyOrder) => void;
  /** Mark a non-scheduled store-pickup order collected (→ delivered). */
  onMarkCollected?: (order: DummyOrder) => void;
  /** Inline status change from the card's status dropdown (same as the table
   *  Status cell). When omitted the card shows a static badge. */
  onStatusUpdate?: (orderId: string, status: OrderStatus) => void;
  onReattempt?: (orderId: string) => void;
  onCancelOrder?: (order: DummyOrder) => void;
  /** Print the shipping label via the same flow the table row uses. */
  onPrintLabel?: (order: DummyOrder) => void;
  /** Print the invoice PDF via the same flow the table row uses. */
  onPrintInvoice: (order: DummyOrder) => void;
  /** Archive the order (soft delete, restorable) — table action: Archive. */
  onDeleteOrder?: (order: DummyOrder) => void;
  /** True for the order whose label is currently being printed — disables
   *  the menu item so we don't fire two print jobs back-to-back. */
  printingLabelOrderId?: string | null;
  /** Merchant's configured currency, threaded down so the card totals
   *  format with the same Intl rules the list view uses (the previous
   *  hard-coded `formatCurrency()` always rendered $, which was wrong
   *  for non-USD merchants). */
  currency?: string;
  /** Multi-select support (parity with the table + the customers/drivers card
   *  grids): the set of selected order ids and a per-card toggle. When omitted,
   *  no checkbox renders. */
  selectedIds?: Set<string>;
  onToggleSelect?: (order: DummyOrder) => void;
}

/* Driver presence dot / text / word — from the shared vocabulary, so a card
   reads the same as the table column and the roster. */
const driverToneFor = (status: AvailableDriver['status']) => ({
  dot: driverStatusDotClass(status),
  text: driverStatusTextClass(status),
  label: driverStatusLabel(status),
});

export const OrderCardGrid: React.FC<OrderCardGridProps> = ({
  orders,
  emptyMessage,
  orderDistanceEta,
  dummyDrivers,
  onOpenDetail,
  onEditOrder,
  onAssignDriver,
  onMarkCollected,
  onStatusUpdate,
  onReattempt,
  onPrintLabel,
  onPrintInvoice,
  onDeleteOrder,
  printingLabelOrderId,
  onCancelOrder,
  currency,
  selectedIds,
  onToggleSelect,
}) => {
  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-6 py-14 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100">
          <svg className="h-6 w-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
          </svg>
        </div>
        <p className="text-[13px] font-semibold text-gray-700">{emptyMessage ?? 'No orders yet'}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {orders.map((order) => {
        const routeInfo = orderDistanceEta[order.id];
        const etaLabel = orderEtaLabel(order.status, routeInfo?.eta ?? null);
        const fullDriver = order.driver ? dummyDrivers.find((driver) => driver.id === order.driver?.id) : null;
        // Roster first, then the avatar/presence the order payload carries —
        // a driver outside the assignable roster used to drop the whole
        // driver row off the card (and the avatar with it).
        const driverAvatar = order.driver?.avatar ?? fullDriver?.avatar;
        const driverStatus = fullDriver?.status ?? order.driver?.status ?? 'offline';
        const driverTone = order.driver ? driverToneFor(driverStatus) : null;
        const driverRating = fullDriver?.rating ?? order.driver?.rating ?? 0;
        const driverVehicle = fullDriver?.vehicle;
        // Store pickup: no courier ever. The card offers the stage-advance
        // button (Preparing → Ready for pickup → Picked up) in place of the
        // assign-driver treatment.
        const storePickup = isStorePickupOrder(order);
        const pickupActionable = storePickup && order.status !== 'delivered' && order.status !== 'cancelled' && order.status !== 'failed';
        const pickupReadyStage = storePickup && (order.status === 'picked_up' || order.status === 'in_transit');

        return (
          <div
            key={order.id}
            className={`group relative flex h-full cursor-pointer flex-col rounded-2xl border bg-white p-4 shadow transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${
              selectedIds?.has(order.id)
                ? 'border-[#2548AB] ring-1 ring-[#2548AB]/20 bg-blue-50/30'
                : 'border-gray-200 hover:border-[#2548AB]/30'
            }`}
            onClick={() => onOpenDetail(order)}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {onToggleSelect && (
                  <span onClick={(e) => e.stopPropagation()} className="shrink-0">
                    <input
                      type="checkbox"
                      checked={selectedIds?.has(order.id) ?? false}
                      onChange={() => onToggleSelect(order)}
                      aria-label={`Select order ${normalizeOrderNumber(order.orderNumber)}`}
                      className="cursor-pointer"
                    />
                  </span>
                )}
                <p className="text-[15px] font-bold text-gray-900">{normalizeOrderNumber(order.orderNumber)}</p>
                <PriorityBadge priority={order.priority} />
                {/* Operational badges — match the table view so a
                    merchant scanning either surface gets the same
                    signal. Each only renders when the underlying data
                    is set. */}
                {isStorePickupOrder(order) && <StorePickupBadge dense />}
                {(order.isMultiStop || (order.stops && order.stops.length > 1)) && (
                  <span className="inline-flex items-center rounded-full bg-violet-50 px-1.5 py-[1px] text-[10px] font-semibold text-violet-700">
                    {order.stops && order.stops.length > 1 ? `${order.stops.length} stops` : 'Multi-stop'}
                  </span>
                )}
                {order.scheduledDate && (
                  <span className="inline-flex items-center rounded-full bg-blue-50 px-1.5 py-[1px] text-[10px] font-semibold text-blue-700">
                    Scheduled
                  </span>
                )}
                {typeof order.codAmount === 'number' && order.codAmount > 0 && (
                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-1.5 py-[1px] text-[10px] font-semibold text-emerald-700 tabular-nums">
                    {isStorePickupOrder(order) ? 'Pay at pickup' : 'COD'} {formatMoney(order.codAmount, currency)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <OrderStatusDropdown order={order} small onSelect={onStatusUpdate} />
                {/* More-actions kebab — parity with the table row's action
                    set. Status-aware: cancelled rows can't be cancelled
                    again, delivered rows can't be edited / re-printed /
                    cancelled, etc. The Cancel item duplicates the inline
                    button so users who muscle-memory the kebab still
                    find it. */}
                <span onClick={(e) => e.stopPropagation()}>
                  <KebabMenu
                    title="More actions"
                    items={[
                      // Content edits stop at pickup — the parcel is already in
                      // a van, and the API refuses the write anyway.
                      ...(!onEditOrder || !canEditOrderContent(order.status) ? [] : [
                        {
                          label: 'Edit',
                          icon: (
                            <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>
                          ),
                          onClick: () => onEditOrder?.(order),
                        },
                      ]),
                      ...(!onPrintLabel || order.status === 'cancelled' ? [] : [
                        {
                          label: printingLabelOrderId === order.id ? 'Printing…' : 'Print label',
                          icon: (
                            <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" /></svg>
                          ),
                          onClick: () => {
                            if (printingLabelOrderId !== order.id) onPrintLabel?.(order);
                          },
                        },
                      ]),
                      {
                        label: 'Print invoice',
                        icon: (
                          <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                        ),
                        onClick: () => onPrintInvoice(order),
                      },
                      ...(onReattempt && order.status === 'failed' ? [
                        {
                          label: 'Reattempt',
                          icon: (
                            <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                          ),
                          onClick: () => onReattempt?.(order.id),
                        },
                      ] : []),
                      // Archive is finished-orders-only (see canArchiveOrder) —
                      // the API 409s on anything live, so the entry is omitted
                      // rather than offered and broken.
                      ...(onDeleteOrder && canArchiveOrder(order.status) ? [
                        {
                          label: 'Archive',
                          icon: (
                            <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8M10 12h4" /></svg>
                          ),
                          onClick: () => onDeleteOrder?.(order),
                        },
                      ] : []),
                    ]}
                  />
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-3">
              <ProfileAvatar name={order.customer.name} avatar={order.customer.avatar} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-[13px] font-semibold text-gray-900">{order.customer.name}</p>
                  {order.customer.rating != null && order.customer.rating > 0 && (
                    <CustomerRating rating={order.customer.rating} className="shrink-0" />
                  )}
                </div>
                <p className="truncate text-[11px] text-gray-500">{order.customer.email}</p>
                <p className="mt-1 text-[11px] text-gray-400">
                  {order.customer.phone}
                  <span className="mx-1.5 text-gray-300">•</span>
                  {formatShortDate(order.createdAt)} at {formatMerchantTime(order.createdAt)}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-gray-100/70 px-3 py-3 text-center">
              <div>
                <p className="text-[14px] font-bold text-gray-900">{formatMoney(order.total, currency)}</p>
                <p className="mt-0.5 text-[10px] uppercase tracking-wide text-gray-400">
                  Total{order.deliveryFee > 0 && ` · ${formatMoney(order.deliveryFee, currency)} fee`}
                </p>
              </div>
              <div>
                <p className="text-[14px] font-bold text-gray-900">{order.items.length}</p>
                <p className="mt-0.5 text-[10px] uppercase tracking-wide text-gray-400">Items</p>
              </div>
              <div>
                <p className={`text-[14px] font-bold ${etaLabel.cls}`}>{etaLabel.text}</p>
                <p className="mt-0.5 text-[10px] uppercase tracking-wide text-gray-400">ETA</p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-[12px] text-gray-600">
              <div className="rounded-xl border border-gray-200 bg-white px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gray-400">Type</p>
                <p className="mt-1 font-medium text-gray-800">{deliveryTypeLabelForOrder(order.deliveryType, order.status)}</p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gray-400">Distance</p>
                <p className="mt-1 font-medium text-gray-800">
                  {order.status === 'cancelled' || !routeInfo || !(routeInfo.distance > 0) || routeInfo.distance > IMPLAUSIBLE_ROUTE_KM
                    ? '-'
                    : formatRouteDistance(routeInfo.distance, routeInfo.approximate)}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gray-400">Delivery address</p>
                <p className="mt-1 text-[12px] leading-5 text-gray-700">{order.customer.address}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <SourceBadge source={order.source} />
                {order.tags.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gray-400">Tags</span>
                    <TagChips tags={order.tags.slice(0, 2)} />
                    {order.tags.length > 2 && (
                      <span className="text-[10px] font-medium text-gray-400">+{order.tags.length - 2}</span>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-gray-200 bg-slate-50/70 px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gray-400">Driver</p>
                {order.driver && driverTone ? (
                  <div className="mt-2 flex items-center gap-2.5">
                    <ProfileAvatar name={fullDriver?.name ?? order.driver.name} avatar={driverAvatar} size="xs" />
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-semibold text-gray-900">{fullDriver?.name ?? order.driver.name}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className={`inline-flex items-center gap-1 ${driverTone.text}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${driverTone.dot}`} />
                          {driverTone.label}
                        </span>
                        {driverRating > 0 && (<>
                          <span className="text-gray-300">•</span>
                          <DriverRating rating={driverRating} />
                        </>)}
                        {driverVehicle && (<>
                          <span className="text-gray-300">•</span>
                          <span className="text-gray-500">{driverVehicle}</span>
                        </>)}
                      </div>
                    </div>
                  </div>
                ) : order.status === 'failed' ? (!onReattempt ? null : (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onReattempt?.(order.id);
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700 transition-colors hover:bg-amber-100"
                  >
                    <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Reattempt delivery
                  </button>
                )) : storePickup ? (
                  <p className="mt-2 text-[12px] font-medium text-emerald-700">
                    {pickupReadyStage
                      ? 'Store pickup — ready for collection'
                      : order.status === 'delivered'
                        ? 'Store pickup — collected'
                        : 'Store pickup — preparing'}
                  </p>
                ) : (
                  <p className="mt-2 text-[12px] text-gray-500">
                    {order.status === 'delivered' || order.status === 'cancelled' ? 'No driver assigned' : 'Waiting for assignment'}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-auto flex items-center gap-2 border-t border-gray-200 pt-4">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onOpenDetail(order);
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2548AB] px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                View details
              </button>

              {/* Store pickup — the stage-advance button (Preparing → Ready
                  for pickup → Picked up) in place of assign-driver. */}
              {pickupActionable && onMarkCollected && (
                <MarkCollectedButton
                  variant="card"
                  className="flex-1"
                  label={pickupReadyStage ? 'Mark picked up' : 'Mark ready'}
                  onClick={() => onMarkCollected?.(order)}
                />
              )}

              {/* Assign / Reassign — visible on every non-final order so the
                  merchant can swap a driver who's gone offline mid-run. The
                  label, icon, and colour all flip based on whether the order
                  already has a driver. Hidden for store pickups (no courier). */}
                {onAssignDriver && !storePickup && order.status !== 'delivered' && order.status !== 'cancelled' && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onAssignDriver?.(order);
                  }}
                  className={
                    order.driver
                      ? 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2548AB]/20 bg-[#2548AB]/5 px-3 py-2 text-[12px] font-semibold text-[#2548AB] transition-colors hover:bg-[#2548AB]/10'
                      : 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-[12px] font-semibold text-orange-700 transition-colors hover:bg-orange-100'
                  }
                >
                  {order.driver ? (
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 12l3-3-3-3" />
                    </svg>
                  ) : (
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                    </svg>
                  )}
                  {order.driver ? 'Reassign' : 'Assign'}
                </button>
              )}

              {onCancelOrder && order.status !== 'delivered' && order.status !== 'cancelled' && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onCancelOrder?.(order);
                  }}
                  className="inline-flex items-center justify-center rounded-xl border border-gray-200 px-3 py-2 text-[12px] font-semibold text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-800"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
