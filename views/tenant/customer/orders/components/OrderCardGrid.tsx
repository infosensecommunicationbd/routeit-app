import React from 'react';
import InlineLoader from '../../../../../components/common/InlineLoader';
import type { CustomerOrder } from '../../orderData';
import { DELIVERY_TYPE_LABELS } from '../constants';
import StatusBadge from '../../../../../components/common/StatusBadge';
import { isRefundInFlight, normalizeOrderNumber } from '../../../../../services/orders';
import { DriverCell } from './DriverCell';
import { TagChips } from '../../../../dashboard/orders/components/TagChips';
import { CANCELLABLE_STATUSES } from './OrdersDataTable';
import { PlacedByStoreBadge } from './PlacedByStoreBadge';
import { getMerchantTimezone, formatInMerchantTz, formatOrderStamp } from '../../../../../utils/date';
import { formatMoney, formatCentsAsCurrency } from '../../../../../utils/money';
import { IMPLAUSIBLE_ROUTE_KM, formatRouteDistance, orderEtaLabel } from '../../../../../utils/formatRouteSummary';
import { getCachedMerchantBrand } from '../../../../../services/merchantBrand';
import { customerOrderTotal } from '../orderTotal';

/** "Scheduled · Jul 1, 9:00 AM" from an ISO instant, so a scheduled order
 *  shows WHEN on the card instead of the bare "Scheduled" label. Falls back
 *  to "Scheduled" when the value isn't a parseable datetime. */
const formatScheduledLabel = (iso: string, tz?: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return DELIVERY_TYPE_LABELS.scheduled;
  return `Scheduled · ${formatOrderStamp(d, tz)}`;
};

interface OrderCardGridProps {
  ordersLoading: boolean;
  ordersTotal: number;
  cardFilteredOrders: CustomerOrder[];
  /** Selection — mirrors the list view's checkbox column so the grid
   *  supports the same bulk actions. */
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
  onSelect: (order: CustomerOrder) => void;
  onTrack: (order: CustomerOrder) => void;
  /** Open the rate-your-driver flow for a delivered order. */
  onRate: (order: CustomerOrder) => void;
  /** Reopen a saved draft in the order wizard (Continue editing — drafts only). */
  onEditDraft: (order: CustomerOrder) => void;
  /** Publish a saved draft into a live order (Place order — drafts only). */
  onPlaceDraft: (order: CustomerOrder) => void;
  /** Cancel a not-yet-picked-up order — same pending/assigned gate as the
   *  table's row action (backend enforces the same set). */
  onCancel: (order: CustomerOrder) => void;
}

export const OrderCardGrid: React.FC<OrderCardGridProps> = ({
  ordersLoading,
  ordersTotal,
  cardFilteredOrders,
  selectedIds,
  onToggleSelect,
  onSelect,
  onTrack,
  onRate,
  onEditDraft,
  onPlaceDraft,
  onCancel,
}) => {
  if (ordersLoading && ordersTotal === 0) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white px-6 py-14">
        <InlineLoader message="Loading your orders…" />
      </div>
    );
  }
  if (cardFilteredOrders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-6 py-14 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100">
          <svg className="h-6 w-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        </div>
        <p className="text-[13px] font-semibold text-gray-700">No orders found</p>
        <p className="mt-1 text-[12px] text-gray-400">Try adjusting your filters.</p>
      </div>
    );
  }
  const tz = getMerchantTimezone();
  const currency = getCachedMerchantBrand().currency;
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {cardFilteredOrders.map((order) => {
        // Format the raw ISO instant (carries the timezone); fall back to the
        // trimmed date string for legacy/mock rows without dateIso.
        const iso = (order as { dateIso?: string }).dateIso ?? order.date;
        const dateStr = formatInMerchantTz(iso, { month: 'short', day: 'numeric' }, tz);
        const timeStr = formatInMerchantTz(iso, { hour: 'numeric', minute: '2-digit' }, tz);
        // Same shared ETA wording + colour bands the merchant orders card uses.
        const etaLabel = orderEtaLabel(order.status, order.etaMinutes ?? null);
        const canTrack = !order.isStorePickup && (order.status === 'assigned' || order.status === 'picked_up' || order.status === 'in_transit');
        const isSelected = selectedIds?.has(String(order.id)) ?? false;
        return (
          <div
            key={order.id}
            role="button"
            tabIndex={0}
            onClick={() => onSelect(order)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect(order);
              }
            }}
            className={`flex cursor-pointer flex-col rounded-2xl border bg-white p-4 shadow transition-all hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#2548AB]/30 ${
              isSelected ? 'border-[#2548AB] ring-2 ring-[#2548AB]/40' : 'border-gray-200'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-2">
                {onToggleSelect && (
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => onToggleSelect(String(order.id))}
                    aria-label={`Select order ${order.orderNumber}`}
                    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/30"
                  />
                )}
                <div className="min-w-0">
                  {/* Order number typography matches the merchant orders card
                      (text-[15px] bold) so both surfaces lead with the same
                      anchor; the placed date sits underneath. */}
                  <p className="text-[15px] font-bold text-gray-900">{normalizeOrderNumber(order.orderNumber)}</p>
                  <p className="text-[11px] text-gray-400">{dateStr} · {timeStr}</p>
                  {order.placedByStore && <div className="mt-1"><PlacedByStoreBadge dense /></div>}
                </div>
              </div>
              {/* Canonical shared status pill — same colours, wording and
                  store-pickup emerald "Ready for pickup" treatment the
                  merchant table/cards render. */}
              <StatusBadge
                status={order.status}
                size="order"
                storePickup={!!order.isStorePickup}
                className="shrink-0"
              />
            </div>
            {/* Order-type + service / tip / refund pills — same shape as the
                list view so the customer can scan their history at a glance.
                The order-type pill (Store pickup / Delivery) always shows;
                the service pill comes from the wizard's first step
                (customer:<service> order_origin), the others from
                tipCents + refundStatus. */}
            <div className="mt-2 flex flex-wrap items-center gap-1">
              <span
                className={`inline-flex items-center rounded-full px-2 py-[2px] text-[10px] font-semibold ${
                  order.isStorePickup
                    ? 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-200'
                    : 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-200'
                }`}
              >
                {order.isStorePickup ? 'Store pickup' : 'Delivery'}
              </span>
              {order.serviceType && (
                  <span className="inline-flex items-center rounded-full bg-[#2548AB]/10 px-2 py-[2px] text-[10px] font-semibold text-[#2548AB] capitalize">
                    {order.serviceType.replace(/_/g, ' ')}
                  </span>
                )}
                {(order.tipCents ?? 0) > 0 && (
                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-[2px] text-[10px] font-semibold text-emerald-700">
                    Tipped {formatCentsAsCurrency(order.tipCents ?? 0, currency)}
                  </span>
                )}
                {isRefundInFlight(order.refundStatus) && (
                  <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-[2px] text-[10px] font-semibold text-amber-700">
                    Refund pending
                  </span>
                )}
              </div>

            {/* Total / Items / ETA stat block + Type / Distance boxes — the
                same layout, labels and formatting as the merchant orders card,
                so an order reads identically on both surfaces. Distance and
                ETA come from the shared useOrderRouteEta enrichment (real
                road values); '-' when no route resolved. */}
            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-gray-100/70 px-3 py-3 text-center">
              <div>
                <p className="text-[14px] font-bold text-gray-900">{formatMoney(customerOrderTotal(order), currency)}</p>
                <p className="mt-0.5 text-[10px] uppercase tracking-wide text-gray-400">Total</p>
              </div>
              <div>
                <p className="text-[14px] font-bold text-gray-900">{order.items}</p>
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
                <p className="mt-1 font-medium text-gray-800">
                  {order.deliveryType === 'scheduled' && order.scheduledAt
                    ? formatScheduledLabel(order.scheduledAt, tz)
                    : DELIVERY_TYPE_LABELS[order.deliveryType]}
                </p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gray-400">Distance</p>
                <p className="mt-1 font-medium text-gray-800">
                  {order.status === 'cancelled' || order.distanceKm == null || !(order.distanceKm > 0) || order.distanceKm > IMPLAUSIBLE_ROUTE_KM
                    ? '-'
                    : formatRouteDistance(order.distanceKm, order.distanceApproximate)}
                </p>
              </div>
            </div>

            <div className="mt-3 space-y-1.5 border-t border-gray-200 pt-3">
              <div className="flex items-start gap-2">
                <svg className="h-3.5 w-3.5 shrink-0 text-gray-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {/* Store pickup has no dropoff — show the store's pickup
                    address instead, tagged so it's clear it's the collection
                    point, not a delivery destination. */}
                <span className="min-w-0 truncate text-[12px] text-gray-700">
                  {order.isStorePickup && <span className="mr-1 font-semibold text-gray-400">Pickup at</span>}
                  {(order.isStorePickup ? order.pickupAddress || order.address : order.address) || '-'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {/* ETA moved into the stat block above (merchant parity) so it
                    isn't rendered twice on the same card. */}
                <DriverCell driver={order.driver} driverInfo={order.driverInfo} isStorePickup={order.isStorePickup} status={order.status} />
              </div>
              {/* Order tags — same "Tags · first two chips · +N" row the
                  merchant order card shows, so a tagged order reads
                  identically on both surfaces. */}
              {(order.tags?.length ?? 0) > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gray-400">Tags</span>
                  <TagChips tags={(order.tags ?? []).slice(0, 2)} />
                  {(order.tags?.length ?? 0) > 2 && (
                    <span className="text-[10px] font-medium text-gray-400">+{(order.tags?.length ?? 0) - 2}</span>
                  )}
                </div>
              )}
            </div>

            {canTrack && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTrack(order);
                }}
                className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2548AB]/20 bg-[#2548AB]/5 px-3 py-1.5 text-[11px] font-semibold text-[#2548AB] transition-colors hover:bg-[#2548AB]/10 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-500/25"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16V5a1 1 0 00-1-1H4a1 1 0 00-1 1v11a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h3.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1" />
                </svg>
                Track order
              </button>
            )}

            {/* Continue editing — reopens a saved draft in the order wizard.
                Drafts only; mirrors the table's Continue editing row action. */}
            {order.status === 'draft' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEditDraft(order);
                }}
                className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2548AB]/20 bg-[#2548AB]/5 px-3 py-1.5 text-[11px] font-semibold text-[#2548AB] transition-colors hover:bg-[#2548AB]/10 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-500/25"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Continue editing
              </button>
            )}

            {/* Place order — publishes a saved draft into a live order.
                Drafts only; mirrors the table's Place order row action. */}
            {order.status === 'draft' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPlaceDraft(order);
                }}
                className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2548AB]/20 bg-[#2548AB] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                Place order
              </button>
            )}

            {/* Cancel — only while the order hasn't been picked up yet
                (pending/assigned), mirroring the table's row action and the
                backend gate. Opens the same confirm modal. */}
            {CANCELLABLE_STATUSES.has(order.status) && !order.placedByStore && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCancel(order);
                }}
                className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
                Cancel order
              </button>
            )}

            {/* Rate is a one-time DRIVER review — hidden once rated and for
                store-pickup orders (which never have a driver). */}
            {order.status === 'delivered' && !order.hasReview && !order.isStorePickup && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRate(order);
                }}
                className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-700 transition-colors hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
              >
                <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.951a1 1 0 00.95.69h4.152c.969 0 1.371 1.24.588 1.81l-3.36 2.44a1 1 0 00-.363 1.118l1.287 3.95c.3.921-.755 1.688-1.54 1.118l-3.36-2.44a1 1 0 00-1.175 0l-3.36 2.44c-.784.57-1.838-.197-1.538-1.118l1.285-3.95a1 1 0 00-.362-1.118l-3.36-2.44c-.785-.57-.38-1.81.588-1.81h4.153a1 1 0 00.95-.69l1.286-3.951z" />
                </svg>
                Rate driver
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};
