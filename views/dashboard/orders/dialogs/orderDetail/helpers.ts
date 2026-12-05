import type { DummyOrder, AvailableDriver } from '../../types';
import { type MapPolygon } from '../../../../../components/common/MapShell';
import { type DeliveryMapProps, type DeliveryMapStatus } from '../../../../../components/common/DeliveryMap';
import { resolvePodPhotoUrl } from '../../../../../services/orders';
import { formatInMerchantTz } from '../../../../../utils/date';

export interface StopCoord {
  lat: number;
  lng: number;
  label: string;
  address?: string;
}

export interface DriverCoord {
  lat: number;
  lng: number;
  isLive: boolean;
}

// Geographic data captured by the wizard. The detail map mirrors what the
// merchant saw on the Add-order Review step: pickup pin, every dropoff,
// and the active driver — with the same pickup→dropoff route line.
export function getPickupCoords(order: DummyOrder): { lat: number; lng: number } | null {
  return order.pickup && order.pickup.lat != null && order.pickup.lng != null
    ? { lat: order.pickup.lat, lng: order.pickup.lng }
    : null;
}

export function getStopCoords(order: DummyOrder): StopCoord[] {
  const fromStops = order.stops
    .filter((s) => s.lat != null && s.lng != null)
    .map((s, i) => ({ lat: s.lat as number, lng: s.lng as number, label: s.fullName || `${i + 1}`, address: s.address }));
  if (fromStops.length > 0) return fromStops;
  if (order.dropoff && order.dropoff.lat != null && order.dropoff.lng != null) {
    return [{
      lat: order.dropoff.lat,
      lng: order.dropoff.lng,
      label: order.customer.name,
      address: order.dropoff.address ?? order.customer.address,
    }];
  }
  return [];
}

export function getDriverCoords(fullDriver: AvailableDriver | null): DriverCoord | null {
  if (fullDriver?.currentLat != null && fullDriver?.currentLng != null) {
    return { lat: fullDriver.currentLat, lng: fullDriver.currentLng, isLive: true };
  }
  if (fullDriver?.defaultLat != null && fullDriver?.defaultLng != null) {
    return { lat: fullDriver.defaultLat, lng: fullDriver.defaultLng, isLive: false };
  }
  return null;
}

interface BuildDeliveryMapPropsInput {
  hasMapData: boolean;
  order: DummyOrder;
  pickupCoords: { lat: number; lng: number } | null;
  stopCoords: StopCoord[];
  driverCoords: DriverCoord | null;
  fullDriver: AvailableDriver | null;
  merchantName: string;
  merchantLogoUrl: string | null | undefined;
  mapPolygons: MapPolygon[];
  onAssignDriver: (order: DummyOrder) => void;
  /** Combined route distance (km) / ETA (min) from the shared
   *  `useOrderRouteEta` hook — the SAME source the Orders list cell reads.
   *  Threaded through so the detail map's status bar shows a figure identical
   *  to the list, instead of `DeliveryMap` summing its own independent OSRM
   *  legs (which used a different cap + last-stop-only route and drifted from
   *  the list). Omitted / null for terminal orders → the map renders no route
   *  figure, matching the list. */
  distanceKm?: number | null;
  etaMinutes?: number | null;
}

// Resolved props for the shared DeliveryMap. Same component the
// Deliveries page and the Orders Track modal use, so the inline
// preview here renders pixel-identically.
export function buildDeliveryMapProps({
  hasMapData,
  order,
  pickupCoords,
  stopCoords,
  driverCoords,
  fullDriver,
  merchantName,
  merchantLogoUrl,
  mapPolygons,
  onAssignDriver,
  distanceKm,
  etaMinutes,
}: BuildDeliveryMapPropsInput): DeliveryMapProps | null {
  if (!hasMapData) return null;
  return {
    // Order-scoped routing cache — same key the Track modal and dispatch
    // surfaces use, so OSRM geometry fetched for this order is shared and
    // never re-fetched on driver-position updates.
    orderId: order.id,
    orderStatus: order.status as DeliveryMapStatus,
    // Prefer the shared-hook figure so the detail map's distance/ETA matches
    // the Orders list cell verbatim. DeliveryMap only uses these when the
    // distance is a positive number, else it falls back to its own leg sum.
    distanceKm: distanceKm ?? null,
    etaMinutes: etaMinutes ?? null,
    warehouseLocation: pickupCoords
      ? {
          lat: pickupCoords.lat,
          lng: pickupCoords.lng,
          name: merchantName || 'Pickup',
          address: order.pickup?.address ?? null,
          avatar: merchantLogoUrl ?? null,
        }
      : null,
    customerLocation: stopCoords[0]
      ? {
          lat: stopCoords[0].lat,
          lng: stopCoords[0].lng,
          name: order.customer.name,
          address: stopCoords[0].address,
          avatar: order.customer.avatar ?? null,
        }
      : null,
    stops: stopCoords.length > 0
      ? stopCoords.map((s, idx) => ({
          lat: s.lat,
          lng: s.lng,
          name: s.label,
          address: s.address,
          avatar: idx === 0 ? (order.customer.avatar ?? null) : null,
        }))
      : undefined,
    driverLocation: driverCoords && fullDriver
      ? {
          lat: driverCoords.lat,
          lng: driverCoords.lng,
          name: fullDriver.name,
          avatar: fullDriver.avatar ?? null,
          driverStatus: fullDriver.status,
          vehicleType: (fullDriver as { vehicleType?: import('../../../../../services/drivers').DriverVehicleType | null }).vehicleType ?? null,
          isLive: driverCoords.isLive,
        }
      : null,
    title: 'Live tracking',
    showTraffic: true,
    // GPS "use my location" recenter button — same control the dispatch
    // board, driver pane, and Track modal render. Drops the you-are-here
    // dot so the merchant can orient the route against where they are.
    myLocation: true,
    onReassignDriver: order.status === 'failed' ? () => onAssignDriver(order) : undefined,
    customerName: order.customer.name,
    // Once the driver finishes the run, the merchant should see the
    // proof photo right inside the live-tracking success overlay.
    // Resolved to an absolute URL so the API host doesn't have to be
    // the same origin as the dashboard.
    proofOfDeliveryUrl: resolvePodPhotoUrl(order.podPhotoUrl ?? null),
    onViewPod: order.podPhotoUrl
      ? () => window.open(resolvePodPhotoUrl(order.podPhotoUrl ?? '') ?? '', '_blank', 'noopener')
      : undefined,
    deliveredAt: order.deliveredAtIso
      ? formatInMerchantTz(order.deliveredAtIso, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' })
      : undefined,
    polygons: mapPolygons,
  };
}
