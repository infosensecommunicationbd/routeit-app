import React, { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { MapMarker, MapPolygon, MapRoute } from '../../../../../components/common/MapShell';
import RouteSummaryCard, { type RouteSummaryLeg } from '../../../../../components/common/RouteSummaryCard';
import { geocodeAddress, reverseGeocodeCoordinates } from '../../../../../services/geocoding';
import { haversineKm } from '../../../../../services/settings';
import type { MerchantBrand } from '../../../../../services/merchantBrand';
import type { Customer } from '../../../../../data/mockDashboardData';
import { useRoute } from '../../../../../utils/useRoute';
import { pointAlongPathWithClearance } from '../../../../../utils/routeStep';
import { etaMinutesFor, haversineDistanceKm } from '../../../../../services/routing';
import { isPointInAnyPolygon } from '../../../../../utils/serviceArea';
import { useServiceAreaPolygons } from '../../../../../services/serviceArea';
import {
  ROUTE_STEP_INDEX,
  ORDER_ACTIVE_ROUTE_COLOR,
  ORDER_PLANNED_ROUTE_COLOR,
  DHAKA_CENTER,
  FIT_BOUNDS_MAX_KM,
} from '../constants';
import type {
  StepKey,
  Coordinates,
  MapSelectionTarget,
  AddressPoint,
  LocationSyncState,
  TenantLocationOption,
} from '../types';
import type { AvailableDriver } from '../../types';
import {
  formatCoordinateLabel,
  getAverageCenter,
  getDrawableLegGeometries,
  resolveDriverCoords,
} from '../helpers';
import { toUsablePoint } from '../../../../../utils/coordinates';

/** The pin has left where the session started — beyond the jitter of a map
 *  merely settling on its centre (~20 m), which both providers report as a
 *  move. */
const movedMeaningfully = (from: Coordinates, to: Coordinates): boolean =>
  haversineDistanceKm(from, to) > 0.02;

/**
 * Map state + the full marker/route/camera memo chain for the create-order
 * wizard — the side-pane visibility, the center-pin pinning session (with
 * its reverse-geocode request-counter ref), the search/GPS fly-to override,
 * driver/stop markers, the two useRoute legs (driver→pickup +
 * pickup→dropoffs), route polylines + sequence badges, fit-bounds/center/
 * zoom, service-area zone checks, and the floating per-leg summary card.
 * Moved verbatim out of AdvancedCreateOrderView. `mapSelectionTarget` state
 * itself stays in the view (useOrderRoutePoints consumes
 * `setMapSelectionTarget` and must be called before this hook), so both the
 * value and setter arrive as inputs here.
 */
export function useOrderMap({
  stepKey,
  stepIndex,
  setStepIndex,
  mapSelectionTarget,
  setMapSelectionTarget,
  collectionFrom,
  setCollectionFrom,
  deliverTo,
  tenantLocations,
  pickupLocationId,
  collectionCoords,
  dropoffPreview,
  handlePickupDragEnd,
  handleDropoffDragEnd,
  bumpPickupSyncRequest,
  bumpDropoffSyncRequest,
  updateDropoffById,
  setPickupLocationSync,
  setDropoffLocationSyncState,
  assignmentDrivers,
  activeDriver,
  driverCoords,
  vehicleIconFamily,
  selectedCustomer,
  merchantBrand,
}: {
  stepKey: StepKey;
  stepIndex: number;
  setStepIndex: Dispatch<SetStateAction<number>>;
  mapSelectionTarget: MapSelectionTarget | null;
  setMapSelectionTarget: Dispatch<SetStateAction<MapSelectionTarget | null>>;
  collectionFrom: AddressPoint;
  setCollectionFrom: Dispatch<SetStateAction<AddressPoint>>;
  deliverTo: AddressPoint[];
  tenantLocations: TenantLocationOption[];
  pickupLocationId: number | string | null;
  collectionCoords: Coordinates | null;
  dropoffPreview: Array<{ point: AddressPoint; coords: Coordinates | null }>;
  handlePickupDragEnd: (point: { lat: number; lng: number }) => void;
  handleDropoffDragEnd: (pointId: string, point: { lat: number; lng: number }) => void;
  bumpPickupSyncRequest: () => number;
  bumpDropoffSyncRequest: (pointId: string) => number;
  updateDropoffById: (pointId: string, updater: (point: AddressPoint) => AddressPoint) => void;
  setPickupLocationSync: Dispatch<SetStateAction<LocationSyncState>>;
  setDropoffLocationSyncState: (pointId: string, nextState: LocationSyncState) => void;
  assignmentDrivers: AvailableDriver[];
  activeDriver: AvailableDriver | null;
  driverCoords: Coordinates | null;
  vehicleIconFamily: (driver: AvailableDriver) => 'bicycle' | 'bike' | 'van' | 'truck' | 'car';
  selectedCustomer: Customer | null;
  merchantBrand: MerchantBrand;
}) {
  // Add Order opens with the map collapsed by default — most merchants
  // start by typing the order ref / customer / items and only need the
  // map once they hit the Route step. Hiding it on first paint widens
  // the form for cleaner data entry; the "Show map" button in the
  // header brings it back any time they want a visual check. The
  // startMapSelection flow (clicking "Pin on map" on a stop) auto-flips
  // this back to true so pinning still works without extra clicks.
  const [showMap, setShowMap] = useState(false);
  // Fullscreen mode hides the wizard sidebar and expands the map to fill
  // the viewport. Useful for visual verification on a busy route or for
  // dragging multiple pins without the sidebar fighting for space.
  const [mapFullscreen, setMapFullscreen] = useState(false);
  // Center-pin pinning session: locked initial map center + live coords + the
  // address being reverse-geocoded as the user drags the map underneath the
  // pin. Held separately so the MapShell's `center` prop only changes at the
  // start of pinning, not on every onMoveEnd (which would yank the map back
  // from under the user's drag).
  const [pinSessionStart, setPinSessionStart] = useState<Coordinates | null>(null);
  const [pinDraftCenter, setPinDraftCenter] = useState<Coordinates | null>(null);
  const [pinDraftAddress, setPinDraftAddress] = useState<string>('');
  const [pinDraftLoading, setPinDraftLoading] = useState(false);
  // True while the session's start centre is BORROWED — the pickup, the
  // warehouse, another stop, or the map's last position — rather than this
  // point's own coords or typed address. A borrowed centre is only a place to
  // start looking from; it must never be confirmable as-is. Before this
  // guard, "Pin on map" on an empty drop-off opened on the store, reverse-
  // geocoded the store's own address into the bar, and one click on Confirm
  // filed a delivery to the store itself ("takeaway order fills dropoff with
  // the pickup location"). Cleared the moment the merchant moves the map,
  // searches, or uses GPS.
  const [pinDraftBorrowed, setPinDraftBorrowed] = useState(false);
  // Ref mirrors so the move handler (a stable callback) can read the
  // current session without re-subscribing the map on every render.
  const pinDraftBorrowedRef = useRef(false);
  const pinSessionStartRef = useRef<Coordinates | null>(null);
  const beginPinSession = (start: Coordinates, borrowed: boolean) => {
    pinSessionStartRef.current = start;
    pinDraftBorrowedRef.current = borrowed;
    setPinSessionStart(start);
    setPinDraftBorrowed(borrowed);
  };
  const pinGeocodeRequestRef = useRef(0);
  // Temporary camera override for search-on-map / GPS picks. When set,
  // overrides `mapCenter` / `mapZoom` and bypasses `mapFitBounds` so the
  // user actually sees the picked location instead of being snapped back
  // to the auto-fitted route. Auto-clears after a short delay so the wizard
  // resumes auto-fitting on the next state change (route edit, step
  // advance) without the user feeling stuck on the search location forever.
  const [flyToOverride, setFlyToOverride] = useState<Coordinates | null>(null);
  const flyToTimerRef = useRef<number | null>(null);

  // Driver pins to show on the map. Empty until the merchant reaches the
  // Options step (that's when we fetch driver locations and the merchant
  // picks one); on Review we narrow to just the chosen driver.
  const driverMarkers = useMemo<MapMarker[]>(() => {
    if (stepKey !== 'options' && stepKey !== 'review') return [];
    const out: MapMarker[] = [];
    if (stepKey === 'review') {
      if (!activeDriver) return out;
      const dr = resolveDriverCoords(activeDriver);
      if (!dr) return out;
      out.push({
        id: 'driver',
        lat: dr.coords.lat,
        lng: dr.coords.lng,
        label: activeDriver.name,
        caption: `Rider · ${activeDriver.name}`,
        type: 'driver',
        vehicleType: vehicleIconFamily(activeDriver),
        driverStatus: activeDriver.status,
        // Photo pin (vehicle icon shrinks to the badge) — same driver pin
        // every tracking surface renders.
        avatar: activeDriver.avatar ?? undefined,
      });
      return out;
    }
    // Options step — show every driver. Selected driver pulses; offline
    // drivers render dimmed so live drivers stay visually dominant.
    for (const driver of assignmentDrivers) {
      const dr = resolveDriverCoords(driver);
      if (!dr) continue;
      const isPrimary = !!activeDriver && activeDriver.id === driver.id;
      out.push({
        id: `driver-${driver.id}`,
        lat: dr.coords.lat,
        lng: dr.coords.lng,
        label: driver.name,
        caption: `Rider · ${driver.name}`,
        type: 'driver',
        vehicleType: vehicleIconFamily(driver),
        driverStatus: driver.status,
        avatar: driver.avatar ?? undefined,
        pulse: isPrimary,
        // Offline drivers render dim so live ones dominate, except when
        // the merchant explicitly picks an offline driver — that one stays
        // crisp so the selection actually reads as "selected".
        dimmed: driver.status === 'offline' && !isPrimary,
      });
    }
    return out;
  }, [stepKey, assignmentDrivers, activeDriver]);

  // Merchant-configured delivery service areas. Empty when no polygons are
  // set (the no-op case — every point is treated as in-zone). When set,
  // dropoffs and the pickup are flagged with `warning: true` if their
  // coords fall outside any polygon, and the map renders the polygon
  // outline so the merchant can see exactly where coverage stops.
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
  const pickupOutOfZone = useMemo(() => {
    if (!collectionCoords || serviceAreaPolygons.length === 0) return false;
    return !isPointInAnyPolygon(collectionCoords, serviceAreaPolygons);
  }, [collectionCoords, serviceAreaPolygons]);
  const dropoffOutOfZone = useMemo<Record<string, boolean>>(() => {
    if (serviceAreaPolygons.length === 0) return {};
    const map: Record<string, boolean> = {};
    for (const stop of deliverTo) {
      if (!stop.coords) continue;
      map[stop.id] = !isPointInAnyPolygon(stop.coords, serviceAreaPolygons);
    }
    return map;
  }, [deliverTo, serviceAreaPolygons]);
  const totalOutOfZone = (pickupOutOfZone ? 1 : 0) + Object.values(dropoffOutOfZone).filter(Boolean).length;

  // The pickup / dropoff pin drag-end handlers live in useOrderRoutePoints
  // (they bump + read the geocode-sync request-counter refs).

  const mapMarkers = useMemo<MapMarker[]>(() => {
    const markers: MapMarker[] = [];
    // Pickup pin is always present once the warehouse address is geocoded —
    // every step except the very-first-load gets it.
    if (collectionCoords) {
      // Caption pill above the pin tells the merchant at a glance that
      // this is the pickup, plus which warehouse it is when there's
      // more than one configured. Single-warehouse merchants just see
      // "Pickup · {brand name}".
      const pickupWarehouseIndex = (() => {
        if (tenantLocations.length <= 1) return null;
        const idx = tenantLocations.findIndex((l) => String(l.id) === String(pickupLocationId));
        return idx >= 0 ? idx + 1 : null;
      })();
      // A one-off pickup address is not the merchant's store, so the pin reads
      // plain "Pickup" (no merchant name or logo).
      const isSavedPickup = pickupLocationId != null;
      const brand = isSavedPickup ? merchantBrand.name?.trim() : '';
      const pickupCaption = brand
        ? `Pickup · ${brand}${pickupWarehouseIndex != null ? ` #${pickupWarehouseIndex}` : ''}`
        : `Pickup${pickupWarehouseIndex != null ? ` #${pickupWarehouseIndex}` : ''}`;
      markers.push({
        id: 'pickup',
        lat: collectionCoords.lat,
        lng: collectionCoords.lng,
        label: brand || 'Pickup',
        caption: pickupCaption,
        type: 'pickup',
        avatar: isSavedPickup ? (merchantBrand.logoUrl ?? undefined) : undefined,
        // Drag is disabled while a pin-placement session is active (the
        // user is dragging the *map*, not a marker, in that mode). Out of
        // session, the merchant can fine-tune the pickup location by
        // grabbing the pin and letting it go where they want.
        draggable: !mapSelectionTarget,
        onDragEnd: handlePickupDragEnd,
        warning: pickupOutOfZone,
      });
    }
    // Step 1 (Items): pickup only — customer/route not chosen yet.
    if (stepKey === 'items') return markers;

    // Customer step onward (now carrying the full route) shows every stop.
    const visibleStops = dropoffPreview;
    visibleStops.forEach(({ point, coords }, index) => {
      if (!coords) return;
      const recipientAvatar = index === 0 ? selectedCustomer?.avatar : undefined;
      const stopId = point.id;
      // Caption: "Drop off · {recipient}" so the merchant can read who
      // each stop is on the map without hovering. With multiple stops
      // we include the stop number so the order is unambiguous.
      const recipient = (point.fullName?.trim()) || (index === 0 ? selectedCustomer?.name : '') || `Stop ${index + 1}`;
      const stopLabel = visibleStops.length > 1 ? `Drop off ${index + 1}` : 'Drop off';
      const dropoffCaption = `${stopLabel} · ${recipient}`;
      markers.push({
        id: `dropoff-${index}`,
        lat: coords.lat,
        lng: coords.lng,
        label: point.fullName || `${index + 1}`,
        caption: dropoffCaption,
        type: 'dropoff',
        avatar: recipientAvatar,
        draggable: !mapSelectionTarget,
        onDragEnd: (next) => handleDropoffDragEnd(stopId, next),
        warning: !!dropoffOutOfZone[stopId],
      });
    });
    return [...markers, ...driverMarkers];
  }, [stepKey, collectionCoords, dropoffPreview, merchantBrand.logoUrl, merchantBrand.name, selectedCustomer?.avatar, selectedCustomer?.name, driverMarkers, mapSelectionTarget, handlePickupDragEnd, handleDropoffDragEnd, pickupOutOfZone, dropoffOutOfZone, tenantLocations, pickupLocationId]);

  // Driver→pickup waypoints only matter once we're on Options or Review —
  // skipping earlier saves a routing-API call we'd never use. The approach
  // renders as a solid gradient (distinct from pickup→dropoff) so only
  // walking connectors remain dotted.
  const driverToPickupWaypoints = useMemo<Coordinates[] | null>(() => {
    if (stepKey !== 'options' && stepKey !== 'review') return null;
    if (!driverCoords || !collectionCoords) return null;
    return [driverCoords, collectionCoords];
  }, [stepKey, driverCoords, collectionCoords]);

  // Road-followed pickup → dropoff route. Customer step previews only the
  // first dropoff (the customer's saved address) so the line follows real
  // roads from the pickup straight to them. Later steps route through
  // every stop the merchant has added.
  const deliveryWaypoints = useMemo<Coordinates[] | null>(() => {
    if (stepKey === 'items') return null;
    const stops = dropoffPreview;
    const points = [collectionCoords, ...stops.map((stop) => stop.coords)].filter(Boolean) as Coordinates[];
    return points.length >= 2 ? points : null;
  }, [stepKey, collectionCoords, dropoffPreview]);

  const driverToPickupRoute = useRoute(driverToPickupWaypoints);
  const deliveryRoute = useRoute(deliveryWaypoints);

  const mapRoutes = useMemo<MapRoute[]>(() => {
    // Step 1 (Items) — no routes. Plain warehouse pin only.
    if (stepKey === 'items') return [];

    const routes: MapRoute[] = [];
    // useRoute exposes drawable geometry only after a routing provider
    // returns a road-snapped path. While loading or degraded, the map keeps
    // pins and summary totals but draws no straight fallback line.
    const driverGeo = driverToPickupRoute.geometry;
    const driverHas = driverGeo.length >= 2;
    const driverSnapped = driverHas && driverToPickupRoute.snapped;

    // Pickup -> dropoff(s). When a driver approach is visible, these are
    // future hops, so they become slate. Before driver assignment, the first
    // delivery leg is the primary hop and stays blue. These draw first so the
    // current driver leg can sit above them wherever the routes overlap.
    const deliveryHas = deliveryRoute.geometry.length >= 2;
    const deliverySnapped = deliveryHas && deliveryRoute.snapped;
    if (deliverySnapped) {
      const legGeometries = getDrawableLegGeometries(deliveryRoute.geometry, deliveryRoute.legs, deliveryWaypoints);
      legGeometries.forEach((geometry, i) => {
        if (geometry.length < 2) return;
        const isCurrentDeliveryLeg = !driverSnapped && i === 0;
        routes.push({
          id: `delivery-leg-${i}`,
          points: geometry,
          color: isCurrentDeliveryLeg ? ORDER_ACTIVE_ROUTE_COLOR : ORDER_PLANNED_ROUTE_COLOR,
          arrows: true,
        });
      });
      // Walking tails — dashed connectors from each waypoint to its
      // snapped polyline anchor when the pin sits off the road
      // network. Colour matches the leg they belong to.
      deliveryRoute.walkingSegments.forEach((seg, i) => {
        routes.push({
          id: `delivery-walk-${i}`,
          points: [seg.from, seg.to],
          color: driverSnapped ? ORDER_PLANNED_ROUTE_COLOR : ORDER_ACTIVE_ROUTE_COLOR,
          dashed: true,
        });
      });
    }

    if (driverSnapped) {
      routes.push({
        id: 'driver-to-pickup',
        points: driverGeo,
        color: ORDER_ACTIVE_ROUTE_COLOR,
        arrows: true,
      });
      driverToPickupRoute.walkingSegments.forEach((seg, i) => {
        routes.push({
          id: `driver-to-pickup-walk-${i}`,
          points: [seg.from, seg.to],
          color: ORDER_ACTIVE_ROUTE_COLOR,
          dashed: true,
        });
      });
    }
    return routes;
  }, [stepKey, deliveryRoute.geometry, deliveryRoute.snapped, deliveryRoute.walkingSegments, deliveryRoute.legs, deliveryWaypoints, driverToPickupRoute.geometry, driverToPickupRoute.snapped, driverToPickupRoute.walkingSegments]);

  const routeSequenceMarkers = useMemo<MapMarker[]>(() => {
    if (stepKey === 'items') return [];
    const markers: MapMarker[] = [];
    let sequence = 1;
    const hasDriverApproach = driverToPickupRoute.snapped && driverToPickupRoute.geometry.length >= 2;
    const avoidPoints = [
      ...(driverToPickupWaypoints ?? []),
      ...(deliveryWaypoints ?? []),
    ];
    const pushStep = (points: Coordinates[], label: string, color: string) => {
      const point = pointAlongPathWithClearance(points, avoidPoints, 0.5);
      if (!point) return;
      markers.push({
        id: `route-step-${sequence}`,
        lat: point.lat,
        lng: point.lng,
        type: 'route-step',
        badge: String(sequence),
        label: `${sequence}. ${label}`,
        color,
      });
      sequence += 1;
    };

    if (hasDriverApproach) {
      pushStep(driverToPickupRoute.geometry, 'Driver to pickup', ORDER_ACTIVE_ROUTE_COLOR);
    }

    if (deliveryRoute.snapped && deliveryRoute.geometry.length >= 2) {
      const legGeometries = getDrawableLegGeometries(deliveryRoute.geometry, deliveryRoute.legs, deliveryWaypoints);
      legGeometries.forEach((geometry, index) => {
        if (geometry.length < 2) return;
        const from = index === 0 ? 'Pickup' : `Stop ${index}`;
        const to = `Stop ${index + 1}`;
        const isCurrentDeliveryLeg = !hasDriverApproach && index === 0;
        pushStep(
          geometry,
          `${from} to ${to}`,
          isCurrentDeliveryLeg ? ORDER_ACTIVE_ROUTE_COLOR : ORDER_PLANNED_ROUTE_COLOR,
        );
      });
    }

    return markers;
  }, [
    stepKey,
    driverToPickupWaypoints,
    driverToPickupRoute.geometry,
    driverToPickupRoute.snapped,
    deliveryWaypoints,
    deliveryRoute.geometry,
    deliveryRoute.snapped,
    deliveryRoute.legs,
  ]);

  const mapMarkersWithRouteSteps = useMemo(
    () => [...mapMarkers, ...routeSequenceMarkers],
    [mapMarkers, routeSequenceMarkers],
  );

  // Camera framing: fit pickup + dropoff(s) on Customer/Route, plus the
  // active driver on Options / Review so the merchant can see the full leg
  // without panning. Step 1 (Items) keeps the default pickup-centred zoom
  // (a single pin). Pinning sessions take the camera over, so we skip
  // fitBounds then.
  // FIT_BOUNDS_MAX_KM is imported from ./advancedCreate/constants — see the
  // doc-comment there for why 5 000 km is the cap.

  const mapFitBounds = useMemo<Coordinates[] | undefined>(() => {
    if (mapSelectionTarget) return undefined;
    // Search / GPS picks override the auto-fit so the camera actually
    // flies to the picked point. Without this, fitBounds would re-snap
    // the view to the existing route the moment the prop updates.
    if (flyToOverride) return undefined;
    const points: Coordinates[] = [];
    if (collectionCoords) points.push(collectionCoords);
    // Fit all stops so the merchant sees the whole delivery shape.
    const stops = dropoffPreview;
    stops.forEach(({ coords }) => { if (coords) points.push(coords); });
    // Options / Review: include the selected driver so the merchant can
    // confirm pickup, customer, AND the active driver in one frame
    // without panning. We only include the SELECTED driver — not every
    // candidate in `assignmentDrivers` — because a roster spread across
    // multiple cities would force the camera to zoom out to a regional
    // view and obscure the actual leg shape. Other drivers still render
    // as visible pins; they just don't drive the camera.
    if ((stepKey === 'options' || stepKey === 'review') && driverCoords) {
      points.push(driverCoords);
    }
    if (points.length < 2) return undefined;
    // If any point pair is more than FIT_BOUNDS_MAX_KM apart, fitting
    // them frames an ocean / arctic empty area instead of either pin.
    // Skip so the camera falls back to mapCenter + mapZoom, which we
    // anchor on the most recent dropoff below.
    const farthest = points
      .slice(1)
      .reduce((max, p) => Math.max(max, haversineKm(points[0], p)), 0);
    if (farthest > FIT_BOUNDS_MAX_KM) return undefined;
    return points;
  }, [stepKey, mapSelectionTarget, flyToOverride, collectionCoords, dropoffPreview, driverCoords]);

  // The multi-stop optimizer (optimizerSummary + handleOptimizeStops + the
  // auto-optimize-once effect) lives in useOrderRoutePoints.

  // Driver supply heatmap was removed from the wizard — it added
  // visual noise on the Options step without giving merchants a clear
  // action. Kept the variable as `undefined` so the existing MapShell
  // prop wiring stays intact without changes to the JSX below.
  const heatmapPoints = undefined;

  /** Fallback camera anchor when fitBounds isn't in play (Items step
   *  with one pin, or fitBounds skipped because pickup + dropoff are
   *  too far apart to fit usefully). Prefer the most recently pinned
   *  dropoff — that's what the customer just chose and what they
   *  expect to see. Fall back to pickup, then driver, then world
   *  centroid, then a sensible default so the camera always lands on
   *  *something* meaningful rather than the middle of the ocean. */
  const mapCenter = useMemo(() => {
    if (flyToOverride) return flyToOverride;
    const lastDropoff = [...dropoffPreview].reverse().find((s) => s.coords)?.coords;
    if (lastDropoff) return lastDropoff;
    if (collectionCoords) return collectionCoords;
    if (driverCoords) return driverCoords;
    return getAverageCenter(mapMarkers) ?? DHAKA_CENTER;
  }, [flyToOverride, dropoffPreview, collectionCoords, driverCoords, mapMarkers]);
  const mapZoom = flyToOverride ? 15 : mapMarkers.length > 3 ? 10 : mapMarkers.length > 0 ? 12 : 8;

  // Headline distance/ETA = the DELIVERY leg only (pickup → all dropoffs).
  // The driver→pickup approach leg is deliberately excluded so this figure
  // equals the distance basis the delivery-fee quote + backend price on
  // (haversine pickup → dropoff) — folding the approach leg in would inflate
  // both the displayed price-preview distance and the distance-priced fee the
  // moment a driver is selected on Options/Review.
  // NOTE: this is a PRICING figure and no longer equals the post-creation
  // Orders-table / dispatcher Distance-ETA columns. Those show the combined
  // OPERATIONAL total (driver → pickup → dropoff before pickup, driver →
  // dropoff after) via useOrderRouteEta — a different, intentionally larger
  // metric. The approach leg is not lost here either: it renders as its own
  // row in `legSummary` below so the merchant still sees how far the driver
  // is from pickup.
  const routeDistanceKm = deliveryRoute.distanceKm || 0;
  /** True while the figure is a straight-line estimate (no road route). */
  const routeApproximate = routeDistanceKm > 0 && !deliveryRoute.snapped;
  // Free-flow ETA is what OSRM returns directly; the headline ETA shown to
  // the merchant in the route summary card and status bar uses the
  // traffic-adjusted figure so the dispatcher sees a realistic number.
  const routeEtaFreeFlow = Math.round(deliveryRoute.durationMin || 0);
  const routeEtaMinutes = Math.round(deliveryRoute.etaWithTrafficMin || 0);

  // Floating per-leg summary that mirrors the map's line palette: the current
  // leg gets a blue numbered chip, then a per-stop row for every drop-off
  // (Pickup -> Stop 1 -> Stop 2 -> Stop 3) so the merchant sees distance/ETA
  // for each hop, not just one collapsed total. Prefer the router's per-leg
  // road values when available; fall back to instant haversine shares while
  // the route is still resolving or degraded. Render delegates to the shared
  // `RouteSummaryCard` so Deliveries / Order Details / Track modal all paint
  // an identical card from the same building blocks.
  const legSummary = useMemo<React.ReactNode>(() => {
    const driverLegActive = driverToPickupRoute.distanceKm > 0;
    const deliveryLegActive = deliveryRoute.distanceKm > 0;
    if (!driverLegActive && !deliveryLegActive) return null;

    const legs: RouteSummaryLeg[] = [];
    let sequence = 1;
    if (driverLegActive) {
      legs.push({
        id: 'driver-leg',
        label: 'Driver → pickup',
        approach: true,
        distanceKm: driverToPickupRoute.distanceKm,
        durationMin: driverToPickupRoute.durationMin,
        trafficMin: driverToPickupRoute.etaWithTrafficMin,
        sequence: sequence++,
        color: ORDER_ACTIVE_ROUTE_COLOR,
        approximate: !driverToPickupRoute.snapped,
      });
    }
    if (collectionCoords && dropoffPreview.some((d) => d.coords)) {
      const stops = dropoffPreview.filter((d) => !!d.coords) as Array<{ point: AddressPoint; coords: Coordinates }>;
      const legHavKm = [haversineDistanceKm(collectionCoords, stops[0].coords)];
      for (let i = 1; i < stops.length; i++) {
        legHavKm.push(haversineDistanceKm(stops[i - 1].coords, stops[i].coords));
      }
      const routedLegs = deliveryRoute.snapped && deliveryRoute.legs.length >= stops.length
        ? deliveryRoute.legs
        : [];
      const havTotal = legHavKm.reduce((s, k) => s + k, 0) || 1;
      const splitMin = (mins: number, share: number) => Math.max(1, Math.round(mins * share));
      const leadLabel = (point: AddressPoint, idx: number): string => {
        const tag = typeof point.priority === 'number' ? ` · Priority ${point.priority}` : '';
        const who = point.fullName?.trim();
        return `${who ? `Stop ${idx + 1}: ${who}` : `Stop ${idx + 1}`}${tag}`;
      };
      stops.forEach((stop, i) => {
        const share = legHavKm[i] / havTotal;
        const routedLeg = routedLegs[i];
        const durationMin = routedLeg?.durationMin ?? splitMin(deliveryRoute.durationMin, share);
        const isCurrentDeliveryLeg = !driverLegActive && i === 0;
        legs.push({
          id: `stop-leg-${stop.point.id}`,
          label: i === 0 ? `Pickup → ${leadLabel(stop.point, i)}` : `${leadLabel(stops[i - 1].point, i - 1)} → ${leadLabel(stop.point, i)}`,
          // Per-leg road figure when present; otherwise this leg's share of the
          // route total (the same figure the Review step shows) so the card's
          // total never differs from Review. Only a leg with no route at all
          // falls back to its straight-line length, flagged approximate.
          distanceKm: routedLeg?.distanceKm
            ?? (deliveryRoute.snapped ? deliveryRoute.distanceKm * share : legHavKm[i]),
          approximate: !deliveryRoute.snapped,
          durationMin,
          // Real traffic ETA when the routed leg carries Google's
          // duration_in_traffic; else split the (already traffic-resolved)
          // total by this leg's distance share.
          trafficMin: routedLeg ? etaMinutesFor(routedLeg.durationMin, routedLeg.trafficAware) : splitMin(deliveryRoute.etaWithTrafficMin, share),
          sequence: sequence++,
          color: isCurrentDeliveryLeg ? ORDER_ACTIVE_ROUTE_COLOR : ORDER_PLANNED_ROUTE_COLOR,
        });
      });
    }
    if (legs.length === 0) return null;

    const routeLineWaiting =
      (driverLegActive && (!driverToPickupRoute.snapped || driverToPickupRoute.geometry.length < 2)) ||
      (deliveryLegActive && (!deliveryRoute.snapped || deliveryRoute.geometry.length < 2));
    const routeLineLoading =
      (driverLegActive && driverToPickupRoute.loading) ||
      (deliveryLegActive && deliveryRoute.loading);
    const note = routeLineWaiting
      ? {
          text: routeLineLoading ? 'Finding road route…' : 'Road route unavailable. Line hidden.',
          tone: routeLineLoading ? ('info' as const) : ('warn' as const),
        }
      : null;

    return <RouteSummaryCard legs={legs} note={note} />;
  }, [
    driverToPickupRoute.distanceKm,
    driverToPickupRoute.durationMin,
    driverToPickupRoute.etaWithTrafficMin,
    driverToPickupRoute.geometry.length,
    driverToPickupRoute.loading,
    driverToPickupRoute.snapped,
    deliveryRoute.distanceKm,
    deliveryRoute.durationMin,
    deliveryRoute.etaWithTrafficMin,
    deliveryRoute.geometry.length,
    deliveryRoute.legs,
    deliveryRoute.loading,
    deliveryRoute.snapped,
    collectionCoords,
    dropoffPreview,
  ]);

  // Called every time the user finishes panning/zooming during a pinning
  // session. Updates the live address shown inside the Confirm button.
  const handlePinDraftMove = useCallback((coords: Coordinates) => {
    setPinDraftCenter(coords);
    if (pinDraftBorrowedRef.current) {
      // Both map providers report a "move" when the camera merely settles on
      // the centre we handed it, so a borrowed start is only released once
      // the pin has actually travelled somewhere else. Until then there is
      // nothing to reverse-geocode: resolving the borrowed spot is exactly
      // what put the store's address in the bar.
      const start = pinSessionStartRef.current;
      if (start && !movedMeaningfully(start, coords)) return;
      pinDraftBorrowedRef.current = false;
      setPinDraftBorrowed(false);
    }
    const requestId = ++pinGeocodeRequestRef.current;
    setPinDraftLoading(true);
    void (async () => {
      try {
        const resolved = await reverseGeocodeCoordinates(coords);
        if (pinGeocodeRequestRef.current !== requestId) return;
        setPinDraftAddress(resolved || `Pinned location (${formatCoordinateLabel(coords)})`);
      } catch (error) {
        if (pinGeocodeRequestRef.current !== requestId) return;
        console.warn('Reverse geocode failed for pin draft', error);
        setPinDraftAddress(`Pinned location (${formatCoordinateLabel(coords)})`);
      } finally {
        if (pinGeocodeRequestRef.current === requestId) setPinDraftLoading(false);
      }
    })();
  }, []);

  const cancelPinSession = useCallback(() => {
    pinGeocodeRequestRef.current++;
    setMapSelectionTarget(null);
    setPinSessionStart(null);
    pinSessionStartRef.current = null;
    pinDraftBorrowedRef.current = false;
    setPinDraftBorrowed(false);
    setPinDraftCenter(null);
    setPinDraftAddress('');
    setPinDraftLoading(false);
  }, []);

  const confirmPinSession = useCallback(() => {
    if (!mapSelectionTarget || !pinDraftCenter) return;
    const target = mapSelectionTarget;
    const coords = pinDraftCenter;
    const resolvedAddress = pinDraftAddress.trim();
    const fallbackLabel = `Pinned ${target.type === 'pickup' ? 'pickup' : 'dropoff'} (${formatCoordinateLabel(coords)})`;

    if (target.type === 'pickup') {
      bumpPickupSyncRequest();
      setCollectionFrom((prev) => ({
        ...prev,
        coords,
        locationSource: 'map',
        address: resolvedAddress || prev.address.trim() || fallbackLabel,
      }));
      setPickupLocationSync({
        status: resolvedAddress ? 'success' : 'success',
        message: resolvedAddress ? 'Address filled from the map pin.' : 'Pin saved. Add the address details if needed.',
      });
    } else {
      const point = deliverTo[target.index];
      if (point) {
        bumpDropoffSyncRequest(point.id);
        updateDropoffById(point.id, (prev) => ({
          ...prev,
          coords,
          locationSource: 'map',
          address: resolvedAddress || prev.address.trim() || fallbackLabel,
        }));
        setDropoffLocationSyncState(point.id, {
          status: 'success',
          message: resolvedAddress ? 'Address filled from the map pin.' : 'Pin saved. Add the address details if needed.',
        });
      }
    }

    cancelPinSession();
  }, [mapSelectionTarget, pinDraftCenter, pinDraftAddress, deliverTo, cancelPinSession]);

  // Unified handler for "user wants the map / pin to go to this lat/lng."
  // Search-on-map and the GPS button both feed this. When a pin session is
  // active the pick lands inside the active draft (and bumps
  // `pinSessionStart` so the camera flies to it — `pinSelection.locked`
  // controls the MapShell center). Outside a pin session it sets a
  // short-lived flyToOverride that recenters the camera without disturbing
  // the wizard's auto-fit logic.
  const handleMapFlyToPick = useCallback(
    (point: { lat: number; lng: number }) => {
      const target: Coordinates = { lat: point.lat, lng: point.lng };
      if (mapSelectionTarget) {
        // A searched or GPS-picked place is the merchant's own choice.
        beginPinSession(target, false);
        setPinDraftCenter(target);
        handlePinDraftMove(target);
        return;
      }
      setFlyToOverride(target);
      if (flyToTimerRef.current) window.clearTimeout(flyToTimerRef.current);
      // 12 s window: long enough to look around / start a pin session at the
      // location, short enough that the auto-fit resumes on the next step
      // change without the merchant feeling stuck on the wrong viewport.
      flyToTimerRef.current = window.setTimeout(() => setFlyToOverride(null), 12000);
    },
    [mapSelectionTarget, handlePinDraftMove],
  );

  // Cleanup the flyToOverride timer on unmount so unmounting mid-fly
  // doesn't leak a setTimeout. Wizard remounts also start clean.
  useEffect(() => {
    return () => {
      if (flyToTimerRef.current) window.clearTimeout(flyToTimerRef.current);
    };
  }, []);

  const startMapSelection = (target: MapSelectionTarget) => {
    setShowMap(true);
    if (stepIndex !== ROUTE_STEP_INDEX) setStepIndex(ROUTE_STEP_INDEX);

    // Resolve the merchant's default warehouse coords (or address-only) so
    // the pin starts near where they actually ship from. Picks the row
    // flagged `isDefault`, falling back to the first active warehouse —
    // mirrors the load-on-mount logic that pre-fills the pickup form.
    const defaultWarehouse = tenantLocations.find((l) => l.isDefault) ?? tenantLocations[0];
    const warehouseCoords: Coordinates | null = toUsablePoint(defaultWarehouse?.latitude, defaultWarehouse?.longitude);
    const warehouseAddress = (defaultWarehouse?.address || '').trim();

    // Pick the most useful starting center for the pin. We deliberately
    // prefer the warehouse over the live `mapCenter` so a fresh dropoff
    // never opens halfway across the world from where the merchant ships
    // (the bug was: with no pickup coords saved, the fallback chain hit
    // mapCenter → DHAKA_CENTER and dropped the pin in Bangladesh).
    //   • Pickup target → existing pickup coords > warehouse coords > another stop's coords > mapCenter > default
    //   • Dropoff target → this stop's coords > pickup coords > warehouse coords > another stop's coords > mapCenter > default
    let initialCenter: Coordinates;
    let typedAddress = '';
    let warehouseFallbackUsed = false;
    if (target.type === 'pickup') {
      initialCenter = collectionFrom.coords
        ?? warehouseCoords
        ?? deliverTo.find((d) => d.coords)?.coords
        ?? mapCenter
        ?? DHAKA_CENTER;
      typedAddress = collectionFrom.address || '';
      warehouseFallbackUsed = !collectionFrom.coords && !!warehouseCoords;
    } else {
      const dropPoint = deliverTo[target.index];
      initialCenter = dropPoint?.coords
        ?? collectionFrom.coords
        ?? warehouseCoords
        ?? deliverTo.find((d) => d.coords)?.coords
        ?? mapCenter
        ?? DHAKA_CENTER;
      typedAddress = dropPoint?.address || '';
      warehouseFallbackUsed = !dropPoint?.coords && !collectionFrom.coords && !!warehouseCoords;
    }

    // Forward-geocode fallback. Two cases land here:
    //   1. The merchant typed an address into this point but never
    //      confirmed coords — use that.
    //   2. Neither this point nor the pickup has coords AND the
    //      warehouse has no lat/lng either (address-only Settings row)
    //      — geocode the warehouse address so the pin still opens near
    //      where they ship from instead of dropping into Bangladesh.
    const pointAlreadyHasCoords = target.type === 'pickup'
      ? !!collectionFrom.coords
      : !!deliverTo[target.index]?.coords;
    const seedAddress = (() => {
      if (pointAlreadyHasCoords || warehouseFallbackUsed) return typedAddress.trim();
      // No coords anywhere yet — fall back to the warehouse address so
      // the pin opens near the warehouse on first use.
      if (typedAddress.trim()) return typedAddress.trim();
      if (warehouseAddress) return warehouseAddress;
      return '';
    })();
    // The start is this point's OWN place only when it has coords or a
    // typed address to geocode. Anything else — the pickup, the warehouse,
    // another stop, the map's last position — is borrowed, and stays
    // unconfirmable until the merchant moves the pin.
    // For the PICKUP the warehouse is not borrowed — it is where the merchant
    // ships from, so opening on it and confirming is exactly right.
    const ownPlace = pointAlreadyHasCoords
      || typedAddress.trim().length > 0
      || (target.type === 'pickup' && (warehouseFallbackUsed || (!!warehouseAddress && !collectionFrom.coords)));

    const requestId = ++pinGeocodeRequestRef.current;
    beginPinSession(initialCenter, !ownPlace);
    setPinDraftCenter(initialCenter);
    setPinDraftAddress('');
    setPinDraftLoading(ownPlace);
    setMapSelectionTarget(target);
    // Kick off the first reverse-geocode so the Confirm button shows an
    // address right away rather than the lat/lng fallback. (A borrowed
    // start is skipped inside — nothing to show for it yet.)
    handlePinDraftMove(initialCenter);

    if (seedAddress && !warehouseFallbackUsed) {
      void (async () => {
        try {
          const result = await geocodeAddress(seedAddress);
          if (pinGeocodeRequestRef.current !== requestId || !result) return;
          const point = { lat: result.lat, lng: result.lng };
          // Geocoding the merchant's typed address is their own place, and so
          // is the warehouse address for a PICKUP pin; the warehouse address
          // stood in for a drop-off is borrowed.
          beginPinSession(point, !typedAddress.trim() && target.type !== 'pickup');
          setPinDraftCenter(point);
          handlePinDraftMove(point);
        } catch {
          /* keep the fallback center; the pin still works */
        }
      })();
    }
  };

  return {
    showMap, setShowMap,
    mapFullscreen, setMapFullscreen,
    pinSessionStart, pinDraftCenter, pinDraftAddress, pinDraftLoading, pinDraftBorrowed,
    handlePinDraftMove, confirmPinSession, cancelPinSession,
    startMapSelection, handleMapFlyToPick,
    mapMarkersWithRouteSteps, mapRoutes, mapPolygons, legSummary, mapFitBounds,
    pickupOutOfZone, dropoffOutOfZone, totalOutOfZone,
    mapCenter, mapZoom,
    routeDistanceKm, routeApproximate, routeEtaFreeFlow, routeEtaMinutes,
    heatmapPoints,
  };
}
