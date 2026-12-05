/**
 * TrackOrderModal — focused map view for a single order, opened from the
 * Orders table's Track action button. Renders the shared `DeliveryMap`
 * so the experience here matches the Deliveries page and the OrderDetail
 * modal pixel-for-pixel.
 *
 * Why focused: the full OrderDetailModal carries edit forms, payments,
 * timeline, items, etc. — overkill when the operator just wants to "see
 * where this order is right now." This modal is just the header strip,
 * the map, and a Close button.
 */

import React, { useEffect, useMemo, useState } from 'react';
import DeliveryMap, { type DeliveryMapProps, type DeliveryMapStatus, type DeliveryMapPoint } from '../../../../components/common/DeliveryMap';
import TrackingHeader from '../../../../components/common/TrackingHeader';
import { type MapPolygon } from '../../../../components/common/MapShell';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import type { DummyOrder, AvailableDriver } from '../types';
import type { DriverVehicleType } from '../../../../services/drivers';
import { fetchOrderMapData, resolvePodPhotoUrl, type OrderMapData } from '../../../../services/orders';
import { useServiceAreaPolygons } from '../../../../services/serviceArea';

/** Poll cadence while the modal is open. 3 s matches the Deliveries page's
 *  active-fleet cadence; the backend map-data endpoint is a single Order
 *  + Driver lookup so it's cheap. Once the order ends (delivered/failed/
 *  cancelled) the poll loop stops on its own — no point hitting the API
 *  for terminal state. */
const POLL_MS = 3000;
const TERMINAL_STATUSES = new Set<string>(['delivered', 'failed', 'cancelled']);

interface TrackOrderModalProps {
  order: DummyOrder;
  drivers: AvailableDriver[];
  onClose: () => void;
  /** Called when the user clicks "Reassign driver" on the failed overlay. */
  onReassign?: (order: DummyOrder) => void;
}

const TrackOrderModal: React.FC<TrackOrderModalProps> = ({ order, drivers, onClose, onReassign }) => {
  const merchantBrand = useMerchantBrand();
  // Same coverage polygons the Add-Order map uses — overlaid here so the
  // dispatcher can see at a glance whether a stop sits inside the merchant's
  // delivery zone while monitoring the run.
  const serviceAreaPolygons = useServiceAreaPolygons();
  const mapPolygons = useMemo<MapPolygon[]>(
    () =>
      serviceAreaPolygons.map((p, idx) => ({
        id: `service-area-${idx}`,
        rings: p.rings,
        color: '#0EA5E9',
        fillOpacity: 0.1,
        weight: 2,
      })),
    [serviceAreaPolygons],
  );

  // ESC closes — same UX as the other order modals.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const fullDriver = order.driver ? drivers.find((d) => d.id === order.driver!.id) ?? null : null;

  // Live map data — polled from the shared `/orders/{id}/map-data` endpoint
  // so the Track modal reflects driver movement / status changes without
  // a refresh. Falls back to the `order` prop's local data on error or
  // before the first response lands.
  const [liveData, setLiveData] = useState<OrderMapData | null>(null);
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const tick = async () => {
      if (cancelled) return;
      try {
        const data = await fetchOrderMapData(order.id as unknown as number);
        if (cancelled) return;
        setLiveData(data);
        if (TERMINAL_STATUSES.has(data.order_status)) return; // stop polling
      } catch {
        // Swallow — keep showing the last good data and try again next tick.
      }
      if (cancelled) return;
      timer = setTimeout(tick, POLL_MS);
    };
    void tick();

    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [order.id]);

  const pickupCoords = order.pickup && order.pickup.lat != null && order.pickup.lng != null
    ? { lat: order.pickup.lat as number, lng: order.pickup.lng as number }
    : null;

  const stops = useMemo<DeliveryMapPoint[]>(() => {
    const fromStops = order.stops
      .filter((s) => s.lat != null && s.lng != null)
      .map((s, i) => ({
        lat: s.lat as number,
        lng: s.lng as number,
        name: s.fullName || `${i + 1}`,
        address: s.address,
        avatar: i === 0 ? (resolvePodPhotoUrl(order.customer.avatar) ?? null) : null,
      }));
    if (fromStops.length > 0) return fromStops;
    if (order.dropoff && order.dropoff.lat != null && order.dropoff.lng != null) {
      return [{
        lat: order.dropoff.lat as number,
        lng: order.dropoff.lng as number,
        name: order.customer.name,
        address: order.dropoff.address ?? order.customer.address,
        avatar: resolvePodPhotoUrl(order.customer.avatar) ?? null,
      }];
    }
    return [];
  }, [order.stops, order.dropoff, order.customer.name, order.customer.address, order.customer.avatar]);

  const driverCoords = (() => {
    if (!fullDriver) return null;
    if (fullDriver.currentLat != null && fullDriver.currentLng != null) {
      // Real GPS — pin renders normally.
      return { lat: fullDriver.currentLat, lng: fullDriver.currentLng, isLive: true };
    }
    if (fullDriver.defaultLat != null && fullDriver.defaultLng != null) {
      // Home/default fallback — pin renders dimmed with a "showing home
      // location" tooltip so the merchant knows it isn't a live ping.
      return { lat: fullDriver.defaultLat, lng: fullDriver.defaultLng, isLive: false };
    }
    return null;
  })();

  const deliveryMapProps: DeliveryMapProps = useMemo(() => {
    // Prefer the polled live payload when present — it has the freshest
    // driver coords + status. Fall back to the row's local data so the
    // map paints something on first render.
    if (liveData) {
      return {
        // Order-scoped routing cache — keys OSRM lookups on
        // `${orderId}:${leg}:${status}` so the 3 s driver poll doesn't
        // re-fetch the polyline on every GPS twitch.
        orderId: order.id,
        orderStatus: liveData.order_status as DeliveryMapStatus,
        warehouseLocation: liveData.warehouse_location
          ? {
              lat: liveData.warehouse_location.lat,
              lng: liveData.warehouse_location.lng,
              name: liveData.warehouse_location.name ?? merchantBrand.name ?? 'Pickup',
              address: liveData.warehouse_location.address,
              // Prefer the merchant's resolved profile logo (the canonical
              // pickup imagery, the same source Order detail uses) over the
              // map-data warehouse avatar — the backend sometimes ships that as
              // a broken/blank path, and that stale value was winning the ??
              // chain and dropping the pickup pin back to the plain "P".
              avatar: merchantBrand.logoUrl ?? resolvePodPhotoUrl(liveData.warehouse_location.avatar) ?? null,
            }
          : null,
        customerLocation: liveData.customer_location
          ? {
              lat: liveData.customer_location.lat,
              lng: liveData.customer_location.lng,
              name: liveData.customer_location.name ?? order.customer.name,
              address: liveData.customer_location.address,
              avatar: resolvePodPhotoUrl(liveData.customer_location.avatar) ?? resolvePodPhotoUrl(order.customer.avatar) ?? null,
            }
          : null,
        stops: liveData.stops.length > 0
          ? liveData.stops.map((s, idx) => ({
              lat: s.lat,
              lng: s.lng,
              name: s.name ?? undefined,
              address: s.address ?? undefined,
              // First stop is the paying customer — stamp their photo so the
              // live path renders the same avatar pin as the static route
              // card (DeliveryMap prefers `stops` over customerLocation, so
              // the customerLocation avatar alone never reaches the pin).
              avatar: idx === 0 ? (resolvePodPhotoUrl(liveData.customer_location?.avatar) ?? resolvePodPhotoUrl(order.customer.avatar) ?? null) : null,
              // Completed stops render as green ✓ pins — same as the
              // customer-side live map.
              isCompleted: s.is_completed ?? false,
            }))
          : stops,
        driverLocation: liveData.driver_location
          ? {
              lat: liveData.driver_location.lat,
              lng: liveData.driver_location.lng,
              name: liveData.driver_location.name ?? '',
              avatar: resolvePodPhotoUrl(liveData.driver_location.avatar),
              vehicleType: liveData.driver_location.vehicle_type as DriverVehicleType | null,
              heading: liveData.driver_location.heading,
              driverStatus: liveData.driver_location.driver_status,
              // Backend sends `is_live: false` when it fell back to the
              // driver's home_lat/lng because there's no GPS ping yet.
              // Default to true so older payloads keep their existing
              // "live tracking" rendering.
              isLive: liveData.driver_location.is_live !== false,
            }
          : null,
        distanceKm: liveData.distance_km,
        etaMinutes: liveData.eta_minutes,
        title: 'Track order',
        showTraffic: true,
        customerName: order.customer.name,
        failureReason: order.failureReason ?? null,
        onReassignDriver: onReassign ? () => onReassign(order) : undefined,
        disableFullscreen: true,
        // The modal already has its own header bar (order number, status
        // badge, Copy tracking link, Close), so the inline OrderMapPanel
        // blue strip ("Track order · Driver assigned · ETA …") is
        // redundant. Suppress it in both branches — the fallback already
        // does the same below.
        hideHeader: true,
        myLocation: true,
        // Once the driver has finished, the merchant should see the proof
        // photo right inside the success overlay rather than having to
        // open OrderDetailModal in a second tab. Clicking the View proof
        // button opens the photo in a new tab; the map's success card
        // also previews a thumbnail when the URL is present.
        proofOfDeliveryUrl: resolvePodPhotoUrl(liveData.pod_photo_url),
        onViewPod: liveData.pod_photo_url
          ? () => window.open(resolvePodPhotoUrl(liveData.pod_photo_url) ?? '', '_blank', 'noopener')
          : undefined,
        deliveredAt: liveData.delivered_at ?? undefined,
        polygons: mapPolygons,
      };
    }
    return {
      orderId: order.id,
      orderStatus: order.status as DeliveryMapStatus,
      warehouseLocation: pickupCoords
        ? {
            lat: pickupCoords.lat,
            lng: pickupCoords.lng,
            name: merchantBrand.name || 'Pickup',
            address: order.pickup?.address ?? null,
            avatar: merchantBrand.logoUrl ?? null,
          }
        : null,
      customerLocation: stops[0]
        ? {
            lat: stops[0].lat,
            lng: stops[0].lng,
            name: order.customer.name,
            address: stops[0].address,
            avatar: resolvePodPhotoUrl(order.customer.avatar) ?? null,
          }
        : null,
      stops,
      driverLocation: driverCoords && fullDriver
        ? {
            lat: driverCoords.lat,
            lng: driverCoords.lng,
            name: fullDriver.name,
            driverStatus: fullDriver.status,
            avatar: resolvePodPhotoUrl(fullDriver.avatar) ?? null,
            vehicleType: (fullDriver as { vehicleType?: DriverVehicleType | null }).vehicleType ?? null,
            isLive: driverCoords.isLive,
          }
        : null,
      title: 'Track order',
      showTraffic: true,
      customerName: order.customer.name,
      failureReason: order.failureReason ?? null,
      onReassignDriver: onReassign ? () => onReassign(order) : undefined,
      disableFullscreen: true,
      hideHeader: true,
      myLocation: true,
      polygons: mapPolygons,
    };
  }, [liveData, order, pickupCoords, stops, driverCoords, fullDriver, merchantBrand.name, merchantBrand.logoUrl, onReassign, mapPolygons]);

  return (
    <div className="fixed inset-0 z-50 flex bg-black/45" onClick={onClose}>
      <div
        className="flex h-screen w-screen flex-col overflow-hidden bg-white"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={`Track ${order.orderNumber}`}
      >
        {/* Shared TrackingHeader strip — same chrome the customer sees on
            their public tracking link, the dispatcher sees in Deliveries
            fullmap, and the driver sees on their selected delivery. */}
        <TrackingHeader
          orderNumber={order.orderNumber}
          customerName={order.customer.name}
          status={order.status as DeliveryMapStatus}
          trackingUrl={order.trackingUrl}
          onClose={onClose}
        />

        {/* Map fills the remaining height. */}
        <div className="min-h-0 flex-1">
          <DeliveryMap {...deliveryMapProps} />
        </div>
      </div>
    </div>
  );
};

export default TrackOrderModal;
