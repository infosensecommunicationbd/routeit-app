import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { ColDef } from '../../../../components/common/DataTable';
import type { DummyOrder, AvailableDriver, OrderStatus } from '../types';
import { driverStatusDotClass, driverStatusLabel, driverStatusTextClass } from '../../../../services/driverStatus';
import type { BatchImport } from '../../../../data/mockDashboardData';
import { StatusBadge, PriorityBadge } from './StatusBadge';
import { OrderStatusDropdown } from './OrderStatusDropdown';
import { TagChips } from './TagChips';
import { SourceBadge } from './SourceBadge';
import { isStorePickupOrder } from '../fulfillment';
import type { OrderRouteInfo } from '../../../../utils/useOrderRouteEta';
import { StorePickupBadge } from './StorePickupBadge';
import { formatShortDate, STATUS_CONFIG } from '../constants';
import { formatMerchantTime, formatMerchantDate } from '../../../../utils/date';
import { formatMoney } from '../../../../utils/money';
import { deliveryTypeLabelForOrder } from '../../../../services/orderVocabulary';
import ProfileAvatar from '../../../../components/common/ProfileAvatar';
import DriverRating from '../../../../components/common/DriverRating';
import CustomerRating from '../../../../components/common/CustomerRating';
import OrderAge from '../../../../components/common/OrderAge';
import AssignDriverButton from '../../../../components/common/AssignDriverButton';
import { normalizeOrderNumber } from '../../../../services/orders';
import { orderStatusLabel, orderStatusLabelFor } from '../../../../services/orderStatus';
import { IMPLAUSIBLE_ROUTE_KM, formatRouteDistance, formatRouteDuration } from '../../../../utils/formatRouteSummary';

/**
 * Track icon button + on-hover info tooltip for a single order row.
 *
 * Shows driver name, road distance + ETA, and the order status. Data
 * already lives in scope (orderDistanceEta + the order's driver field)
 * so no extra API call is needed — the tooltip is "free" alongside
 * the existing Track action.
 *
 * Lifted out of the cellRenderer so the hover state belongs to the
 * button, not the table row, and so the tooltip can portal-style
 * itself in front of neighbouring cells.
 */
const TrackButton: React.FC<{
  order: DummyOrder;
  driver: AvailableDriver | null;
  distanceKm: number | null;
  distanceApproximate?: boolean;
  etaMin: number | null;
  onTrack: (order: DummyOrder) => void;
}> = ({ order, driver, distanceKm, distanceApproximate, etaMin, onTrack }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  // Position the tooltip relative to the button — flip to below when
  // there's not enough room above (typical for the top row of the
  // table). `position: fixed` so the tooltip escapes the cell's
  // overflow:hidden container.
  useLayoutEffect(() => {
    if (!open || !ref.current) { setPos(null); return; }
    const rect = ref.current.getBoundingClientRect();
    const TOOLTIP_HEIGHT = 110;
    const flipDown = rect.top - TOOLTIP_HEIGHT - 8 < 0;
    setPos({
      top: flipDown ? rect.bottom + 8 : rect.top - TOOLTIP_HEIGHT - 8,
      left: rect.left + rect.width / 2,
    });
  }, [open]);

  // Shared formatters so the tooltip renders the exact same "3.4 km" /
  // "1h 30m" strings as the table cells and every map surface.
  const formattedDistance = distanceKm != null && distanceKm > 0 && distanceKm <= IMPLAUSIBLE_ROUTE_KM
    ? formatRouteDistance(distanceKm, distanceApproximate)
    : null;
  const formattedEta = etaMin != null && etaMin > 0
    ? formatRouteDuration(etaMin)
    : null;

  // Status pill colours — derived from the shared STATUS_CONFIG so the
  // tooltip dot stays in lock-step with the Status column StatusBadge.
  const statusLabel = isStorePickupOrder(order)
    ? orderStatusLabelFor(order.status, { storePickup: true })
    : STATUS_CONFIG[order.status as OrderStatus]?.label ?? orderStatusLabel(order.status);
  const dotClass = STATUS_CONFIG[order.status as OrderStatus]?.dot ?? 'bg-gray-400';

  return (
    <div
      ref={ref}
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onTrack(order); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label={`Track ${order.orderNumber}`}
        className="inline-flex items-center gap-1 rounded-md border border-[#2548AB]/20 bg-[#2548AB]/5 px-2 py-1 text-[11px] font-semibold text-[#2548AB] transition hover:bg-[#2548AB]/10 dark:border-blue-400/40 dark:bg-blue-500/15 dark:text-blue-200 dark:hover:bg-blue-500/25"
      >
        <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.553 2.776A1 1 0 0021 18.382V7.618a1 1 0 00-1.447-.894L15 9m0 8V9m0 0L9 7" />
        </svg>
        Track
      </button>
      {open && pos && createPortal(
        <div
          style={{ position: 'fixed', top: pos.top, left: pos.left, transform: 'translateX(-50%)', zIndex: 9999 }}
          className="pointer-events-none min-w-[180px] rounded-xl border border-gray-200 bg-white px-3 py-2.5 shadow-xl"
          role="tooltip"
        >
          {order.status === 'delivered' ? (
            <>
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-600">
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>Delivered</span>
              </div>
              {formattedDistance && (
                <p className="mt-1 text-[11px] text-gray-500 tabular-nums">
                  <span aria-hidden="true">📍 </span>{formattedDistance}
                </p>
              )}
            </>
          ) : driver ? (
            <>
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-gray-900">
                <svg className="h-3.5 w-3.5 text-[#2548AB]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 13l1.5-4a2 2 0 011.9-1.4h11.2a2 2 0 011.9 1.4L21 13v4a1 1 0 01-1 1h-1.5M5.5 18H4a1 1 0 01-1-1v-4M3 13h18" />
                </svg>
                <span className="truncate max-w-[140px]" data-no-sentence-case="true">{driver.name}</span>
              </div>
              {(formattedDistance || formattedEta) && (
                <p className="mt-1 text-[11px] text-gray-500 tabular-nums">
                  <span aria-hidden="true">📍 </span>
                  {formattedDistance || ''}
                  {formattedDistance && formattedEta ? ' · ' : ''}
                  {formattedEta || ''}
                </p>
              )}
              <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-gray-600">
                <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
                {statusLabel}
              </p>
            </>
          ) : (
            <>
              <p className="text-[12px] font-semibold text-gray-900">No driver assigned</p>
              {formattedDistance && (
                <p className="mt-1 text-[11px] text-gray-500 tabular-nums">
                  <span aria-hidden="true">📍 </span>{formattedDistance}
                </p>
              )}
              <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-gray-600">
                <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
                {statusLabel}
              </p>
            </>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
};

interface OrderColumnsParams {
  driverOrderCounts: Record<string, number>;
  orderDistanceEta: Record<string, OrderRouteInfo | null>;
  dummyDrivers: AvailableDriver[];
  /** Open the shared full-page reassign-driver modal for this order. The
   *  modal handles both initial assignment (no current driver) and
   *  reassignment, so a single entry point covers every row state. */
  /** Omitted when the role cannot assign drivers — the row shows a dash. */
  onOpenAssignModal?: (order: DummyOrder) => void;
  onReattempt?: (orderId: string) => void;
  /** Mark a store-pickup order collected — moves it straight to delivered
   *  (no driver). Only surfaced on non-scheduled store-pickup rows. */
  onMarkCollected?: (order: DummyOrder) => void;
  /** Inline status change from the Status-column dropdown. When omitted the
   *  cell degrades to a static badge (e.g. the trash list). */
  onStatusUpdate?: (orderId: string, status: OrderStatus) => void;
  /** Open the Track modal — focused map view rendered with the shared
   *  DeliveryMap, identical to the Deliveries page. */
  onTrack?: (order: DummyOrder) => void;
  /** Currency code used to format the Total column. Defaults to USD so
   *  callers that don't pass it keep working. */
  currency?: string;
  /** When `'only'`, the table is showing the Archived list — render the
   *  inline "Archived on …" subtitle under each order number. */
  trashView?: 'active' | 'only';
}

export function getOrderColumns(params: OrderColumnsParams): ColDef<DummyOrder>[] {
  const {
    driverOrderCounts,
    orderDistanceEta,
    dummyDrivers,
    onOpenAssignModal,
    onReattempt,
    onStatusUpdate,
    onTrack,
    currency,
    trashView,
  } = params;

  return [
    {
      field: 'orderNumber', headerName: 'Orders', flex: 1.2, minWidth: 130,
      cellRenderer: (p: any) => {
        const order = p.data as DummyOrder;
        if (!order) return null;
        // Belt-and-suspenders: the mapper already normalises, but a stale row
        // (HMR, optimistic update that spread `o.orderNumber` from elsewhere)
        // could carry an upper/mixed-case form — lowercase at the render
        // boundary so the table column is always definitive.
        const stopCount = order.stops?.length ?? 0;
        const hasMultiStop = order.isMultiStop || stopCount > 1;
        const hasScheduled = !!order.scheduledDate;
        const hasCod = typeof order.codAmount === 'number' && order.codAmount > 0;
        const hasStorePickup = isStorePickupOrder(order);
        const driverUnread = order.driverUnreadMessages ?? 0;
        const hasDriverUnread = driverUnread > 0;
        // Every order shows its payment method inline, not just COD — card /
        // online orders used to show nothing here, which read as "only COD is
        // recorded". COD keeps its amount chip; the rest get a neutral label
        // matching the (hidden-by-default) Payment column's vocabulary.
        const paymentChip = hasCod
          ? null
          : ({ cash: 'Cash', card: 'Card', online: 'Paid online', other: 'Other', wallet: 'Wallet' } as Record<string, string>)[order.paymentMethod] ?? null;
        return (
          // Opt out of the global sentence-case pass: it would capitalise
          // the first letter of the tenant order prefix (`#alex-0014` →
          // `#Alex-0014`) and touch the COD badge. normalizeOrderNumber
          // alone isn't enough because that DOM pass runs after render.
          // Badges here are authored correctly so protecting the whole
          // cell is safe.
          <div className="flex flex-col gap-0.5" data-no-sentence-case="true">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold text-gray-900">{normalizeOrderNumber(p.value)}</span>
              {order.priority !== 'normal' && <PriorityBadge priority={order.priority} />}
            </div>
            {(hasMultiStop || hasScheduled || hasCod || hasStorePickup || paymentChip || hasDriverUnread) && (
              <div className="flex flex-wrap items-center gap-1">
                {hasStorePickup && <StorePickupBadge dense />}
                {hasDriverUnread && (
                  <span
                    className="inline-flex items-center rounded-full bg-amber-50 px-1.5 py-[1px] text-[10px] font-semibold text-amber-700"
                    title="Unread driver messages on this order — open the order to read them"
                  >
                    {driverUnread} unread driver {driverUnread === 1 ? 'text' : 'texts'}
                  </span>
                )}
                {hasMultiStop && (
                  <span className="inline-flex items-center rounded-full bg-violet-50 px-1.5 py-[1px] text-[10px] font-semibold text-violet-700">
                    {stopCount > 1 ? `${stopCount} stops` : 'Multi-stop'}
                  </span>
                )}
                {hasScheduled && (
                  <span className="inline-flex items-center rounded-full bg-blue-50 px-1.5 py-[1px] text-[10px] font-semibold text-blue-700">
                    {order.estimatedDelivery ? `Scheduled · ${formatShortDate(order.estimatedDelivery)}` : 'Scheduled'}
                  </span>
                )}
                {hasCod && (
                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-1.5 py-[1px] text-[10px] font-semibold text-emerald-700 tabular-nums">
                    {hasStorePickup ? 'Pay at pickup' : 'COD'} {formatMoney(order.codAmount ?? 0, currency)}
                  </span>
                )}
                {paymentChip && (
                  <span className="inline-flex items-center rounded-full bg-gray-100 px-1.5 py-[1px] text-[10px] font-semibold text-gray-600">
                    {paymentChip}
                  </span>
                )}
              </div>
            )}
            {trashView === 'only' && order.deletedAt && (
              <p className="text-[11px] text-gray-500">
                Archived on {formatShortDate(order.deletedAt)}, {formatMerchantTime(order.deletedAt)}
              </p>
            )}
          </div>
        );
      },
    },
    {
      field: 'customer', headerName: 'Customer', flex: 2, minWidth: 180,
      valueGetter: (p: any) => p.data?.customer?.name || '',
      // Explicit string comparator — TanStack's 'auto' sort detects the
      // type from the *first* row's value, so a row with an empty customer
      // name in position 0 made it pick the numeric sort and sorting
      // by Customer effectively no-op'd. Locale-compare always works.
      comparator: (a: string, b: string) => String(a ?? '').localeCompare(String(b ?? ''), undefined, { sensitivity: 'base' }),
      cellRenderer: (p: any) => {
        const order = p.data as DummyOrder;
        if (!order?.customer) return null;
        // Phone is more operationally useful than email for dispatch — the
        // dispatcher calls the customer, not emails them. Email stays visible
        // inside the full detail modal. Avatar matches the driver column so
        // the table feels symmetrical.
        const contact = order.customer.phone || order.customer.email || '';
        return (
          <div className="flex items-center gap-2.5">
            <div className="flex-shrink-0">
              <ProfileAvatar name={order.customer.name} avatar={order.customer.avatar} size="sm" />
            </div>
            <div className="min-w-0">
              {/* Saved customers link to their profile (same affordance as the
                  driver name → driver detail). Guests / one-time orders carry
                  no customer_id, so they stay as plain text. stopPropagation so
                  the link doesn't also trigger the row's open-detail click. */}
              {order.customer.id ? (
                <Link
                  to={`/dashboard/customers/${order.customer.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="whitespace-nowrap text-[13px] font-medium leading-tight text-gray-900 hover:text-[#2548AB] hover:underline transition-colors"
                >
                  {order.customer.name}
                </Link>
              ) : (
                <p className="whitespace-nowrap text-[13px] font-medium leading-tight text-gray-900">{order.customer.name}</p>
              )}
              {/* The ★ deep-links to the customer's Ratings tab, where the
                  full history shows WHO rated (driver / store) and lets the
                  merchant edit — the bare figure gave no way to find that. */}
              {contact && (
                <p className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-[11px] leading-tight text-gray-500">
                  <span>{contact}</span>
                  {order.customer.rating != null && order.customer.rating > 0 && (<>
                    <span className="text-gray-300">&middot;</span>
                    {order.customer.id ? (
                      <Link
                        to={`/dashboard/customers/${order.customer.id}?tab=ratings`}
                        onClick={(e) => e.stopPropagation()}
                        title="View this customer's ratings"
                        className="hover:opacity-70 transition-opacity"
                      >
                        <CustomerRating rating={order.customer.rating} />
                      </Link>
                    ) : (
                      <CustomerRating rating={order.customer.rating} />
                    )}
                  </>)}
                </p>
              )}
              {!contact && order.customer.rating != null && order.customer.rating > 0 && (
                <div className="mt-0.5">
                  {order.customer.id ? (
                    <Link
                      to={`/dashboard/customers/${order.customer.id}?tab=ratings`}
                      onClick={(e) => e.stopPropagation()}
                      title="View this customer's ratings"
                      className="hover:opacity-70 transition-opacity"
                    >
                      <CustomerRating rating={order.customer.rating} />
                    </Link>
                  ) : (
                    <CustomerRating rating={order.customer.rating} />
                  )}
                </div>
              )}
              {order.branchName && (
                <p className="mt-0.5 flex items-center gap-1 whitespace-nowrap text-[10px] leading-tight text-gray-400">
                  <svg className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  {order.branchName}
                </p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      field: 'status', headerName: 'Status', flex: 1.2, minWidth: 110, filter: false,
      cellRenderer: (p: any) => {
        const order = p.data as DummyOrder | undefined;
        if (!p.value || !order) return null;
        // Inline status dropdown (same design as the Customers list). Store-
        // pickup orders read Preparing → Ready for pickup → Picked up (display-
        // only; the underlying status tokens are unchanged). The dropdown falls
        // back to a static badge on the trash list / terminal orders.
        return <OrderStatusDropdown order={order} onSelect={onStatusUpdate} />;
      },
    },
    {
      field: 'total', headerName: 'Total', flex: 1, minWidth: 100,
      cellRenderer: (p: any) => {
        const order = p.data as DummyOrder;
        if (!order) return null;
        return (<div><p className="text-[13px] font-semibold text-gray-900">{formatMoney(order.total, currency)}</p><p className="text-[11px] text-gray-500 mt-0.5 normal-case">{order.items.length} {order.items.length !== 1 ? 'items' : 'item'}</p></div>);
      },
    },
    {
      field: 'createdAt', headerName: 'Date', flex: 1.2, minWidth: 170, sort: 'desc',
      cellRenderer: (p: any) => {
        const order = p.data as DummyOrder;
        if (!order) return null;
        return (
          <div className="whitespace-nowrap">
            <p className="text-[13px] font-medium text-gray-700">{formatShortDate(order.createdAt)}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-gray-500">
              <span className="shrink-0">{formatMerchantTime(order.createdAt)}</span>
              {/* Age since placed — the timestamp alone makes the reader do the
                  subtraction, and an order sitting for hours should stand out. */}
              <OrderAge createdAt={order.createdAt} endedAt={order.deliveryTime} status={order.status} icon={false} />
            </p>
          </div>
        );
      },
      comparator: (a: Date, b: Date) => a.getTime() - b.getTime(),
    },
    {
      // Delivery vs Store pickup — mirrors the customer orders table's
      // "Order type" column (same header, position, labels and chip colours)
      // so the same order reads identically on both surfaces. Derived from
      // the real order via isStorePickupOrder, never a stored/faked flag;
      // `field` is just a column id, the valueGetter supplies the value.
      field: 'orderType', headerName: 'Order type', flex: 0.9, minWidth: 120,
      // Export the plain label so the CSV reads "Store pickup" / "Delivery".
      valueGetter: (p: any) => {
        const order = p.data as DummyOrder | undefined;
        if (!order) return '';
        return isStorePickupOrder(order) ? 'Store pickup' : 'Delivery';
      },
      cellRenderer: (p: any) => {
        const order = p.data as DummyOrder | undefined;
        if (!order) return null;
        const pickup = isStorePickupOrder(order);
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
      field: 'driver', headerName: 'Driver', flex: 2, minWidth: 160,
      valueGetter: (p: any) => p.data?.driver?.name || '',
      cellRenderer: (p: any) => {
        const order = p.data as DummyOrder;
        if (!order) return null;
        const d = order.driver;
        if (!d) {
          if (order.status === 'failed' && onReattempt) {
            return (
              <button
                onClick={(e) => { e.stopPropagation(); onReattempt(order.id); }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 hover:border-amber-300 transition-all cursor-pointer"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                Reattempt
              </button>
            );
          }
          if (order.status === 'cancelled' || order.status === 'delivered') {
            return <span className="text-[11px] text-gray-400">-</span>;
          }
          // A draft has never been published, so there is nothing to dispatch:
          // the assignment doesn't stick (the row comes back driverless) and
          // the offer would be for an order the driver can't actually run.
          // Assigning becomes available the moment the draft is placed.
          if (order.status === 'draft') {
            return <span className="text-[11px] text-gray-400" title="Place the draft before assigning a driver">-</span>;
          }
          // Store pickup — no courier is ever involved, so the Driver column
          // just shows a dash (like ETA/distance for orders without a value).
          // The pickup lifecycle (Preparing → Ready for pickup → Picked up) is
          // advanced from the inline Status dropdown, not here.
          if (isStorePickupOrder(order)) {
            return <span className="text-[11px] text-gray-400">-</span>;
          }
          if (!onOpenAssignModal) {
            return <span className="text-[11px] text-gray-400">-</span>;
          }
          return (
            <AssignDriverButton
              variant="row"
              onClick={() => onOpenAssignModal(order)}
            />
          );
        }
        const fullDriver = dummyDrivers.find(dr => dr.id === d.id);
        // Roster first (live 25s poll), then the presence the order payload
        // carries — a driver outside the assignable roster (unverified,
        // suspended, beyond the page cap) otherwise always read "offline".
        const status = fullDriver?.status || d.status || 'offline';
        const rating = fullDriver?.rating ?? d.rating ?? 0;
        const orderCount = driverOrderCounts[d.id] || 0;
        const statusColor = driverStatusDotClass(status);
        // Fall back to the merchant-roster avatar when the order payload
        // doesn't carry one (the orders endpoint only returns id+name; the
        // photo lives on the driver record we already fetched separately).
        const driverAvatar = d.avatar || fullDriver?.avatar;
        return (
          <div className="flex items-center gap-2.5">
            <div className="flex-shrink-0">
              <ProfileAvatar name={d.name} avatar={driverAvatar} size="sm" />
            </div>
            <div>
              <Link
                to={`/dashboard/drivers/${d.id}`}
                onClick={(e) => e.stopPropagation()}
                className="whitespace-nowrap text-[13px] font-semibold leading-tight text-gray-800 hover:text-[#2548AB] hover:underline transition-colors"
              >
                {d.name}
              </Link>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${driverStatusTextClass(status)}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${statusColor}`} />
                  {driverStatusLabel(status)}
                </span>
                {rating > 0 && (<>
                  <span className="text-[11px] text-gray-400">&middot;</span>
                  <DriverRating rating={rating} />
                </>)}
                <span className="text-[11px] text-gray-400">&middot;</span>
                <span className="text-[11px] text-gray-500" data-no-sentence-case="true">{orderCount} order{orderCount !== 1 ? 's' : ''}</span>
                {fullDriver?.vehicle && (<>
                  <span className="text-[11px] text-gray-400">&middot;</span>
                  <span className="text-[11px] text-gray-500">{fullDriver.vehicle}</span>
                </>)}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      field: 'deliveryType', headerName: 'Type', flex: 1, minWidth: 90,
      cellRenderer: (p: any) => <span className="text-[12px] text-gray-600 font-medium">{deliveryTypeLabelForOrder(p.value, p.data?.status)}</span>,
    },
    {
      // Field needs to be unique across the column set so TanStack's
      // sort state has a stable column id — Track also uses field='id',
      // and that collision was making clicks on this header silently
      // toggle the wrong sort column. Renaming the accessor key (the
      // valueGetter overrides data access anyway) gives this column
      // its own id without affecting how rows are read.
      field: 'distance', headerName: 'Distance', flex: 0.8, minWidth: 80,
      valueGetter: (p: any) => {
        const order = p.data as DummyOrder | undefined;
        // Only rank by distance when we actually have a driver — otherwise
        // the value is meaningless and shouldn't influence sorting.
        if (!order?.driver) return 0;
        return orderDistanceEta[order.id]?.distance ?? 0;
      },
      cellRenderer: (p: any) => {
        const order = p.data as DummyOrder;
        if (!order) return null;
        // Delivered jobs no longer have a "distance to go" — show a single
        // muted dot to match the ETA's "Delivered" badge instead of a noisy
        // em-dash, since the row is otherwise complete.
        if (order.status === 'delivered') {
          return <span className="text-[14px] leading-none text-emerald-300" aria-label="Delivered">&bull;</span>;
        }
        // Cancelled / failed: no live route to surface.
        if (order.status === 'cancelled' || order.status === 'failed') {
          return <span className="text-[12px] text-gray-300">-</span>;
        }
        // Pending without a driver: nothing meaningful yet — wait for dispatch.
        if (!order.driver) {
          return <span className="text-[12px] text-gray-300">-</span>;
        }
        const info = orderDistanceEta[order.id];
        // Implausible (intercontinental) routes resolve to distance 0; show an
        // en dash rather than a bogus "0 km" or a galaxy-scale number.
        if (!info || !(info.distance > 0) || info.distance > IMPLAUSIBLE_ROUTE_KM) {
          return <span className="text-[12px] text-gray-300">–</span>;
        }
        return (
          <span className="text-[12px] text-gray-700 tabular-nums">
            {formatRouteDistance(info.distance, info.approximate)}
          </span>
        );
      },
      comparator: (a: number, b: number) => a - b,
    },
    {
      field: 'estimatedDelivery', headerName: 'ETA', flex: 0.9, minWidth: 90,
      valueGetter: (p: any) => {
        const order = p.data as DummyOrder | undefined;
        if (!order?.driver) return 0;
        return orderDistanceEta[order.id]?.eta ?? 0;
      },
      cellRenderer: (p: any) => {
        const order = p.data as DummyOrder;
        if (!order) return null;
        if (order.status === 'delivered') return <span className="text-[11px] font-semibold text-emerald-600">Delivered</span>;
        // ETA without a driver is guesswork — hide until dispatch is done.
        if (!order.driver || order.status === 'cancelled') {
          return <span className="text-[12px] text-gray-300">-</span>;
        }
        const info = orderDistanceEta[order.id];
        // Keep ETA in lock-step with Distance: an implausible route (distance
        // resolves to 0) has no meaningful ETA either, so hide both cells.
        if (!info || !(info.distance > 0) || info.distance > IMPLAUSIBLE_ROUTE_KM) {
          return <span className="text-[12px] text-gray-300">–</span>;
        }
        const isUrgent = info.eta <= 10;
        const isLong = info.eta > 30;
        // Shared formatter — same "45 min" / "1h 30m" strings as the map
        // status bar, route summary card, and every other ETA readout.
        const etaText = formatRouteDuration(Math.abs(info.eta));
        const sign = info.eta < 0 ? '-' : '';
        return (
          <span className={`text-[12px] font-semibold tabular-nums ${isUrgent ? 'text-amber-600' : isLong ? 'text-gray-500' : 'text-[#2548AB]'}`}>
            {sign}{etaText}
          </span>
        );
      },
      comparator: (a: number, b: number) => a - b,
    },
    { field: 'source', headerName: 'Source', flex: 1, minWidth: 100, hide: true, cellRenderer: (p: any) => p.value ? <SourceBadge source={p.value} /> : null },
    {
      field: 'slaBreached', headerName: 'SLA', flex: 1, minWidth: 100, hide: true,
      cellRenderer: (p: any) => {
        const order = p.data as DummyOrder;
        if (!order || order.status === 'delivered' || order.status === 'cancelled') return <span className="text-[12px] text-gray-300">-</span>;
        return order.slaBreached
          ? <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold bg-red-50 text-red-600 rounded-full border border-red-200"><span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />Breached</span>
          : <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-600 rounded-full border border-emerald-200"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />On track</span>;
      },
    },
    { field: 'paymentMethod', headerName: 'Payment', flex: 1, minWidth: 100, hide: true, valueFormatter: (p: any) => p.value ? (p.value as string).charAt(0).toUpperCase() + (p.value as string).slice(1) : '', cellClass: 'text-[13px] text-gray-600' },
    // Priority column was duplicated — the badge already renders inside
    // the Orders cell next to the order number. Keeping a second hidden
    // column on the same field was a stale leftover; dropped so the
    // column toggles list doesn't offer the merchant a redundant entry.
    { field: 'tags', headerName: 'Tags', flex: 1.3, minWidth: 130, hide: true, sortable: false, cellRenderer: (p: any) => <TagChips tags={p.value || []} />, filter: false },
    {
      // Pinned action column — opens the focused Track modal with the
      // shared DeliveryMap. Disabled for cancelled orders (no route to
      // show). Hover/focus reveals a tooltip with driver/distance/ETA/
      // status sourced from the same row data the table already loaded.
      field: 'id', headerName: 'Track', flex: 0.6, minWidth: 70, sortable: false, filter: false, hide: !onTrack,
      cellRenderer: (p: any) => {
        const order = p.data as DummyOrder | undefined;
        if (!order) return null;
        if (order.status === 'cancelled') {
          return <span className="text-[12px] text-gray-300">-</span>;
        }
        const driver = order.driver
          ? (dummyDrivers.find((d) => d.id === order.driver!.id) ?? null)
          : null;
        const eta = orderDistanceEta[order.id];
        return (
          <TrackButton
            order={order}
            driver={driver}
            distanceKm={eta?.distance ?? null}
            distanceApproximate={eta?.approximate}
            etaMin={eta?.eta ?? null}
            onTrack={(o) => onTrack?.(o)}
          />
        );
      },
    },
  ];
}

export function getBatchColumns(batchStatusStyles: Record<string, { text: string; dot: string; label: string }>): ColDef<BatchImport>[] {
  return [
    { field: 'id', headerName: 'Batch ID', flex: 1.2, minWidth: 120, cellRenderer: ({ value }: any) => <span className="text-[12px] font-medium text-gray-900">{String(value).toUpperCase()}</span> },
    { field: 'fileName', headerName: 'File name', flex: 1, minWidth: 150 },
    { field: 'orderCount', headerName: 'Orders', flex: 0.7, minWidth: 80 },
    { field: 'status', headerName: 'Status', flex: 1, minWidth: 110, cellRenderer: ({ value }: any) => { const s = batchStatusStyles[value] || batchStatusStyles.processing; return <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${s.text}`}><span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />{s.label}</span>; } },
    { field: 'uploadedAt', headerName: 'Uploaded', flex: 1.2, minWidth: 130, cellRenderer: ({ value }: any) => <span className="text-[12px] text-gray-500">{value instanceof Date ? formatMerchantDate(value) : String(value)}</span> },
  ];
}
