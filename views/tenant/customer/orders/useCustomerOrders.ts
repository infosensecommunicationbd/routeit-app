import { useEffect, useMemo, useRef, useState } from 'react';
import { mockCustomerOrders, type CustomerOrder } from '../orderData';
import {
  fetchMyCustomerOrders,
  resolvePodPhotoUrl,
} from '../../../../services/orders';
import { useOrderRouteEta, type RouteEtaDriver, type RouteEtaOrder } from '../../../../utils/useOrderRouteEta';
import { formatRouteDuration } from '../../../../utils/formatRouteSummary';
import { useWindowFocusRefresh } from '../../../../utils/useWindowFocusRefresh';
import type { DriverExtras, OrderExtras } from './types';
import {
  apiCustomerOrderToRouteEtaOrder,
  apiCustomerOrdersToRouteEtaDrivers,
  apiOrderToLocal,
} from './helpers';

/** Newest-first ordering for the customer's order list. The backend
 *  already returns rows `orderByDesc('created_at')`, but the shared
 *  DataTable paginates before it sorts (so its column sort only reorders
 *  the current page), the cards view doesn't sort at all, and the mock
 *  fallback isn't ordered. Sorting here — the single source feeding the
 *  table, cards, and filters — guarantees the customer always sees their
 *  latest orders first regardless of those paths. `date` is the trimmed
 *  ISO `"YYYY-MM-DD HH:mm"` string, so a plain string compare is
 *  chronological; `id` (sequential) breaks same-minute ties. */
const byNewestFirst = (a: CustomerOrder, b: CustomerOrder): number => {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return b.id - a.id;
};

interface UseCustomerOrdersResult {
  orders: CustomerOrder[];
  driverExtrasByOrderId: Record<number, DriverExtras>;
  orderExtrasByOrderId: Record<number, OrderExtras>;
  ordersLoading: boolean;
  ordersError: string | null;
  /** Count of trashed (customer-archived) orders — drives the badge
   *  on the kebab menu's "Trash" item. Always reflects the server's
   *  latest count regardless of which view is open. */
  trashedCount: number;
  refresh: () => void;
}

interface UseCustomerOrdersArgs {
  /** 'only' → load the trash view; default 'active' → active list. */
  archived?: 'active' | 'only';
}

/** Load the customer's orders from the real `/customer/orders` endpoint.
 *  In development only, falls back to the mock seed when the backend is
 *  unreachable so the UI never renders blank. In production a failed load
 *  surfaces via `ordersError` and the view renders an error/retry state.
 *
 *  Polls every 20 s in the background so an order the merchant places
 *  for this customer (or status changes pushed by the driver app) shows
 *  up without a manual refresh — same cadence the merchant Deliveries
 *  page and the driver app already use. */
export function useCustomerOrders(args?: UseCustomerOrdersArgs): UseCustomerOrdersResult {
  const archived = args?.archived ?? 'active';
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [routeEtaOrders, setRouteEtaOrders] = useState<RouteEtaOrder[]>([]);
  const [routeEtaDrivers, setRouteEtaDrivers] = useState<RouteEtaDriver[]>([]);
  const [driverExtrasByOrderId, setDriverExtrasByOrderId] = useState<Record<number, DriverExtras>>({});
  const [orderExtrasByOrderId, setOrderExtrasByOrderId] = useState<Record<number, OrderExtras>>({});
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [trashedCount, setTrashedCount] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  // The current silent reload, published by the effect below (the loader
  // closes over that run's `cancelled` flag) for the focus refresh to call.
  const silentReloadRef = useRef<() => void>(() => {});

  useEffect(() => {
    let cancelled = false;

    const load = async (silent: boolean) => {
      if (!silent) {
        setOrdersLoading(true);
        setOrdersError(null);
      }
      try {
        const { orders: rows, trashed_count } = await fetchMyCustomerOrders({ per_page: 100, archived });
        if (cancelled) return;
        setOrders(rows.map(apiOrderToLocal).sort(byNewestFirst));
        // Coordinate projections for the shared route/ETA hook — kept
        // separately so the local CustomerOrder shape stays lean.
        setRouteEtaOrders(rows.map(apiCustomerOrderToRouteEtaOrder));
        // Assigned drivers' live coords (in-flight orders only) so the list
        // ETA runs the combined driver→pickup→dropoff route the merchant
        // sees — not just the delivery leg.
        setRouteEtaDrivers(apiCustomerOrdersToRouteEtaDrivers(rows));
        // Populate driverExtras side-channel from the list payload so the
        // detail modal can render the driver's avatar + vehicle/plate
        // and (while the order is in flight) the call-the-driver link.
        const extras: Record<number, DriverExtras> = {};
        const orderExtras: Record<number, OrderExtras> = {};
        rows.forEach((r) => {
          if (r.driver?.name) {
            const d = r.driver;
            extras[r.id] = {
              avatarUrl: d.avatar_url ?? null,
              phone: d.phone ?? null,
              vehicle: d.vehicle_type ?? null,
              plate: d.vehicle_plate ?? null,
              rating: typeof d.rating === 'number' ? d.rating : null,
            };
          }
          orderExtras[r.id] = {
            tipCents: typeof r.tip_cents === 'number' ? r.tip_cents : null,
            feeComponents: r.fee_components ?? null,
            deliveredAt: r.delivered_at ?? null,
            refund: r.refund ?? null,
            podPhotoUrl: resolvePodPhotoUrl(r.pod_photo_url),
          };
        });
        setDriverExtrasByOrderId(extras);
        setOrderExtrasByOrderId(orderExtras);
        setTrashedCount(typeof trashed_count === 'number' ? trashed_count : 0);
        if (silent) setOrdersError(null);
      } catch (err) {
        if (cancelled) return;
        if (!silent) {
          setOrdersError(err instanceof Error ? err.message : 'Failed to load orders.');
          // Dev-only safety net: keep mock rows visible when the API is
          // offline so the storefront isn't blank while developing. In
          // production we must NEVER render fabricated orders as if they
          // were the customer's real data — the consumer reads `ordersError`
          // and shows an error/retry state instead. Only seed the active
          // view; trash starts empty.
          if (import.meta.env.DEV && orders.length === 0 && archived !== 'only') {
            setOrders([...mockCustomerOrders].sort(byNewestFirst));
          }
        }
      } finally {
        if (!cancelled && !silent) setOrdersLoading(false);
      }
    };

    silentReloadRef.current = () => { void load(true); };
    void load(false);
    const iv = setInterval(() => { void load(true); }, 20000);
    return () => { cancelled = true; clearInterval(iv); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey, archived]);

  // Browsers slow a background tab's timers to a crawl, so the 20s poll alone
  // leaves the list on old statuses when the customer returns from another
  // tab or app. Re-read as soon as the tab is looked at again.
  useWindowFocusRefresh(() => silentReloadRef.current());

  // Live distance/ETA from the SAME shared hook the merchant Orders table,
  // dispatcher board, and driver app use. Enriches the local rows with a
  // formatted `eta` string + numeric `etaMinutes` + the road `distanceKm`, so
  // the customer list shows the SAME numbers the merchant table does; ended
  // orders and rows with no geocoded coords keep eta/distance null so the list
  // renders '-' rather than a fabricated value.
  const routeInfoById = useOrderRouteEta(routeEtaOrders, routeEtaDrivers);
  const ordersWithEta = useMemo<CustomerOrder[]>(
    () => orders.map((o) => {
      const info = routeInfoById[String(o.id)];
      if (!info) return o;
      const next: CustomerOrder = { ...o };
      if (info.eta > 0) {
        next.eta = formatRouteDuration(info.eta);
        next.etaMinutes = Math.round(info.eta);
      }
      if (info.distance > 0) {
        next.distanceKm = info.distance;
        next.distanceApproximate = info.approximate;
      }
      return next;
    }),
    [orders, routeInfoById],
  );

  return {
    orders: ordersWithEta,
    driverExtrasByOrderId,
    orderExtrasByOrderId,
    ordersLoading,
    ordersError,
    trashedCount,
    refresh: () => setRefreshKey((k) => k + 1),
  };
}
