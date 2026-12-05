import { useMemo } from 'react';
import type { Delivery } from '../../../../data/mockDashboardData';
import type { DeliveryMapProps, DeliveryMapStatus } from '../../../../components/common/DeliveryMap';
import type { MerchantBrand } from '../../../../services/merchantBrand';
import type { DeliveryCustomerKey, Warehouse } from './types';
import { resolveDeliveryOrderId } from './helpers';

type LiveDriverPos = {
  lat: number;
  lng: number;
  heading: number | null;
  vehicleType: import('../../../../services/drivers').DriverVehicleType | null;
  status: string | null;
  isLive: boolean;
};

interface UseDeliveryMapDataArgs {
  selectedDelivery: Delivery | null;
  liveDriverPosFor: (d: Delivery) => LiveDriverPos | null;
  resolvePickup: (d: Delivery) => { lat: number; lng: number } | null;
  resolveDropoff: (d: Delivery) => { lat: number; lng: number } | null;
  resolveWarehouse: (d: Delivery) => Warehouse | null;
  dropoffAvatarFor: (d: Delivery) => string | undefined;
  deliveryCustomers: Record<string, DeliveryCustomerKey>;
  merchantBrand: MerchantBrand;
  onReassign: (d: Delivery) => void;
}

/**
 * Resolve the props for the shared `DeliveryMap` component when a delivery is
 * selected. DeliveryMap is a self-contained presenter — given the resolved
 * driver / warehouse / customer locations + status it draws its own markers,
 * road-snapped route legs, status bar, and ended-state overlays — so this hook
 * only needs to centralise the coord resolution (tenant warehouses, driver
 * position fallbacks, merchantBrand defaults) and hand DeliveryMap one prop
 * bag. Returns null when nothing is selected (the page shows an empty-state
 * prompt instead of a map).
 */
export function useDeliveryMapData(args: UseDeliveryMapDataArgs) {
  const {
    selectedDelivery,
    liveDriverPosFor,
    resolvePickup,
    resolveDropoff,
    resolveWarehouse,
    dropoffAvatarFor,
    deliveryCustomers,
    merchantBrand,
    onReassign,
  } = args;

  const selectedLive = useMemo(() => selectedDelivery ? liveDriverPosFor(selectedDelivery) : null, [selectedDelivery, liveDriverPosFor]);
  const selectedWarehouse = useMemo(() => selectedDelivery ? resolveWarehouse(selectedDelivery) : null, [selectedDelivery, resolveWarehouse]);
  // Middle anchor for the route legs. Prefer the resolved warehouse when one
  // exists, otherwise fall back to the order's own pickup coords so legacy
  // orders (with no warehouse_id and no tenant warehouses configured) still
  // resolve a pickup pin instead of an empty map.
  const selectedMidpoint = useMemo<{ lat: number; lng: number } | null>(() => {
    if (!selectedDelivery) return null;
    if (selectedWarehouse) return { lat: selectedWarehouse.lat, lng: selectedWarehouse.lng };
    return resolvePickup(selectedDelivery);
  }, [selectedDelivery, selectedWarehouse, resolvePickup]);

  // Resolved props for the shared DeliveryMap component. Only built when a
  // delivery is selected. Centralising the coord-resolution here lets
  // DeliveryMap stay a pure presenter (it doesn't know about tenant
  // warehouses, driver-position fallbacks, or merchantBrand defaults).
  const selectedDeliveryProps = useMemo<DeliveryMapProps | null>(() => {
    if (!selectedDelivery) return null;
    const status = selectedDelivery.status as DeliveryMapStatus;
    const warehouse = selectedWarehouse;
    const dropoff = resolveDropoff(selectedDelivery);
    const customer = deliveryCustomers[selectedDelivery.id];
    const live = selectedLive;
    const orderId = resolveDeliveryOrderId(selectedDelivery);
    const isMultiStop = !!selectedDelivery.stops && selectedDelivery.stops.length > 1;
    return {
      // Order-scoped routing cache — stops the 3 s driver poll from
      // re-fetching the OSRM polyline on every GPS tick. Only for
      // single-stop orders: the order-scoped path routes pickup → FINAL
      // stop only, so a multi-stop order must use the waypoint-keyed path
      // (omit orderId) that routes through every numbered pin.
      orderId: orderId != null && !isMultiStop ? String(orderId) : undefined,
      orderStatus: status,
      warehouseLocation: warehouse
        ? {
            lat: warehouse.lat,
            lng: warehouse.lng,
            name: warehouse.name || merchantBrand.name || 'Warehouse',
            avatar: merchantBrand.logoUrl ?? null,
          }
        : selectedMidpoint
          ? {
              lat: selectedMidpoint.lat,
              lng: selectedMidpoint.lng,
              name: 'Pickup',
              address: selectedDelivery.pickup?.address,
              avatar: null,
            }
          : null,
      customerLocation: dropoff
        ? {
            lat: dropoff.lat,
            lng: dropoff.lng,
            name: customer?.name || selectedDelivery.dropoff?.address?.split(',')[0],
            address: selectedDelivery.dropoff?.address,
            avatar: dropoffAvatarFor(selectedDelivery) ?? null,
          }
        : null,
      // Multi-stop orders render one numbered pin per stop — the first
      // stop carries the paying customer's photo, matching every other
      // order-map surface. Single-stop orders fall back to
      // customerLocation above.
      stops: selectedDelivery.stops && selectedDelivery.stops.length > 1
        ? selectedDelivery.stops.map((s, idx) => ({
            lat: s.lat,
            lng: s.lng,
            name: s.name ?? (idx === 0 ? customer?.name : undefined),
            address: s.address,
            avatar: idx === 0 ? (dropoffAvatarFor(selectedDelivery) ?? null) : null,
          }))
        : undefined,
      driverLocation: live && selectedDelivery.driver
        ? {
            lat: live.lat,
            lng: live.lng,
            name: selectedDelivery.driver.name,
            heading: live.heading,
            vehicleType: live.vehicleType,
            driverStatus: live.status ?? null,
            avatar: selectedDelivery.driver.avatar ?? null,
            isLive: live.isLive,
          }
        : null,
      // Same useOrderRouteEta numbers the cards/panel/CSV show — passed in
      // so the map's status bar can never disagree with the board next to
      // it. 0 = not yet resolved; omit so DeliveryMap falls back to its
      // own OSRM sums instead of painting a fake zero.
      distanceKm: selectedDelivery.distance > 0 ? selectedDelivery.distance : undefined,
      etaMinutes: selectedDelivery.duration > 0 ? Math.round(selectedDelivery.duration) : undefined,
      title: 'Live tracking',
      showTraffic: true,
      onReassignDriver: () => onReassign(selectedDelivery),
    };
  }, [selectedDelivery, selectedWarehouse, selectedMidpoint, selectedLive, resolveDropoff, deliveryCustomers, dropoffAvatarFor, merchantBrand.name, merchantBrand.logoUrl, onReassign]);

  return { selectedDeliveryProps };
}
