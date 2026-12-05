import { useCallback, useMemo } from 'react';
import type { Delivery } from '../../../../../data/mockDashboardData';
import { translate } from '../../../../../services/i18n';
import { type MapMarker, type MapPolygon, type MapRoute } from '../../../../../components/common/MapShell';
import { type DeliveryMapProps, type DeliveryMapStatus, type DeliveryMapDriver } from '../../../../../components/common/DeliveryMap';
import { useServiceAreaPolygons } from '../../../../../services/serviceArea';
import { useRoute, type UseRouteState } from '../../../../../utils/useRoute';
import { haversineDistanceKm } from '../../../../../services/routing';
import { LEG_COLOR_ACTIVE, LEG_COLOR_UPCOMING } from './constants';
import { stitchPoints } from './helpers';
import type { MerchantBrand } from './types';
import { toUsablePoint } from '../../../../../utils/coordinates';

// Above this span a road route can't be drawn (mirrors useRoute's
// MAX_ROAD_ROUTE_KM), so fitting both corners just zooms the camera out to
// empty ocean. When the active leg's endpoints are farther apart than this we
// frame only the target instead.
const MAX_FRAME_SPAN_KM = 1500;

// A tiny box around a single point so fitBounds has 2 distinct corners and
// zooms to street level instead of the renderer's min-zoom clamp.
const frameAround = (p: { lat: number; lng: number }): Array<{ lat: number; lng: number }> => {
  const d = 0.0025; // ~0.25 km
  return [
    { lat: p.lat - d, lng: p.lng - d },
    { lat: p.lat + d, lng: p.lng + d },
  ];
};

interface UseMapDataParams {
  deliveries: Delivery[];
  filteredDeliveries: Delivery[];
  selectedDelivery: Delivery | null;
  customerNamesById: Record<string, string>;
  /** Customer photo per delivery id (absent → initials fallback). Drives the
   *  dropoff pin avatar, mirroring the merchant map's customer pin. */
  customerAvatarsById: Record<string, string>;
  merchantBrand: MerchantBrand;
  ownPosition: { lat: number; lng: number } | null;
  ownPositionIsLive: boolean;
  ownVehicleType: string | null;
  /** The signed-in driver's own profile photo — the "You" pin shows it in
   *  the centre (vehicle icon shrinks to the badge), matching how the
   *  merchant + customer maps render the same driver. */
  ownAvatarUrl: string | null;
  /** Drives the in-app map camera to a stop (street level). Bumping `nonce`
   *  re-frames on every "Navigate to pickup/customer" tap. */
  cameraFocus?: { lat: number; lng: number; nonce: number } | null;
  /** Frame the active route (driver→pickup, or driver→customer after pickup)
   *  in view instead of zooming to a pin. Bump `nonce` to re-frame each tap. */
  cameraFrame?: { points: Array<{ lat: number; lng: number }>; nonce: number } | null;
  /** Called by the on-map "Navigate to pickup/customer" pill so it focuses
   *  the in-app map instead of opening an external maps tab. */
  onFocusNextStop?: () => void;
}

interface UseMapDataResult {
  mapMarkers: MapMarker[];
  mapRoutes: MapRoute[];
  mapCenter: { lat: number; lng: number };
  fitBoundsPoints: Array<{ lat: number; lng: number }> | undefined;
  mapPolygons: MapPolygon[];
  selectedDeliveryMapProps: DeliveryMapProps | null;
  mapStatusBar: { stops: number; distanceKm?: number; etaMinutes?: number; driver: null } | null;
  driverLeg: UseRouteState;
  deliveryLeg: UseRouteState;
  /** Points to fit when the driver taps "Navigate" - the active leg's road
   *  geometry (driver→pickup or driver→customer), or undefined if unframeable. */
  buildActiveFrame: () => Array<{ lat: number; lng: number }> | undefined;
}

export const useMapData = ({
  deliveries,
  filteredDeliveries,
  selectedDelivery,
  customerNamesById,
  customerAvatarsById,
  merchantBrand,
  ownPosition,
  ownPositionIsLive,
  ownVehicleType,
  ownAvatarUrl,
  cameraFocus = null,
  cameraFrame = null,
  onFocusNextStop,
}: UseMapDataParams): UseMapDataResult => {
  // Map markers - pickup + dropoff per delivery, plus a single "You"
  // pin sourced from the driver's own position state. Same online/
  // offline split the customer tracking view uses: live geolocation
  // renders the pin in the online style, the home-address fallback
  // renders it offline.
  const mapMarkers: MapMarker[] = useMemo(() => {
    const markers: MapMarker[] = [];
    const source = selectedDelivery ? [selectedDelivery] : filteredDeliveries;
    source.forEach(d => {
      if (d.pickup?.lat && d.pickup?.lng) {
        // Pickup pin shows the merchant's warehouse logo + brand name -
        // same as the merchant Deliveries map. Falls back to "P" /
        // address chunk when neither is set.
        markers.push({
          id: `${d.id}-pickup`,
          lat: d.pickup.lat,
          lng: d.pickup.lng,
          label: merchantBrand.name || d.pickup.address?.split(',')[0] || 'Pickup',
          type: 'pickup',
          avatar: merchantBrand.logoUrl || undefined,
        });
      }
      if (d.dropoff?.lat && d.dropoff?.lng) {
        // Dropoff pin labels with the customer's name so the marker
        // shows their initials (e.g. "SH") instead of "Hn" from
        // "House no: 18/5…". The customer-name lookup is captured at
        // fetch time alongside `setDeliveries`.
        const customerName = customerNamesById[d.id];
        markers.push({
          id: `${d.id}-dropoff`,
          lat: d.dropoff.lat,
          lng: d.dropoff.lng,
          label: customerName || d.dropoff.address?.split(',')[0] || 'Dropoff',
          type: 'dropoff',
          avatar: customerAvatarsById[d.id] || undefined,
        });
      }
    });
    if (ownPosition) {
      markers.push({
        id: 'self-driver',
        lat: ownPosition.lat,
        lng: ownPosition.lng,
        label: ownPositionIsLive ? translate('driver.map.you') : translate('driver.map.youOffline'),
        type: 'driver',
        vehicleType: (ownVehicleType as MapMarker['vehicleType']) || 'car',
        driverStatus: ownPositionIsLive ? 'online' : 'offline',
        avatar: ownAvatarUrl || undefined,
      });
    }
    return markers;
  }, [filteredDeliveries, selectedDelivery, ownPosition, ownPositionIsLive, ownVehicleType, ownAvatarUrl, merchantBrand, customerNamesById, customerAvatarsById]);

  // Road-snapped two-leg route for the selected delivery - same shape as
  // the merchant Deliveries map: leg-1 hidden once the parcel is on the
  // driver, leg-2 stays gray while planned and turns blue once the order
  // moves to picked_up / in_transit.
  //
  // For the driver-side view, leg-1's start is the *driver's own* live
  // GPS (`ownPosition`) - the merchant view uses the driver pin attached
  // to the delivery, which is a separate field that's never populated on
  // the driver-app side. Without this fix the "You → Pickup" line never
  // drew because `selectedDelivery.currentLocation` was always
  // undefined here.
  const driverLegPts = useMemo(() => {
    if (!ownPosition || !selectedDelivery?.pickup?.lat) return null;
    const status = selectedDelivery.status;
    if (status === 'picked_up' || status === 'in_transit' || status === 'delivered' || status === 'failed' || status === 'cancelled') return null;
    return [
      { lat: ownPosition.lat, lng: ownPosition.lng },
      { lat: selectedDelivery.pickup.lat, lng: selectedDelivery.pickup.lng },
    ];
  }, [selectedDelivery, ownPosition]);
  const deliveryLegPts = useMemo(() => {
    if (!selectedDelivery?.dropoff?.lat) return null;
    const status = selectedDelivery.status;
    // No leg to draw for an ended run — delivered or either negative outcome.
    if (status === 'delivered' || status === 'failed' || status === 'cancelled') return null;
    // After pickup the active leg runs from the driver's LIVE position to the
    // customer - so the ETA/summary track the driver (matching the drawn
    // line). While still assigned it previews pickup→dropoff.
    const afterPickup = status === 'picked_up' || status === 'in_transit';
    const origin = afterPickup && ownPosition
      ? { lat: ownPosition.lat, lng: ownPosition.lng }
      : (selectedDelivery.pickup?.lat ? { lat: selectedDelivery.pickup.lat, lng: selectedDelivery.pickup.lng } : null);
    if (!origin) return null;
    return [origin, { lat: selectedDelivery.dropoff.lat, lng: selectedDelivery.dropoff.lng }];
  }, [selectedDelivery, ownPosition]);
  const driverLeg = useRoute(driverLegPts);
  const deliveryLeg = useRoute(deliveryLegPts);

  // Points to frame when the driver taps "Navigate": the active leg's snapped
  // road geometry (so the whole path fits in view), falling back to the
  // [driver, target] corners when the route hasn't loaded / is degraded.
  const buildActiveFrame = useCallback((): Array<{ lat: number; lng: number }> | undefined => {
    if (!selectedDelivery) return undefined;
    const status = selectedDelivery.status;
    const afterPickup = status === 'picked_up' || status === 'in_transit';
    const activeLeg = afterPickup ? deliveryLeg : driverLeg;
    if (activeLeg.geometry.length >= 2) {
      const pts = stitchPoints(activeLeg);
      if (pts.length >= 2) return pts;
    }
    // No snapped geometry yet - frame the endpoints. Origin prefers live GPS;
    // post-pickup it falls back to the pickup so the leg still frames without GPS.
    const target = afterPickup ? selectedDelivery.dropoff : selectedDelivery.pickup;
    const origin = ownPosition ?? (afterPickup ? selectedDelivery.pickup : null);
    const targetPt = toUsablePoint(target?.lat, target?.lng);
    const originPt = toUsablePoint(origin?.lat, origin?.lng);
    if (!targetPt) return undefined;
    // No origin, or origin absurdly far from the target (bad GPS / wrong geocode
    // / cross-continent test data) - a road route is impossible at that span and
    // fitting both corners zooms out to empty ocean. Frame just the real target
    // so the driver always sees the actual stop, never the middle of an ocean.
    if (!originPt || haversineDistanceKm(originPt, targetPt) > MAX_FRAME_SPAN_KM) {
      return frameAround(targetPt);
    }
    return [originPt, targetPt];
  }, [selectedDelivery, driverLeg, deliveryLeg, ownPosition]);

  const mapRoutes: MapRoute[] = useMemo(() => {
    if (selectedDelivery) {
      const out: MapRoute[] = [];
      const status = selectedDelivery.status;
      const leg2Active = status === 'picked_up' || status === 'in_transit';

      const leg1 = driverLeg.geometry.length >= 2 ? stitchPoints(driverLeg) : [];
      const leg2 = deliveryLeg.geometry.length >= 2 ? stitchPoints(deliveryLeg) : [];

      if (leg1.length >= 2) {
        out.push({ id: `${selectedDelivery.id}-driver`, points: leg1, color: LEG_COLOR_ACTIVE });
      }
      if (leg2.length >= 2) {
        out.push({
          id: `${selectedDelivery.id}-delivery`,
          points: leg2,
          color: leg2Active ? LEG_COLOR_ACTIVE : LEG_COLOR_UPCOMING,
        });
      }
      return out;
    }
    // Aggregate view (no selection) - pins only, no route lines. Drawing
    // a straight pickup→dropoff line per active delivery produced
    // overlapping cross-continent strokes whenever orders had geocoded
    // test addresses far apart. Routes only render once the driver picks
    // a specific delivery.
    return [];
  }, [selectedDelivery, driverLeg, deliveryLeg]);

  const mapCenter = useMemo(() => {
    if (selectedDelivery) {
      return {
        lat: (selectedDelivery.pickup.lat + selectedDelivery.dropoff.lat) / 2,
        lng: (selectedDelivery.pickup.lng + selectedDelivery.dropoff.lng) / 2,
      };
    }
    const withLocation = deliveries.find(d => d.currentLocation);
    if (withLocation?.currentLocation) return { lat: withLocation.currentLocation.lat, lng: withLocation.currentLocation.lng };
    const withPickup = deliveries.find(d => d.pickup?.lat);
    if (withPickup?.pickup?.lat) return { lat: withPickup.pickup.lat, lng: withPickup.pickup.lng };
    return { lat: 11.5564, lng: 104.9282 };
  }, [deliveries, selectedDelivery]);

  const fitBoundsPoints = useMemo(() => {
    if (!selectedDelivery) return undefined;
    // Auto-fit must include all three anchors (Driver, Pickup, Customer)
    // so the driver always sees their own pin alongside the parcel route.
    // Falls back to the polled `ownPosition` when the selected delivery
    // doesn't carry a per-row currentLocation (which is the common case
    // for orders that just came in).
    const points: Array<{ lat: number; lng: number }> = [];
    if (selectedDelivery.pickup?.lat) points.push({ lat: selectedDelivery.pickup.lat, lng: selectedDelivery.pickup.lng });
    if (selectedDelivery.currentLocation) {
      points.push({ lat: selectedDelivery.currentLocation.lat, lng: selectedDelivery.currentLocation.lng });
    } else if (ownPosition) {
      points.push({ lat: ownPosition.lat, lng: ownPosition.lng });
    }
    if (selectedDelivery.dropoff?.lat) points.push({ lat: selectedDelivery.dropoff.lat, lng: selectedDelivery.dropoff.lng });
    return points.length >= 2 ? points : undefined;
  }, [selectedDelivery, ownPosition]);

  // Driver-side props for the shared `DeliveryMap` (viewerRole=driver).
  // Only built when a delivery is selected - the aggregate "all my
  // pins" overview keeps the existing OrderMapPanel path unchanged.
  // The driver's own pin comes from `ownPosition` (live geolocation
  // with home-address fallback) so the "You" marker stays accurate
  // whether or not the device is broadcasting GPS.
  // Coverage polygons sourced the same way every other surface reads
  // them - keeps the driver's view in lockstep with what the dispatcher
  // and customer see, including the out-of-zone visual if a stop falls
  // outside the merchant's delivery area.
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

  const selectedDeliveryMapProps = useMemo<DeliveryMapProps | null>(() => {
    if (!selectedDelivery) return null;
    const status = selectedDelivery.status as DeliveryMapStatus;
    const customerName = customerNamesById[selectedDelivery.id] ?? selectedDelivery.dropoff?.address?.split(',')[0];
    const isMultiStop = !!selectedDelivery.stops && selectedDelivery.stops.length > 1;
    return {
      // Order-scoped routing cache — the projected id is `api-<id>`, so
      // strip the prefix back to the backend order id. Keeps the OSRM
      // polyline stable across the driver's own GPS ticks. Only for
      // single-stop orders: the order-scoped path routes to the FINAL stop
      // only, so a multi-stop run must use the waypoint-keyed path (omit
      // orderId) that routes through every numbered pin.
      orderId: !isMultiStop && selectedDelivery.id.startsWith('api-') ? selectedDelivery.id.slice(4) : undefined,
      orderStatus: status,
      warehouseLocation: selectedDelivery.pickup?.lat && selectedDelivery.pickup?.lng
        ? {
            lat: selectedDelivery.pickup.lat,
            lng: selectedDelivery.pickup.lng,
            name: merchantBrand.name || selectedDelivery.pickup.address?.split(',')[0] || 'Pickup',
            address: selectedDelivery.pickup.address,
            avatar: merchantBrand.logoUrl || null,
          }
        : null,
      customerLocation: selectedDelivery.dropoff?.lat && selectedDelivery.dropoff?.lng
        ? {
            lat: selectedDelivery.dropoff.lat,
            lng: selectedDelivery.dropoff.lng,
            name: customerName,
            address: selectedDelivery.dropoff.address,
            avatar: customerAvatarsById[selectedDelivery.id] ?? null,
          }
        : null,
      // Multi-stop runs render one numbered pin per stop with completed
      // ticks — same as the merchant dispatch map for this order.
      stops: selectedDelivery.stops && selectedDelivery.stops.length > 1
        ? selectedDelivery.stops.map((s, idx) => ({
            lat: s.lat,
            lng: s.lng,
            name: s.name ?? (idx === 0 ? customerName : undefined),
            address: s.address,
            avatar: idx === 0 ? (customerAvatarsById[selectedDelivery.id] ?? null) : null,
            isCompleted: s.isCompleted ?? false,
          }))
        : undefined,
      driverLocation: ownPosition
        ? ({
            lat: ownPosition.lat,
            lng: ownPosition.lng,
            name: 'You',
            avatar: ownAvatarUrl || null,
            vehicleType: (ownVehicleType as DeliveryMapDriver['vehicleType']) ?? null,
            driverStatus: ownPositionIsLive ? 'online' : 'offline',
            // Authoritative live/home-fallback flag. The shared DeliveryMap
            // reads this both to label the pin ("showing home location" when
            // false) AND - critically - to decide the post-pickup route
            // origin: a live fix anchors the delivery leg at the driver, an
            // offline home fallback anchors it at the warehouse so the line
            // still draws (a home location is often cross-continent from the
            // customer in test data, which the road router refuses to snap).
            isLive: ownPositionIsLive,
          } satisfies DeliveryMapDriver)
        : null,
      // Same useOrderRouteEta numbers the delivery cards/detail panel show
      // (enriched onto the Delivery rows by DriverDeliveriesPane), so the
      // map's status bar can never disagree with the cards next to it.
      // 0 = not yet resolved; omit so DeliveryMap falls back to its own
      // OSRM sums instead of painting a fake zero.
      distanceKm: selectedDelivery.distance > 0 ? selectedDelivery.distance : undefined,
      etaMinutes: selectedDelivery.duration > 0 ? Math.round(selectedDelivery.duration) : undefined,
      title: translate('driver.deliveries.liveTracking'),
      viewerRole: 'driver',
      showTraffic: true,
      customerName,
      // Driver opens the device's native maps app for turn-by-turn -
      // we hand off the next destination based on the order's current
      // status (warehouse pre-pickup, customer after).
      onOpenInMaps: (target) => {
        const url = `https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}`;
        window.open(url, '_blank', 'noopener,noreferrer');
      },
      // GPS recenter so the driver can fly the camera back to themselves
      // after panning to inspect a stop. Same primitive the dispatcher
      // gets on the Deliveries page.
      myLocation: true,
      polygons: mapPolygons,
      // In-app navigation for the "Navigate to pickup/customer" buttons -
      // frameBounds fits the whole active route in view (takes precedence over
      // the legacy point-zoom cameraFocus); onFocusNextStop wires the on-map
      // pill to focus here instead of opening an external tab.
      cameraFocus,
      frameBounds: cameraFrame,
      onFocusNextStop,
    };
  }, [selectedDelivery, ownPosition, ownPositionIsLive, ownVehicleType, ownAvatarUrl, customerNamesById, customerAvatarsById, merchantBrand.name, merchantBrand.logoUrl, mapPolygons, cameraFocus, cameraFrame, onFocusNextStop]);

  // Bottom dark Stops · Distance · ETA strip - identical shape to the
  // merchant view. Only renders when a delivery is selected.
  const mapStatusBar = useMemo(() => {
    if (!selectedDelivery) return null;
    // Distance is the shared trip figure (pickup → drop-off, no approach), the
    // same one the cards beside the map show; only the ETA spans both legs.
    const totalKm = selectedDelivery.distance > 0 ? selectedDelivery.distance : 0;
    const totalMin = Math.round((driverLeg.durationMin || 0) + (deliveryLeg.durationMin || 0));
    return {
      stops: 1,
      distanceKm: totalKm > 0 ? totalKm : undefined,
      etaMinutes: totalMin > 0 ? totalMin : undefined,
      driver: null,
    };
  }, [selectedDelivery, driverLeg.durationMin, deliveryLeg.durationMin]);

  return {
    mapMarkers,
    mapRoutes,
    mapCenter,
    fitBoundsPoints,
    mapPolygons,
    selectedDeliveryMapProps,
    mapStatusBar,
    driverLeg,
    deliveryLeg,
    buildActiveFrame,
  };
};
