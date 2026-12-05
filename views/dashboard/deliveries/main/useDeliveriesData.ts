import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Delivery } from '../../../../data/mockDashboardData';
import { fetchOrders } from '../../../../services/orders';
import { fetchDriverPositions, type DriverPosition } from '../../../../services/dispatch';
import { fetchDrivers, type ApiDriver } from '../../../../services/drivers';
import { fetchCustomers, resolveAvatarUrl } from '../../../../services/customers';
import { fetchMerchantSettings, type ApiTenantLocation } from '../../../../services/settings';
import { apiOrderToDelivery, apiOrderToRouteEtaOrder } from './helpers';
import type { RouteEtaOrder } from '../../../../utils/useOrderRouteEta';
import { useWindowFocusRefresh } from '../../../../utils/useWindowFocusRefresh';
import type { DeliveryCustomerKey, Warehouse } from './types';
import { isUsableCoordinate } from '../../../../utils/coordinates';

/** Order statuses that represent a live, still-in-motion delivery. The board
 *  scopes itself to these — terminal states (delivered/cancelled/failed) and
 *  drafts are dropped at fetch time so they never load onto the page. */
const ACTIVE_DELIVERY_STATUSES = new Set<string>(['pending', 'assigned', 'picked_up', 'in_transit']);

/**
 * Pull real orders from the API and project them into the Delivery shape
 * this view renders. Runs on mount + every 20s so auto-assignments and
 * status changes made elsewhere (merchant, driver app, customer) surface
 * here without a manual refresh.
 */
export function useDeliveries(locationId?: number | null): {
  deliveries: Delivery[];
  setDeliveries: React.Dispatch<React.SetStateAction<Delivery[]>>;
  deliveriesLoading: boolean;
  deliveriesError: string | null;
  deliveryCustomers: Record<string, DeliveryCustomerKey>;
  deliveryWarehouses: Record<string, Warehouse>;
  routeOrders: RouteEtaOrder[];
} {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [deliveriesLoading, setDeliveriesLoading] = useState(true);
  const [deliveriesError, setDeliveriesError] = useState<string | null>(null);
  // Route-plan projections for the shared useOrderRouteEta hook — kept
  // alongside the Delivery projection because the Delivery shape collapses
  // multi-stop orders to a single dropoff, which would make the board's
  // distance disagree with the Orders table for batched orders.
  const [routeOrders, setRouteOrders] = useState<RouteEtaOrder[]>([]);

  // Sidecar map: Delivery.id → customer contact pulled off the order. Keeps
  // the avatar lookup cheap (no extra API hop per pin) and lets the map
  // marker layer match dropoffs to customer records by phone/email.
  const [deliveryCustomers, setDeliveryCustomers] = useState<Record<string, DeliveryCustomerKey>>({});

  // Sidecar map: Delivery.id → warehouse coords pulled off the order's
  // inline `warehouse` block. The Live Tracking map's two-leg route
  // (Driver → Warehouse → Customer) anchors leg-1 / leg-2 here. Falls
  // through to the tenant's `warehouses` list (below) when an order
  // wasn't tagged with a warehouse_id.
  const [deliveryWarehouses, setDeliveryWarehouses] = useState<Record<string, Warehouse>>({});

  const loadDeliveries = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setDeliveriesLoading(true);
    setDeliveriesError(null);
    try {
      // Branch-scoped like the Orders board: pass the active branch so the
      // deliveries list matches what the merchant sees in Orders (the backend
      // keeps null-warehouse orders visible in every branch view). Omitting it
      // meant Deliveries always showed every branch regardless of the switcher.
      // The dispatch board is for LIVE deliveries only, so the backend does the
      // narrowing — it never queries / serializes / ships the rows this board
      // doesn't render:
      //   • store-pickup orders (exclude_store_pickup) — no delivery leg.
      //   • terminal / draft orders — the `statuses` allow-list keeps just the
      //     active lifecycle (pending/assigned/picked_up/in_transit).
      // This is the real load win — filtering client-side still made the API
      // load every order. The `relevant` filter below is a thin safety net in
      // case an older backend ignores the params.
      const { orders } = await fetchOrders({
        per_page: 100,
        sort_by: 'created_at',
        sort_dir: 'desc',
        location_id: locationId,
        statuses: Array.from(ACTIVE_DELIVERY_STATUSES).join(','),
        exclude_store_pickup: true,
      });
      const relevant = orders.filter(
        (o) => o.fulfillment_type !== 'store_pickup' && ACTIVE_DELIVERY_STATUSES.has(o.status),
      );
      const projected = relevant.map(apiOrderToDelivery);
      setDeliveries(projected);
      setRouteOrders(relevant.map(apiOrderToRouteEtaOrder));
      // Stash customer contact alongside the projection so the map can match
      // a delivery's dropoff back to a customer avatar.
      const contacts: Record<string, DeliveryCustomerKey> = {};
      const warehouseSidecar: Record<string, Warehouse> = {};
      relevant.forEach((o, idx) => {
        const id = projected[idx].id;
        contacts[id] = {
          name: o.customer?.name ?? '',
          phone: o.customer?.phone ?? null,
          email: o.customer?.email ?? null,
        };
        // Capture the order's inline warehouse coords when present so the
        // Live Tracking map can anchor the two-leg route on the right
        // tenant_location (multi-warehouse merchants need this — using the
        // default warehouse for every order would be wrong).
        if (o.warehouse && isUsableCoordinate(o.warehouse.lat, o.warehouse.lng)) {
          warehouseSidecar[id] = {
            lat: o.warehouse.lat,
            lng: o.warehouse.lng,
            name: o.warehouse.name,
            address: o.warehouse.address,
          };
        }
      });
      setDeliveryCustomers(contacts);
      setDeliveryWarehouses(warehouseSidecar);
    } catch (err) {
      if (!opts?.silent) {
        setDeliveriesError(err instanceof Error ? err.message : 'Failed to load deliveries.');
        setDeliveries([]);
        setRouteOrders([]);
      }
    } finally {
      if (!opts?.silent) setDeliveriesLoading(false);
    }
  }, [locationId]);

  useEffect(() => {
    void loadDeliveries();
    const iv = setInterval(() => { void loadDeliveries({ silent: true }); }, 20000);
    return () => clearInterval(iv);
  }, [loadDeliveries]);

  // Background tabs get their intervals throttled by the browser, so orders
  // created elsewhere (customer module, another dashboard tab) would sit
  // invisible until the throttled poll fired. Refresh as soon as the tab is
  // back in the foreground.
  useWindowFocusRefresh(() => { void loadDeliveries({ silent: true }); });

  return { deliveries, setDeliveries, deliveriesLoading, deliveriesError, deliveryCustomers, deliveryWarehouses, routeOrders };
}

// ─── Live driver positions ─────────────────────────────────────────
// Adaptive polling instead of a WebSocket layer. The first request
// pulls everything; subsequent requests use the server-clock `now`
// returned in the previous response as `?since=` so the API only
// sends drivers that have actually moved. The poll cadence flexes
// based on whether anything is currently being delivered:
//   • 3 s when at least one delivery is active (assigned/picked_up/in_transit)
//   • 30 s when the fleet is idle
// Visually indistinguishable from a push channel once combined with
// the per-marker 800 ms tween in the renderer.
export function useDriverPositions(deliveries: Delivery[]): Record<string, DriverPosition> {
  const [driverPositions, setDriverPositions] = useState<Record<string, DriverPosition>>({});
  // Hoisted so the polling effect can read the latest count without
  // re-subscribing on every delivery list change (which would reset
  // the `since` cursor and re-pull the world).
  const hasActiveDeliveriesRef = useRef(false);
  useEffect(() => {
    hasActiveDeliveriesRef.current = deliveries.some((d) =>
      d.status === 'assigned' || d.status === 'picked_up' || d.status === 'in_transit',
    );
  }, [deliveries]);

  useEffect(() => {
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let sinceCursor: string | null = null;
    // Tick counter — every Nth call drops the cursor so a driver who
    // went offline (and stopped pinging) eventually disappears from the
    // merged map. Without this, stale rows would linger indefinitely.
    let ticksSinceFullSync = 0;
    const FULL_SYNC_EVERY = 20;

    const ACTIVE_INTERVAL_MS = 3000;
    const IDLE_INTERVAL_MS = 30000;

    const tick = async () => {
      try {
        const useDelta = sinceCursor !== null && ticksSinceFullSync < FULL_SYNC_EVERY;
        const result = await fetchDriverPositions(useDelta ? { since: sinceCursor } : {});
        if (cancelled) return;
        if (useDelta) {
          // Merge — only the rows that changed are in the response.
          if (result.drivers.length > 0) {
            setDriverPositions((prev) => {
              const next = { ...prev };
              result.drivers.forEach((p) => { next[String(p.id)] = p; });
              return next;
            });
          }
          ticksSinceFullSync += 1;
        } else {
          // Full resync — replace the map outright so drivers that
          // dropped offline are pruned cleanly.
          const map: Record<string, DriverPosition> = {};
          result.drivers.forEach((p) => { map[String(p.id)] = p; });
          setDriverPositions(map);
          ticksSinceFullSync = 0;
        }
        sinceCursor = result.now;
      } catch {
        // Silent — next tick will retry. Don't advance sinceCursor on
        // failure so the next attempt re-pulls the same window.
      } finally {
        if (cancelled) return;
        const delay = hasActiveDeliveriesRef.current ? ACTIVE_INTERVAL_MS : IDLE_INTERVAL_MS;
        timeoutId = setTimeout(tick, delay);
      }
    };
    void tick();
    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  return driverPositions;
}

// ─── Customer avatar lookup ────────────────────────────────────────
// Fetch the merchant's customer roster once and index it by phone + email
// so the map can show each dropoff's customer avatar — same as the New
// order wizard does. Cheap one-shot fetch; refresh would be overkill for
// an avatar lookup table.
export function useCustomerAvatarLookup(): Record<string, string> {
  const [customerAvatarByKey, setCustomerAvatarByKey] = useState<Record<string, string>>({});
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { customers } = await fetchCustomers({ per_page: 200 });
        if (cancelled) return;
        const lookup: Record<string, string> = {};
        customers.forEach((c) => {
          const avatar = resolveAvatarUrl(c.avatar_url);
          if (!avatar) return;
          if (c.phone) lookup[`phone:${c.phone}`] = avatar;
          if (c.email) lookup[`email:${c.email.toLowerCase()}`] = avatar;
        });
        setCustomerAvatarByKey(lookup);
      } catch {
        // Silent — dropoff pin falls back to initials when no avatar.
      }
    })();
    return () => { cancelled = true; };
  }, []);
  return customerAvatarByKey;
}

// ─── Warehouses (fallback) ─────────────────────────────────────────
// Pull the tenant's locations once on mount. Only used as a fallback
// for orders without an inline warehouse block — most orders should
// already carry their own warehouse coords from the API.
export function useTenantWarehouses(): ApiTenantLocation[] {
  const [warehouses, setWarehouses] = useState<ApiTenantLocation[]>([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const settings = await fetchMerchantSettings();
        if (cancelled) return;
        setWarehouses(settings.locations.filter(l => l.location_type === 'warehouse'));
      } catch {
        // Silent — fallback only kicks in for legacy orders, and the
        // inline warehouse block already covers the common path.
      }
    })();
    return () => { cancelled = true; };
  }, []);
  return warehouses;
}

// ─── Driver roster lookup ──────────────────────────────────────────
// The orders endpoint only carries `{ id, name }` for the assigned driver —
// no avatar, vehicle, phone, or home coordinates. Pull the merchant's
// driver roster once and index it by id so the cards can show the driver's
// photo + vehicle + phone (matching the Orders view) and the map can plant
// a driver pin even when no live GPS has been reported yet (we fall back to
// the home coords entered when the driver was added). Same one-shot fetch
// pattern the customer-avatar lookup above uses.
export function useDriverRoster(): Record<string, ApiDriver> {
  const [driverById, setDriverById] = useState<Record<string, ApiDriver>>({});
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { drivers } = await fetchDrivers({ per_page: 200 });
        if (cancelled) return;
        const map: Record<string, ApiDriver> = {};
        drivers.forEach((d) => { map[String(d.id)] = d; });
        setDriverById(map);
      } catch {
        // Silent — cards fall back to initials when no roster is available.
      }
    })();
    return () => { cancelled = true; };
  }, []);
  return driverById;
}
