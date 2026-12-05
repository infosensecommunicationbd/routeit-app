import { useCallback, useMemo } from 'react';
import type { Delivery } from '../../../../data/mockDashboardData';
import type { DriverPosition } from '../../../../services/dispatch';
import { type ApiDriver, resolveDriverAvatarUrl, type DriverVehicleType } from '../../../../services/drivers';
import type { ApiTenantLocation } from '../../../../services/settings';
import type { OrderRouteInfo } from '../../../../utils/useOrderRouteEta';
import type { BoardDelivery, DeliveryCustomerKey, ResolvedCoords, Warehouse } from './types';
import { toUsablePoint } from '../../../../utils/coordinates';
import { hasLiveEta } from './helpers';

interface UseDeliveryResolversArgs {
  deliveries: Delivery[];
  driverById: Record<string, ApiDriver>;
  driverPositions: Record<string, DriverPosition>;
  resolvedCoords: ResolvedCoords;
  deliveryWarehouses: Record<string, Warehouse>;
  warehouses: ApiTenantLocation[];
  deliveryCustomers: Record<string, DeliveryCustomerKey>;
  customerAvatarByKey: Record<string, string>;
  /** Per-order distance/ETA from the shared useOrderRouteEta hook (keyed by
   *  `Delivery.id`). Null entries = ended orders with no live route. */
  routeInfoById: Record<string, OrderRouteInfo | null>;
}

export function useDeliveryResolvers({
  deliveries,
  driverById,
  driverPositions,
  resolvedCoords,
  deliveryWarehouses,
  warehouses,
  deliveryCustomers,
  customerAvatarByKey,
  routeInfoById,
}: UseDeliveryResolversArgs) {
  const dropoffAvatarFor = useCallback((delivery: Delivery): string | undefined => {
    const contact = deliveryCustomers[delivery.id];
    if (!contact) return undefined;
    if (contact.phone) {
      const v = customerAvatarByKey[`phone:${contact.phone}`];
      if (v) return v;
    }
    if (contact.email) {
      const v = customerAvatarByKey[`email:${contact.email.toLowerCase()}`];
      if (v) return v;
    }
    return undefined;
  }, [deliveryCustomers, customerAvatarByKey]);

  // Enrich each delivery with (a) real distance/ETA from the shared
  // useOrderRouteEta hook — the same source the Orders table reads, so the
  // two surfaces always agree — and (b) the roster's avatar / vehicle /
  // phone for the driver block (the orders endpoint only returns
  // `{ id, name }`).
  const enrichedDeliveries = useMemo<BoardDelivery[]>(() => deliveries.map((d) => {
    let next: BoardDelivery = d;
    const info = routeInfoById[d.id];
    if (info && info.distance > 0) {
      // Active on-demand orders surface a live arrival instant derived from
      // the route ETA; delivered/failed/scheduled rows keep the real
      // timestamp the projection already set.
      const isEnded = d.status === 'delivered' || d.status === 'failed';
      const liveEta = hasLiveEta(d);
      next = {
        ...next,
        distance: info.distance,
        distanceApproximate: info.approximate,
        // No countdown for an order that is not in progress today.
        duration: liveEta ? Math.round(info.eta) : 0,
        dropoff: isEnded || d.scheduledAt || !liveEta
          ? next.dropoff
          : { ...next.dropoff, estimatedTime: new Date(Date.now() + info.eta * 60_000) },
      };
    }
    if (!next.driver) return next;
    const roster = driverById[next.driver.id];
    if (!roster) return next;
    const vehicleLabel = roster.vehicle?.model
      ? `${roster.vehicle.model}${roster.vehicle.type ? ` (${roster.vehicle.type})` : ''}`
      : (roster.vehicle?.type ?? '');
    return {
      ...next,
      driver: {
        ...next.driver,
        phone: next.driver.phone || (roster.phone ?? ''),
        email: next.driver.email ?? roster.email ?? undefined,
        vehicle: next.driver.vehicle || vehicleLabel,
        avatar: next.driver.avatar ?? resolveDriverAvatarUrl(roster.avatar_url) ?? undefined,
        rating: next.driver.rating ?? (roster.rating != null ? Number(roster.rating) : undefined),
      },
    };
  }), [deliveries, driverById, routeInfoById]);

  // Compose pickup/dropoff coords from the delivery itself, with the
  // geocoded fallback layered on top for orders that arrived without coords.
  const resolvePickup = useCallback((d: Delivery): { lat: number; lng: number } | null => {
    return toUsablePoint(d.pickup.lat, d.pickup.lng) ?? resolvedCoords[d.id]?.pickup ?? null;
  }, [resolvedCoords]);
  const resolveDropoff = useCallback((d: Delivery): { lat: number; lng: number } | null => {
    return toUsablePoint(d.dropoff.lat, d.dropoff.lng) ?? resolvedCoords[d.id]?.dropoff ?? null;
  }, [resolvedCoords]);

  // Resolve the warehouse anchor for a delivery (the middle pin / leg-1
  // endpoint / leg-2 start). Resolution order:
  //   1. Order's inline warehouse coords (deliveryWarehouses sidecar)
  //   2. Tenant's default warehouse (is_default = true)
  //   3. First warehouse with location_type='warehouse'
  //   4. null — caller should fall back to resolvePickup() so legacy orders
  //      still render *some* middle anchor on the map.
  const resolveWarehouse = useCallback((d: Delivery): Warehouse | null => {
    const inline = deliveryWarehouses[d.id];
    if (inline) return inline;
    // The API nulls the order's warehouse when it is collected somewhere other
    // than a branch. Such an order carries its own pickup coordinates: anchor
    // on THEM (return null so callers use resolvePickup) instead of guessing a
    // tenant branch, otherwise the map routes through a store the parcel never
    // visited and its distance/ETA disagree with the list figure.
    if (toUsablePoint(d.pickup.lat, d.pickup.lng) ?? resolvedCoords[d.id]?.pickup) return null;
    // A branch pinned at 0,0 was never geocoded — skip it and keep looking, so
    // the search falls through to a warehouse that has a real position.
    const fromTenant = (loc: ApiTenantLocation): Warehouse | null => {
      const point = toUsablePoint(loc.latitude, loc.longitude);
      return point ? { ...point, name: loc.name, address: loc.address } : null;
    };
    const defaultWh = warehouses.find(l => l.is_default);
    if (defaultWh) {
      const w = fromTenant(defaultWh);
      if (w) return w;
    }
    for (const loc of warehouses) {
      const w = fromTenant(loc);
      if (w) return w;
    }
    return null;
  }, [deliveryWarehouses, warehouses, resolvedCoords]);

  // Pull the live position for a delivery's driver out of the polled map.
  // Resolution order: live GPS → stale currentLocation → roster's current
  // coords → roster's home coords. The last two layers were added so the
  // merchant always sees *some* driver pin on the map (matching the order
  // detail view), instead of a blank map whenever the driver app hasn't
  // reported a position yet — which is the common case for offline drivers.
  const liveDriverPosFor = useCallback((d: Delivery) => {
    const pos = d.driver?.id ? driverPositions[String(d.driver.id)] : undefined;
    if (pos) {
      // The dispatch poller now sets is_live=false when the backend itself
      // fell back to home_latitude/home_longitude (driver hasn't pinged
      // yet). Pre-update servers don't send the flag, in which case the
      // current_latitude having been non-null was its own implicit "live"
      // signal — default to true so older payloads keep working.
      const isLive = pos.is_live !== false;
      return { lat: pos.latitude, lng: pos.longitude, heading: pos.heading, vehicleType: pos.vehicle_type as DriverVehicleType | null, status: pos.status, isLive };
    }
    if (d.currentLocation) return { lat: d.currentLocation.lat, lng: d.currentLocation.lng, heading: null, vehicleType: null, status: null, isLive: true };
    const roster = d.driver?.id ? driverById[d.driver.id] : undefined;
    if (roster) {
      // Roster fallback: prefer current GPS, then home. The flag tracks
      // which one we used so the map can surface "showing home location"
      // copy when the roster row only had home coords.
      // A 0,0 pair on either layer is a failed fix, not a position: it must not
      // count as live, and must not be pinned as a home fallback either.
      const live = toUsablePoint(roster.current_latitude, roster.current_longitude);
      const home = toUsablePoint(roster.home_latitude, roster.home_longitude)
        ?? toUsablePoint(roster.default_latitude, roster.default_longitude);
      const usingLive = live !== null;
      const lat = live?.lat ?? home?.lat ?? null;
      const lng = live?.lng ?? home?.lng ?? null;
      if (lat != null && lng != null) {
        const vt = roster.vehicle?.type ?? null;
        return { lat, lng, heading: null as number | null, vehicleType: vt as DriverVehicleType | null, status: roster.status, isLive: usingLive };
      }
    }
    return null;
  }, [driverPositions, driverById]);

  return {
    enrichedDeliveries,
    dropoffAvatarFor,
    resolvePickup,
    resolveDropoff,
    resolveWarehouse,
    liveDriverPosFor,
  };
}
