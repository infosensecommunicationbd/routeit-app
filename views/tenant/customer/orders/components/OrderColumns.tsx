import React from 'react';
import type { ColDef } from '../../../../../components/common/DataTable';
import type { CustomerOrder } from '../../orderData';
import StatusBadge from '../../../../../components/common/StatusBadge';
import { PriorityBadge } from '../../../../dashboard/orders/components/StatusBadge';
import { StorePickupBadge } from '../../../../dashboard/orders/components/StorePickupBadge';
import { DELIVERY_TYPE_LABELS } from '../constants';
import { IMPLAUSIBLE_ROUTE_KM, formatRouteDistance, formatRouteDuration } from '../../../../../utils/formatRouteSummary';
import { orderStatusLabelFor } from '../../../../../services/orderStatus';
import { isRefundInFlight, normalizeOrderNumber } from '../../../../../services/orders';
import { DriverCell } from './DriverCell';
import { TagChips } from '../../../../dashboard/orders/components/TagChips';
import { formatInMerchantTz, formatOrderStamp } from '../../../../../utils/date';
import { formatMoney, formatCentsAsCurrency } from '../../../../../utils/money';
import { getCachedMerchantBrand } from '../../../../../services/merchantBrand';
import { customerOrderTotal } from '../orderTotal';
import { PlacedByStoreBadge } from './PlacedByStoreBadge';

export const columns: ColDef<CustomerOrder>[] = [
  {
    field: 'orderNumber',
    // Header name, widths, layout and the shared badge set all mirror the
    // merchant orders table's "Orders" column so the two read the same.
    headerName: 'Orders',
    flex: 1.2,
    minWidth: 130,
    cellRenderer: ({ data }) => {
      const currency = getCachedMerchantBrand().currency;
      const isPickup = !!data.isStorePickup;
      const isScheduled = data.deliveryType === 'scheduled';
      // Cash orders are collect-on-delivery — same emerald COD chip the
      // merchant row shows.
      const hasCod = data.paymentMethod === 'cash' && data.total > 0;
      // Badge set is deliberately limited to the merchant table's (store
      // pickup / scheduled / COD, plus priority beside the number). The
      // service-type, tip and refund chips were dropped — they stacked up to
      // four chips under a single order number and made the column unreadable
      // next to the merchant's. Tip and refund status still show on the order
      // detail and in the card view.
      const placedByStore = !!data.placedByStore;
      const hasBadges = isPickup || isScheduled || hasCod || placedByStore;
      return (
        // Opt out of the global sentence-case DOM pass — it would capitalise
        // the first letter of the tenant order prefix (`#alex-0017` →
        // `#Alex-0017`). normalizeOrderNumber alone isn't enough because that
        // pass runs after render, so re-normalise here and protect the cell,
        // mirroring the merchant OrderColumns.
        <div className="flex flex-col gap-0.5" data-no-sentence-case="true">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-gray-900">{normalizeOrderNumber(data.orderNumber)}</span>
            {data.priority && data.priority !== 'normal' && <PriorityBadge priority={data.priority} />}
          </div>
          {hasBadges && (
            <div className="flex flex-wrap items-center gap-1">
              {placedByStore && <PlacedByStoreBadge dense />}
              {isPickup && <StorePickupBadge dense />}
              {isScheduled && (
                <span className="inline-flex items-center rounded-full bg-blue-50 px-1.5 py-[1px] text-[10px] font-semibold text-blue-700 tabular-nums">
                  Scheduled{data.scheduledAt ? ` · ${formatOrderStamp(data.scheduledAt)}` : ''}
                </span>
              )}
              {hasCod && (
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-1.5 py-[1px] text-[10px] font-semibold text-emerald-700 tabular-nums">
                  COD {formatMoney(data.total, currency)}
                </span>
              )}
            </div>
          )}
        </div>
      );
    },
  },
  {
    field: 'status',
    headerName: 'Status',
    flex: 1.2,
    minWidth: 140,
    // Export the displayed label ("On the way") rather than the raw
    // enum key so the CSV matches what the user sees on screen.
    // Store-pickup rows swap in the pickup wording ("Picked up").
    valueGetter: ({ data }) => orderStatusLabelFor(data.status, { storePickup: !!data.isStorePickup }),
    // Canonical shared pill — identical colours, wording and store-pickup
    // emerald "Ready for pickup" treatment to the merchant orders table.
    cellRenderer: ({ data }) => (
      <StatusBadge status={data.status} size="order" storePickup={!!data.isStorePickup} />
    ),
  },
  {
    field: 'total',
    headerName: 'Total',
    flex: 0.8,
    minWidth: 90,
    // Export the formatted amount in the tenant currency so the CSV matches
    // what the customer sees on screen.
    valueGetter: ({ data }) => formatMoney(customerOrderTotal(data), getCachedMerchantBrand().currency),
    cellRenderer: ({ data }) => (
      <div>
        <span className="text-[13px] font-semibold text-gray-900">{formatMoney(customerOrderTotal(data), getCachedMerchantBrand().currency)}</span>
        <span className="ml-1.5 text-[11px] text-gray-400">{data.items} {data.items === 1 ? 'item' : 'items'}</span>
      </div>
    ),
  },
  {
    field: 'date',
    headerName: 'Date',
    flex: 1.2,
    minWidth: 130,
    sort: 'desc',
    cellRenderer: ({ data }) => {
      // Format the raw ISO instant (carries the timezone) — parsing the
      // trimmed `date` string mis-rendered on Chrome and blanked on Safari.
      // Fall back to the trimmed string for legacy/mock rows without dateIso.
      const iso = (data as { dateIso?: string }).dateIso ?? data.date;
      const dateStr = formatInMerchantTz(iso, { month: 'short', day: 'numeric' });
      const timeStr = formatInMerchantTz(iso, { hour: 'numeric', minute: '2-digit' });
      return (
        <div>
          <p className="text-[13px] text-gray-800">{dateStr}</p>
          <p className="text-[11px] text-gray-400">{timeStr}</p>
        </div>
      );
    },
  },
  {
    field: 'isStorePickup',
    headerName: 'Order type',
    flex: 0.9,
    minWidth: 120,
    // Export the plain label so the CSV reads "Store pickup" / "Delivery".
    valueGetter: ({ data }) => (data.isStorePickup ? 'Store pickup' : 'Delivery'),
    cellRenderer: ({ data }) => {
      const pickup = !!data.isStorePickup;
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2 py-[3px] text-[11px] font-semibold ${
            pickup
              ? 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-200'
              : 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-200'
          }`}
        >
          {pickup ? 'Store pickup' : 'Delivery'}
        </span>
      );
    },
  },
  {
    field: 'address',
    headerName: 'Address',
    // Fixed column width (not `flex`) — the shared DataTable wraps
    // every regular cell in a `min-w-max whitespace-nowrap` flex
    // container, so a flex-sized column will grow to fit a one-line
    // address and `line-clamp-2` on the inner span never engages.
    // Cap the column at 260 px and force the inner span to override
    // the parent's nowrap with `whitespace-normal break-words`, then
    // clamp to two visual lines with an ellipsis.
    width: 260,
    minWidth: 200,
    // Store-pickup orders have no dropoff address — surface the store's
    // pickup address instead so the column isn't blank.
    valueGetter: ({ data }) =>
      (data.isStorePickup ? data.pickupAddress || data.address : data.address) || '',
    cellRenderer: ({ data }) => {
      const isPickup = !!data.isStorePickup;
      const shown = (isPickup ? data.pickupAddress || data.address : data.address) || '';
      return (
        <div className="min-w-0" style={{ maxWidth: 240 }}>
          {isPickup && (
            <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-gray-400">
              Pickup at
            </span>
          )}
          <span
            className="block whitespace-normal break-words text-[12px] leading-snug text-gray-700 line-clamp-2"
            title={shown}
          >
            {shown || '-'}
          </span>
        </div>
      );
    },
  },
  {
    field: 'driver',
    headerName: 'Driver',
    flex: 1.2,
    minWidth: 150,
    // Export the plain driver name (the cell renders the rich badge).
    // Store pickup has no driver — export "N/A" so the CSV matches the cell.
    valueGetter: ({ data }) => (data.isStorePickup ? 'N/A' : data.driver ?? ''),
    cellRenderer: ({ data }) => (
      <DriverCell driver={data.driver} driverInfo={data.driverInfo} isStorePickup={data.isStorePickup} status={data.status} />
    ),
  },
  // ── Type · Distance · ETA ───────────────────────────────────────────────
  // Column ORDER, formatting and empty-state treatments mirror the merchant
  // orders table (views/dashboard/orders/components/OrderColumns.tsx) exactly,
  // so the same order reads identically on both surfaces.
  {
    field: 'deliveryType',
    headerName: 'Type',
    flex: 1,
    minWidth: 90,
    valueGetter: ({ data }) => DELIVERY_TYPE_LABELS[data.deliveryType] ?? data.deliveryType ?? '',
    cellRenderer: ({ data }) => (
      <span className="text-[12px] font-medium text-gray-600">
        {DELIVERY_TYPE_LABELS[data.deliveryType] ?? data.deliveryType}
      </span>
    ),
  },
  {
    field: 'distanceKm',
    headerName: 'Distance',
    flex: 0.8,
    minWidth: 80,
    // Real road distance from the shared useOrderRouteEta enrichment — the
    // same number the merchant table shows.
    valueGetter: ({ data }) => (data.driver ? data.distanceKm ?? 0 : 0),
    cellRenderer: ({ data }) => {
      if (!data) return null;
      // Delivered jobs have no "distance to go" — a single muted dot, matching
      // the ETA's "Delivered" badge (merchant parity).
      if (data.status === 'delivered') {
        return <span className="text-[14px] leading-none text-emerald-300" aria-label="Delivered">&bull;</span>;
      }
      if (data.status === 'cancelled' || data.status === 'failed') {
        return <span className="text-[12px] text-gray-300">-</span>;
      }
      // Before dispatch there's no route to surface yet.
      if (!data.driver) return <span className="text-[12px] text-gray-300">-</span>;
      const km = data.distanceKm;
      if (km == null || !(km > 0) || km > IMPLAUSIBLE_ROUTE_KM) {
        return <span className="text-[12px] text-gray-300">–</span>;
      }
      return <span className="text-[12px] text-gray-700 tabular-nums">{formatRouteDistance(km, data.distanceApproximate)}</span>;
    },
    comparator: (a: number, b: number) => a - b,
  },
  {
    field: 'eta',
    headerName: 'ETA',
    flex: 0.9,
    minWidth: 90,
    valueGetter: ({ data }) => (data.driver ? data.etaMinutes ?? 0 : 0),
    cellRenderer: ({ data }) => {
      if (!data) return null;
      if (data.status === 'delivered') {
        return <span className="text-[11px] font-semibold text-emerald-600">Delivered</span>;
      }
      // ETA without a driver is guesswork — hidden until dispatch, same as the
      // merchant table (never a fabricated number).
      if (!data.driver || data.status === 'cancelled' || data.status === 'failed') {
        return <span className="text-[12px] text-gray-300">-</span>;
      }
      const km = data.distanceKm;
      const mins = data.etaMinutes;
      // Keep ETA in lock-step with Distance: an implausible route has no
      // meaningful ETA either, so both cells hide together.
      if (mins == null || km == null || !(km > 0) || km > IMPLAUSIBLE_ROUTE_KM) {
        return <span className="text-[12px] text-gray-300">–</span>;
      }
      const isUrgent = mins <= 10;
      const isLong = mins > 30;
      const sign = mins < 0 ? '-' : '';
      return (
        <span className={`text-[12px] font-semibold tabular-nums ${isUrgent ? 'text-amber-600' : isLong ? 'text-gray-500' : 'text-[#2548AB]'}`}>
          {sign}{formatRouteDuration(Math.abs(mins))}
        </span>
      );
    },
    comparator: (a: number, b: number) => a - b,
  },
  {
    field: 'tags',
    headerName: 'Tags',
    flex: 1,
    minWidth: 120,
    // Hidden by default — same as the merchant orders table's Tags column;
    // toggle it on via the table's column picker.
    hide: true,
    valueGetter: ({ data }) => (data.tags ?? []).join(', '),
    cellRenderer: ({ data }) =>
      data.tags && data.tags.length > 0
        ? <TagChips tags={data.tags} />
        : <span className="text-[12px] text-gray-300">-</span>,
  },
];

/**
 * Track action button — matches the merchant Orders table
 * (views/dashboard/orders/components/OrderColumns.tsx): a labelled blue pill
 * (icon + "Track") rather than the bare icon the customer table used before, so
 * both modules read identically. Navigation stays with the parent via onTrack.
 */
const CustomerTrackButton: React.FC<{ order: CustomerOrder; onTrack: (order: CustomerOrder) => void }> = ({ order, onTrack }) => (
  <button
    type="button"
    onClick={(e) => { e.stopPropagation(); onTrack(order); }}
    aria-label={`Track ${order.orderNumber}`}
    className="inline-flex items-center gap-1 rounded-md border border-[#2548AB]/20 bg-[#2548AB]/5 px-2 py-1 text-[11px] font-semibold text-[#2548AB] transition hover:bg-[#2548AB]/10 dark:border-blue-400/40 dark:bg-blue-500/15 dark:text-blue-200 dark:hover:bg-blue-500/25"
  >
    <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.553 2.776A1 1 0 0021 18.382V7.618a1 1 0 00-1.447-.894L15 9m0 8V9m0 0L9 7" />
    </svg>
    Track
  </button>
);

/**
 * Pinned Track column for the customer Orders table. Kept as a factory (not a
 * static entry in `columns`) because the button needs the parent's onTrack
 * navigation handler. Mirrors the merchant table's Track column — renders the
 * pill only for in-flight orders; other rows show a placeholder dash.
 */
export function trackColumn(onTrack: (order: CustomerOrder) => void): ColDef<CustomerOrder> {
  return {
    field: 'id',
    headerName: 'Track',
    flex: 0.6,
    minWidth: 88,
    sortable: false,
    filter: false,
    // The rich button carries no useful text — keep the CSV cell blank.
    valueGetter: () => '',
    cellRenderer: ({ data }) => {
      const canTrack = !data.isStorePickup && (data.status === 'assigned' || data.status === 'picked_up' || data.status === 'in_transit');
      if (!canTrack) return <span className="text-[12px] text-gray-300">-</span>;
      return <CustomerTrackButton order={data} onTrack={onTrack} />;
    },
  };
}
