/**
 * DeliveryMap — the single shared map component for an order/delivery's
 * lifecycle. Used by the Orders → Track modal, the Deliveries page right
 * panel, and OrderDetailModal so every surface renders the same pins,
 * route legs, status bar, and ended-state overlays for a given status.
 *
 * Data flow: caller owns the order data and supplies coords + status. The
 * component fetches OSRM road geometry for whichever legs are visible,
 * builds the marker list per status (warehouse pin dims after pickup,
 * driver pin dims on failed, etc.), and renders the centered overlay for
 * delivered / failed / cancelled states. The bottom dark Stops · Distance ·
 * ETA · driver chip stays consistent everywhere.
 *
 * Status → visual mapping:
 *   pending     warehouse + customer pins, dashed gray preview line
 *   assigned    driver + warehouse + customer; blue solid driver→warehouse,
 *               gray solid warehouse→customer
 *   picked_up   driver + customer + dimmed warehouse; blue solid
 *               driver→customer
 *   in_transit  same as picked_up; status label shows "LIVE · X min"
 *   delivered   no pins, no lines, dimmed map + centered checkmark overlay
 *   failed      dimmed driver pin at last known + centered X overlay
 *   cancelled   same chrome as failed with different copy
 */

import React, { useMemo } from 'react';
import OrderMapPanel from './OrderMapPanel';
import MapShell from './MapShell';
import RouteSummaryCard, { type RouteSummaryLeg } from './RouteSummaryCard';
import type { MapMarker, MapRoute, MapProviderSlug } from './MapContainer';
import { useOrderRoute, useRoute, type OrderRouteStatus, type UseRouteState, type WalkingSegment } from '../../utils/useRoute';
import { etaMinutesFor, haversineDistanceKm, haversineTotalKm, type Coordinates } from '../../services/routing';
import type { DriverVehicleType } from '../../services/drivers';
import { ROUTE_GRADIENTS } from '../../utils/routeGradient';
import { ROUTE_COLORS } from './MapPins';
import { formatRouteDuration, IMPLAUSIBLE_ROUTE_KM } from '../../utils/formatRouteSummary';
import { pointAlongPathWithClearance } from '../../utils/routeStep';

export type DeliveryMapStatus =
  | 'pending'
  | 'assigned'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'failed'
  | 'cancelled'
  | null;

/**
 * Who's looking at the map. Pins / lines / status logic stay identical
 * across roles — only the overlay copy and CTAs change so each audience
 * sees text written for them and only the actions they're allowed to take.
 *
 *   merchant: full operational view, "Reassign driver" CTA on failed
 *   customer: friendly copy ("Driver heading to collect your order"),
 *             no internal/operational actions
 *   driver:   driver-first copy ("Navigate to pickup") + an "Open in
 *             Maps" CTA so the driver can hand off to their phone's
 *             native turn-by-turn app
 */
export type DeliveryMapViewerRole = 'merchant' | 'customer' | 'driver';

export interface DeliveryMapPoint {
  lat: number;
  lng: number;
  name?: string;
  address?: string;
  avatar?: string | null;
  /** True once a driver has completed this stop. The map renders
   *  completed stops with a green ✓ pin and treats the next
   *  not-yet-completed stop as the active leg. Defaults to false. */
  isCompleted?: boolean;
}

export interface DeliveryMapDriver extends DeliveryMapPoint {
  vehicleType?: DriverVehicleType | null;
  heading?: number | null;
  driverStatus?: string | null;
  /** True when lat/lng come from a real GPS ping. False when the driver
   *  hasn't pinged yet and the pin is showing the stored home location
   *  as a fallback — the marker tooltip surfaces this so the merchant
   *  understands the pin isn't tracking the driver in real time yet. */
  isLive?: boolean;
}

export interface DeliveryMapProps {
  /** Stable identifier for the order/delivery the map represents.
   *  When supplied, the component routes its OSRM lookups through
   *  `useOrderRoute` — keyed on `${orderId}:${leg}:${status}` rather
   *  than on the waypoint coords — so the dispatch view's 3-second
   *  driver-position poller stops re-fetching the polyline on every
   *  tick. Omitted callers (the wizard, the pin preview, anything
   *  that doesn't have an order yet) fall back to the legacy
   *  waypoint-keyed `useRoute()` path. */
  orderId?: string | null;
  orderStatus: DeliveryMapStatus;
  warehouseLocation?: DeliveryMapPoint | null;
  customerLocation?: DeliveryMapPoint | null;
  driverLocation?: DeliveryMapDriver | null;
  /** Multi-stop list. Falls back to `[customerLocation]` when omitted. */
  stops?: DeliveryMapPoint[];
  /** Server-provided road distance in km. When omitted, summed from OSRM legs. */
  distanceKm?: number | null;
  /** Server-provided ETA in minutes. When omitted, summed from OSRM legs. */
  etaMinutes?: number | null;
  /** Header title. Defaults to "Live tracking". */
  title?: string;
  /** Hide the fullscreen toggle (e.g. inside a track modal). */
  disableFullscreen?: boolean;
  /** Hide the OrderMapPanel blue header entirely. Use when the parent
   *  already paints its own header chrome and we don't want to stack
   *  two title bars (e.g. OrderDetailModal's fullscreen overlay
   *  shows the order number + close button up top). */
  hideHeader?: boolean;
  /** Hide the floating layer-toggle panel inside the map. */
  hideLayerToggle?: boolean;
  /** Show Google's live traffic overlay (Google provider only). */
  showTraffic?: boolean;
  /** Proof-of-delivery URL. When set + status delivered, the success overlay
   *  shows a "View proof of delivery" button. */
  proofOfDeliveryUrl?: string | null;
  onViewPod?: () => void;
  /** Free-text reason shown inside the failed overlay. */
  failureReason?: string | null;
  onReassignDriver?: () => void;
  /** Caption inside the delivered overlay (e.g. customer name). */
  customerName?: string;
  /** Caption inside the delivered overlay (e.g. "Today 14:32"). */
  deliveredAt?: string;
  /** Audience for the map. Drives overlay copy + which CTA buttons render.
   *  Defaults to "merchant" so the existing merchant call sites need no
   *  changes. Pin/line/status logic is the same for every role. */
  viewerRole?: DeliveryMapViewerRole;
  /** Explicit map provider override. When omitted, MapShell falls back to
   *  the merchant's hydrated preference (`useMerchantMapProvider()`). Set this
   *  on surfaces that can't hydrate the shared store — e.g. the unauthenticated
   *  public tracking page, which reads the tenant provider from its payload and
   *  passes it here so the public map matches what the merchant configured
   *  without writing the cross-tenant localStorage key. */
  provider?: MapProviderSlug;
  /** Driver-only: invoked when the driver taps "Open in Maps" to hand off
   *  navigation to the device's native maps app. Receives the next
   *  destination based on status (warehouse pre-pickup, customer after). */
  onOpenInMaps?: (destination: { lat: number; lng: number; label: string }) => void;
  /** Compact mode — drops the blue header / LIVE pill / fullscreen toggle
   *  so the component can render inside dense panels like the Settings →
   *  Locations tile. Status-based pin/route logic still applies, so a
   *  preview with `orderStatus={null}` + only `warehouseLocation` shows
   *  exactly the same warehouse pin every other surface uses. */
  compact?: boolean;
  /** Service-area / coverage polygons. Forwarded straight through so any
   *  live-tracking surface can show the same coverage overlay the
   *  Add-Order wizard uses for out-of-zone validation. */
  polygons?: import('./MapContainer').MapPolygon[];
  /** Driver-supply heatmap points. Used by the Deliveries dispatch view
   *  to show online-driver density behind the active route lines.
   *  Tracking surfaces typically leave this null. */
  heatmapPoints?: Array<{ lat: number; lng: number; weight?: number }>;
  /** Show the GPS recenter button (bottom-right). Useful for the
   *  Deliveries dispatcher and the driver app where the operator
   *  often wants to recenter on themselves. */
  myLocation?: boolean | { onPick: (point: { lat: number; lng: number }) => void };
  /** Floating search-on-map chip. Forwarded to MapShell. Tracking
   *  surfaces typically leave this null since the order is locked. */
  searchBar?: import('./MapShell').MapShellSearchBar | null;
  /** Drive the camera to a specific point (street-level), overriding the
   *  default fit-to-all framing. Bump `nonce` to re-focus on every request
   *  (e.g. the driver's "Navigate to pickup" button) even if the point is
   *  unchanged. Null = default framing. */
  cameraFocus?: { lat: number; lng: number; nonce: number } | null;
  /** Driver-only: frame the WHOLE active route (driver→pickup, or
   *  driver→customer after pickup) by fitting these points in view, instead
   *  of zooming to a single pin. Takes precedence over `cameraFocus` and the
   *  default `fitBounds`. Bump `nonce` to re-frame on every "Navigate" tap. */
  frameBounds?: { points: Array<{ lat: number; lng: number }>; nonce: number } | null;
  /** Driver-only: invoked when the on-map "Navigate to pickup/customer" pill
   *  is tapped. When supplied it takes precedence over `onOpenInMaps` so the
   *  click focuses the in-app map instead of opening an external maps tab. */
  onFocusNextStop?: () => void;
}

// Same palette the Add-Order wizard uses, so every map surface in the
// app draws routes in the same colours and the user's "follow the
// add new order" rule holds visually as well as logically.
//
//   • Active leg ("driver → pickup" while assigned, "driver → customer"
//     once picked up) uses solid brand blue (`ROUTE_COLOR_ACTIVE`) —
//     the same `#2548AB` Add Order paints. Earlier this was a gradient
//     ending at sky blue which read as a different colour next to the
//     create-order map; the merchant flagged the inconsistency and we
//     now use a flat colour everywhere.
//   • Upcoming leg (warehouse → customer while still `assigned`) uses
//     the muted slate `ROUTE_COLOR_PLANNED` so the active driver leg
//     pops and the merchant can see at a glance which segment runs
//     first.
//   • Pre-pickup preview line (`pending` status, no driver yet) stays
//     the same muted slate, dashed.
const ROUTE_COLOR_PLANNED = ROUTE_COLORS.planned;  // slate-400 — single source shared with Add Order + driver pane
const ROUTE_COLOR_ACTIVE = ROUTE_GRADIENTS.pickupToDropoff.to;   // = '#2548AB' brand blue, matches Add Order's ORDER_ACTIVE_ROUTE_COLOR
const FALLBACK_CENTER = { lat: 40.7128, lng: -74.0060 };
// Mirrors useRoute's MAX_ROAD_ROUTE_KM gate — beyond this straight-line span
// no provider returns drivable geometry. We use it to decide whether the
// post-pickup leg can safely start at the driver's position (the desired
// origin) or must fall back to the warehouse so *some* line still draws.
const MAX_ROUTABLE_KM = 1500;

/**
 * Stitch any short off-road walking segments into the road geometry so
 * the leg renders as a single continuous line of one colour. Matches the
 * approach used by DeliveriesView — dashed dotted tails over a
 * traffic-tinted basemap read as a different colour to the solid road
 * line, which we don't want.
 */
function stitchPoints(geometry: Coordinates[], walkingSegments: WalkingSegment[]): Coordinates[] {
  if (geometry.length === 0) return [];
  const first = geometry[0];
  const last = geometry[geometry.length - 1];
  const eq = (a: Coordinates, b: Coordinates) => Math.abs(a.lat - b.lat) < 1e-6 && Math.abs(a.lng - b.lng) < 1e-6;
  const head = walkingSegments.find((s) => eq(s.to, first));
  const tail = walkingSegments.find((s) => eq(s.from, last));
  const points: Coordinates[] = [];
  if (head) points.push(head.from);
  points.push(...geometry);
  if (tail) points.push(tail.to);
  return points;
}

/**
 * Header pill text. Same status enum drives all three roles, but the
 * audience-appropriate phrasing changes — a customer should never see
 * "EN ROUTE TO PICKUP" (operations jargon they don't have context for);
 * a driver wants the verb form ("Navigate to pickup"); a merchant wants
 * the dispatch-board readout.
 */
function describeStatus(
  status: DeliveryMapStatus,
  etaMin: number | null,
  viewerRole: DeliveryMapViewerRole,
): string {
  if (viewerRole === 'customer') {
    switch (status) {
      case 'pending': return 'Preparing';
      case 'assigned': return 'Driver on the way';
      case 'picked_up': return 'On the way';
      case 'in_transit': return etaMin && etaMin > 0 ? `On the way · ${formatRouteDuration(etaMin)}` : 'On the way';
      case 'delivered': return 'Delivered';
      case 'failed': return 'Unsuccessful';
      case 'cancelled': return 'Cancelled';
      default: return 'Tracking';
    }
  }
  if (viewerRole === 'driver') {
    switch (status) {
      case 'pending': return 'Awaiting assignment';
      case 'assigned': return etaMin && etaMin > 0 ? `To pickup · ${formatRouteDuration(etaMin)}` : 'Navigate to pickup';
      case 'picked_up': return 'Navigate to customer';
      case 'in_transit': return etaMin && etaMin > 0 ? `To customer · ${formatRouteDuration(etaMin)}` : 'To customer';
      case 'delivered': return 'Complete';
      case 'failed': return 'Failed';
      case 'cancelled': return 'Cancelled';
      default: return 'Live';
    }
  }
  // Merchant — operations-board phrasing. Spec calls for explicit
  // "Driver assigned · ETA X min" / "En route · ETA X min" wording so the
  // header reads as a status + ETA pair instead of the older single-word
  // pickup / live labels.
  switch (status) {
    case 'pending': return 'Awaiting driver';
    case 'assigned': return etaMin && etaMin > 0 ? `Driver assigned · ETA ${formatRouteDuration(etaMin)}` : 'Driver assigned';
    case 'picked_up': return etaMin && etaMin > 0 ? `En route · ETA ${formatRouteDuration(etaMin)}` : 'En route';
    case 'in_transit': return etaMin && etaMin > 0 ? `En route · ETA ${formatRouteDuration(etaMin)}` : 'En route';
    case 'delivered': return 'Delivered';
    case 'failed': return 'Failed';
    case 'cancelled': return 'Cancelled';
    default: return 'Live';
  }
}

const VEHICLE_LABELS: Record<DriverVehicleType, string> = {
  bicycle: 'Bicycle',
  bike: 'Motorbike',
  car: 'Car',
  van: 'Van',
  truck: 'Truck',
};

const DeliveryMap: React.FC<DeliveryMapProps> = (props) => {
  const {
    orderId,
    orderStatus,
    warehouseLocation, customerLocation, driverLocation, stops,
    distanceKm: distanceKmProp, etaMinutes: etaMinutesProp,
    title = 'Live tracking',
    disableFullscreen, hideHeader, hideLayerToggle, showTraffic,
    proofOfDeliveryUrl, onViewPod,
    failureReason, onReassignDriver,
    customerName, deliveredAt,
    viewerRole = 'merchant',
    provider,
    compact = false,
    polygons,
    heatmapPoints,
    myLocation = false,
    searchBar = null,
    cameraFocus = null,
    frameBounds = null,
  } = props;

  // Effective stop set. Treat customerLocation as the single dropoff when
  // the parent doesn't pass an explicit stops array.
  const dropoffs = useMemo<DeliveryMapPoint[]>(() => {
    if (stops && stops.length > 0) return stops;
    return customerLocation ? [customerLocation] : [];
  }, [stops, customerLocation]);
  const finalDropoff = dropoffs.length > 0 ? dropoffs[dropoffs.length - 1] : null;
  // Stops still to deliver (skip already-completed). The first one is
  // the *active* stop — its leg is drawn blue, every leg after it is
  // drawn gray (upcoming). When all are completed we fall through to
  // the delivered overlay just like a single-stop order.
  const remainingDropoffs = useMemo(
    () => dropoffs.filter((s) => !s.isCompleted),
    [dropoffs],
  );
  const remainingCount = remainingDropoffs.length;
  const allStopsComplete = dropoffs.length > 0 && remainingCount === 0;
  const activeDropoff = remainingDropoffs[0] ?? null;
  const isMultiStop = dropoffs.length >= 2;

  const isPickedUp = orderStatus === 'picked_up' || orderStatus === 'in_transit';
  const isEnded = orderStatus === 'delivered' || orderStatus === 'failed' || orderStatus === 'cancelled';
  const isFailedLike = orderStatus === 'failed' || orderStatus === 'cancelled';
  const showDriverWarehouseLeg =
    orderStatus === 'assigned' && driverLocation != null && warehouseLocation != null;

  // ─── Route resolution ─────────────────────────────────────────────
  //
  // Two routing paths share this block, picked by whether the caller
  // passed an `orderId`:
  //
  //   • Order-scoped path (preferred, used by every dispatch surface
  //     that has a real order id): `useOrderRoute` keys its cache on
  //     `${orderId}:${leg}:${status}`, so the dispatch view's 3 s
  //     driver poller stops re-hitting OSRM on every GPS twitch. The
  //     polyline only refreshes on status transitions (or the rare
  //     deviation-watchdog trigger). This is the Phase 1 cost fix.
  //
  //   • Legacy waypoint-keyed path: `useRoute` keeps working for
  //     preview surfaces that have no order yet (PinPickerModal
  //     preview, Add-Order wizard call sites that route through this
  //     component). Same RouteResult shape; downstream rendering is
  //     identical.
  //
  // Both hooks fire on every render (Rules of Hooks), but the inactive
  // path is fed `null` waypoints / a null orderId so it short-circuits
  // before any network call. Net effect: at most one OSRM request per
  // leg per status transition, regardless of which path is active.
  const hasOrderId = typeof orderId === 'string' && orderId.length > 0;
  const orderRouteStatus: OrderRouteStatus | null = useMemo(() => {
    if (!orderStatus) return null;
    // DeliveryMapStatus and OrderRouteStatus are aligned, but TS won't
    // assume that without a runtime narrow.
    switch (orderStatus) {
      case 'pending':
      case 'assigned':
      case 'picked_up':
      case 'in_transit':
      case 'delivered':
      case 'failed':
      case 'cancelled':
        return orderStatus;
      default:
        return null;
    }
  }, [orderStatus]);

  const orderHookStatus: OrderRouteStatus = orderRouteStatus ?? 'pending';
  const orderHookId = hasOrderId && orderRouteStatus ? orderId! : null;
  const driverPositionForHook = useMemo<Coordinates | null>(
    () => (driverLocation ? { lat: driverLocation.lat, lng: driverLocation.lng } : null),
    [driverLocation?.lat, driverLocation?.lng],
  );
  const warehouseCoordForHook = useMemo<Coordinates | null>(
    () => (warehouseLocation ? { lat: warehouseLocation.lat, lng: warehouseLocation.lng } : null),
    [warehouseLocation?.lat, warehouseLocation?.lng],
  );
  const dropoffCoordForHook = useMemo<Coordinates | null>(
    () => (finalDropoff ? { lat: finalDropoff.lat, lng: finalDropoff.lng } : null),
    [finalDropoff?.lat, finalDropoff?.lng],
  );
  // Remaining (not-yet-completed) stops as bare coords, handed to the
  // order-scoped delivery hook so the line routes through every remaining stop
  // (multi-stop) and, critically, ENDS at the last REMAINING stop rather than
  // the original final stop — which may already be completed on an out-of-order
  // delivery. Supplied whenever ≥1 stop remains; the hook only falls back to
  // the single `dropoff` coord when none remain. Single-stop is unchanged: the
  // cache-key `destinationsSig` suffix only applies for >1 destination, so a
  // one-element list keys identically to the pre-multistop behaviour. Keyed on
  // a rounded signature so the memo is stable across driver re-renders (stops
  // are fixed addresses, not GPS).
  const remainingDropoffsSig = remainingDropoffs.map((s) => `${s.lat},${s.lng}`).join('|');
  const dropoffsForHook = useMemo<Array<Coordinates> | null>(
    () =>
      remainingDropoffs.length >= 1
        ? remainingDropoffs.map((s) => ({ lat: s.lat, lng: s.lng }))
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [remainingDropoffsSig],
  );

  // Driver → warehouse leg via the order-scoped hook (preferred). The
  // hook itself gates on (leg === 'driver' && status === 'assigned'),
  // so it returns the empty state for every other status.
  const driverLegOrder = useOrderRoute({
    orderId: orderHookId,
    leg: 'driver',
    status: orderHookStatus,
    warehouse: warehouseCoordForHook,
    dropoff: dropoffCoordForHook,
    driverPosition: driverPositionForHook,
  });

  // Delivery leg via the order-scoped hook — warehouse → customer for
  // the entire pending/assigned/picked_up/in_transit window. Origin
  // intentionally stays the warehouse post-pickup so the polyline
  // survives every driver-position poll; the driver marker tweens
  // along it via the LeafletMap/GoogleMap 800 ms tween (out of scope
  // for this hook).
  const deliveryLegOrder = useOrderRoute({
    orderId: orderHookId,
    leg: 'delivery',
    status: orderHookStatus,
    warehouse: warehouseCoordForHook,
    dropoff: dropoffCoordForHook,
    dropoffs: dropoffsForHook,
    driverPosition: driverPositionForHook,
  });

  // ─── Legacy path: waypoint-keyed `useRoute` ───────────────────────
  //
  // Only active when the caller did NOT pass an `orderId` (preview
  // surfaces / the Add-Order wizard). Both paths now route the delivery
  // leg through every remaining stop — the order-scoped hook takes the
  // full `dropoffs` array (see `dropoffsForHook` above), so a multi-stop
  // line connects all stops on dispatch surfaces too, not just the ones
  // on the legacy path.
  const driverLegWaypoints = useMemo<Coordinates[] | null>(() => {
    if (hasOrderId) return null;
    if (!showDriverWarehouseLeg || !driverLocation || !warehouseLocation) return null;
    return [
      { lat: driverLocation.lat, lng: driverLocation.lng },
      { lat: warehouseLocation.lat, lng: warehouseLocation.lng },
    ];
  }, [hasOrderId, showDriverWarehouseLeg, driverLocation?.lat, driverLocation?.lng, warehouseLocation?.lat, warehouseLocation?.lng]);
  const driverLegLegacy = useRoute(driverLegWaypoints);

  const deliveryLegWaypoints = useMemo<Coordinates[] | null>(() => {
    if (hasOrderId) return null;
    if (isEnded || !finalDropoff) return null;
    const dropoffCoords = dropoffs.map(({ lat, lng }) => ({ lat, lng }));
    // After pickup the active leg must START AT THE DRIVER so the line stays
    // attached to the driver marker — the dispatcher reads it as "the driver
    // is carrying the parcel from here to the customer". We anchor at the
    // driver's CURRENT position (live GPS *or* the home/roster fallback, which
    // in production is a real in-region address that snaps), as long as the
    // driver→customer span is short enough for the road router to return
    // geometry. Only when there's no driver position at all, or it's so far it
    // would never snap (bad cross-continent test data), do we fall back to the
    // warehouse origin so *some* line still draws.
    if (isPickedUp && driverLocation) {
      const driverOrigin = { lat: driverLocation.lat, lng: driverLocation.lng };
      const fromDriver = [driverOrigin, ...dropoffCoords];
      if (haversineTotalKm(fromDriver) <= MAX_ROUTABLE_KM) {
        return fromDriver;
      }
    }
    if (warehouseLocation) {
      return [
        { lat: warehouseLocation.lat, lng: warehouseLocation.lng },
        ...dropoffCoords,
      ];
    }
    // No warehouse anchor available — still start from the driver if we have
    // one, so the line at least originates at the marker (it draws once the
    // span is routable).
    if (isPickedUp && driverLocation) {
      return [{ lat: driverLocation.lat, lng: driverLocation.lng }, ...dropoffCoords];
    }
    return null;
  }, [hasOrderId, isEnded, isPickedUp, driverLocation?.lat, driverLocation?.lng, warehouseLocation?.lat, warehouseLocation?.lng, dropoffs, finalDropoff?.lat, finalDropoff?.lng]);
  const deliveryLegLegacy = useRoute(deliveryLegWaypoints);

  // Pick whichever path is active. Rest of the component sees the
  // same `UseRouteState` shape either way.
  const driverLeg: UseRouteState = hasOrderId ? driverLegOrder : driverLegLegacy;
  const deliveryLeg: UseRouteState = hasOrderId ? deliveryLegOrder : deliveryLegLegacy;

  // ── Markers ──────────────────────────────────────────────────────────
  const markers = useMemo<MapMarker[]>(() => {
    const out: MapMarker[] = [];

    if (!isEnded) {
      // Warehouse pin: stays for the whole run — dimmed once the parcel is
      // collected so the active leg still reads driver → customer while the
      // origin stays visible ("the tracking is not showing pickup" was the
      // exact merchant complaint when the pin vanished mid-run). Caption
      // mirrors the Add-Order convention (`Pickup · {brand}`) so the
      // merchant sees one consistent label across every surface.
      if (warehouseLocation) {
        const pickupName = warehouseLocation.name?.trim();
        out.push({
          id: 'pickup',
          lat: warehouseLocation.lat,
          lng: warehouseLocation.lng,
          label: warehouseLocation.name,
          caption: pickupName ? `Pickup · ${pickupName}` : 'Pickup',
          type: 'pickup',
          avatar: warehouseLocation.avatar ?? undefined,
          dimmed: isPickedUp,
        });
      }
      // Customer pin(s) — numbered for multi-stop, "E" for single stop.
      // Caption mirrors the Add-Order convention (`Drop off · {name}` for
      // single stop, `Drop off N · {name}` for multi-stop).
      dropoffs.forEach((stop, i) => {
        const recipient = stop.name?.trim();
        const captionPrefix = dropoffs.length > 1 ? `Drop off ${i + 1}` : 'Drop off';
        const caption = recipient ? `${captionPrefix} · ${recipient}` : captionPrefix;
        out.push({
          id: `dropoff-${i}`,
          lat: stop.lat,
          lng: stop.lng,
          label: stop.name ?? (dropoffs.length > 1 ? String(i + 1) : 'E'),
          caption,
          type: 'dropoff',
          avatar: stop.avatar ?? undefined,
        });
      });
    }

    // Driver pin: visible whenever there's a position EXCEPT delivered
    // (job done — no driver context). On failed/cancelled the pin renders
    // dimmed at the last known location so the merchant can investigate.
    //
    // The driver's photo shows on every role's map whenever an avatar URL
    // is available — driverPinHtml keeps the vehicle type visible as a
    // small badge on the pin, and falls back to the full-size vehicle
    // icon when no photo exists. One pin design across merchant, driver,
    // and customer surfaces.
    if (driverLocation && orderStatus !== 'delivered') {
      // Home-location fallback (no live GPS) used to render the pin
      // dimmed at 0.55 opacity, which read as "broken / disabled" to
      // merchants on the Deliveries board even for picked-up orders
      // mid-route. We now keep the pin fully opaque and surface the
      // "showing home location" detail in the marker label only — the
      // tooltip explains the data freshness without making the pin
      // look like a UI defect.
      const isHomeFallback = driverLocation.isLive === false;
      const baseLabel = driverLocation.name ?? 'Driver';
      const label = isHomeFallback
        ? `${baseLabel} - live location unavailable, showing home location`
        : baseLabel;
      // Caption mirrors Add-Order: `Rider · {name}` so every map surface
      // labels the driver pin the same way.
      const driverDisplayName = driverLocation.name?.trim();
      out.push({
        id: 'driver',
        lat: driverLocation.lat,
        lng: driverLocation.lng,
        label,
        caption: driverDisplayName ? `Rider · ${driverDisplayName}` : 'Rider',
        type: 'driver',
        vehicleType: driverLocation.vehicleType ?? null,
        heading: driverLocation.heading ?? undefined,
        avatar: driverLocation.avatar ?? undefined,
        driverStatus: driverLocation.driverStatus ?? undefined,
        // Only the failed/cancelled overlay still dims the pin; that's
        // the deliberate "this is where it ended" visual cue.
        dimmed: isFailedLike,
      });
    }

    return out;
  }, [orderStatus, isEnded, isPickedUp, isFailedLike, warehouseLocation, dropoffs, driverLocation]);

  // ── Routes ───────────────────────────────────────────────────────────
  const routes = useMemo<MapRoute[]>(() => {
    if (isEnded) return [];
    const out: MapRoute[] = [];

    // Each branch only renders the road-snapped polyline returned by
    // OSRM / Google Directions. If the routing engine hasn't responded
    // yet, or returned an empty result (cross-continent test data,
    // unreachable region, network failure), we render no line at all —
    // a pin-to-pin straight segment would be misleading (looks like
    // the route, but isn't), so the contract in `useRoute.ts` is to
    // withhold geometry until a real road path is available.
    //
    // We gate on BOTH `leg.snapped` (the authoritative flag the routing
    // service sets to false on every fallback path) AND the stitched
    // point count, plus a hard >2 floor. A real road route always has
    // many polyline points; a 2-point geometry IS a straight line and
    // must not draw. The triple-check guards against any future routing
    // bug where a degraded result accidentally carries waypoint-only
    // geometry (we saw a stale build do exactly that on a cross-continent
    // pickup → customer leg — caption read "Line hidden" but the map
    // still painted a diagonal stroke).
    const isDrawableLeg = (
      leg: { snapped: boolean; geometry: Coordinates[] },
      points: Coordinates[],
    ): boolean => leg.snapped && leg.geometry.length > 2 && points.length > 2;

    // Every visible leg gets directional arrows so the merchant / customer
    // can see at a glance which way the driver is travelling — same
    // affordance the Add-Order wizard's route uses.
    if (orderStatus === 'pending' && warehouseLocation && finalDropoff) {
      const snapped = stitchPoints(deliveryLeg.geometry, deliveryLeg.walkingSegments);
      if (isDrawableLeg(deliveryLeg, snapped)) {
        // Dashed — the canonical "no driver yet" preview treatment, so a
        // pending order's line never reads as an active leg. (No arrows:
        // both renderers skip arrow decoration on dashed strokes, and a
        // dashed line already reads as "planned", not "in progress".)
        out.push({ id: 'preview', points: snapped, color: ROUTE_COLOR_PLANNED, dashed: true });
      }
      return out;
    }

    if (orderStatus === 'assigned' && warehouseLocation && finalDropoff) {
      // Two visible legs while the driver is still inbound to the
      // warehouse:
      //   • Upcoming pickup → customer leg in muted slate (later).
      //   • Active driver → warehouse leg in solid brand blue (matches
      //     Add Order's pickup→dropoff line pixel-for-pixel).
      // Each leg only renders when its road-snapped path has arrived.
      const deliveryPts = stitchPoints(deliveryLeg.geometry, deliveryLeg.walkingSegments);
      if (isDrawableLeg(deliveryLeg, deliveryPts)) {
        out.push({ id: 'delivery-leg', points: deliveryPts, color: ROUTE_COLOR_PLANNED, arrows: true });
      }

      if (driverLocation) {
        const driverPts = stitchPoints(driverLeg.geometry, driverLeg.walkingSegments);
        if (isDrawableLeg(driverLeg, driverPts)) {
          out.push({ id: 'driver-leg', points: driverPts, color: ROUTE_COLOR_ACTIVE, arrows: true });
        }
      }
      return out;
    }

    if (isPickedUp && finalDropoff) {
      // Single active leg from the driver straight to the customer. Solid
      // brand blue matches the Add-Order wizard's pickup → dropoff line;
      // hidden until the road-snapped path lands. NOT gated on driverLocation:
      // the delivery leg's own origin already falls back to the warehouse when
      // there's no live driver fix (useOrderRoute), and a public/live poll can
      // momentarily return a null driver position — gating the whole branch on
      // driverLocation made the entire line vanish on that tick even though the
      // snapped geometry was still available. isDrawableLeg still blocks any
      // non-road straight line.
      const deliveryPts = stitchPoints(deliveryLeg.geometry, deliveryLeg.walkingSegments);
      if (isDrawableLeg(deliveryLeg, deliveryPts)) {
        out.push({ id: 'delivery-leg', points: deliveryPts, color: ROUTE_COLOR_ACTIVE, arrows: true });
      }
      return out;
    }

    return out;
  }, [orderStatus, isEnded, isPickedUp, warehouseLocation, finalDropoff, driverLocation, driverLeg.geometry, driverLeg.walkingSegments, driverLeg.snapped, deliveryLeg.geometry, deliveryLeg.walkingSegments, deliveryLeg.snapped]);

  // Numbered "1", "2", "3" chips placed mid-leg along each visible route
  // segment — same convention the Add-Order wizard uses so every order
  // map in the app shows the leg sequence on top of the line. The chip
  // colour matches the leg's stroke colour so eye-tracking from chip to
  // line is unambiguous. Placement avoids pickup / dropoff / driver pins
  // so the chip doesn't visually collide with a marker.
  const routeStepMarkers = useMemo<MapMarker[]>(() => {
    if (isEnded) return [];
    if (routes.length === 0) return [];
    const avoidPoints: Coordinates[] = [];
    if (warehouseLocation) avoidPoints.push({ lat: warehouseLocation.lat, lng: warehouseLocation.lng });
    if (driverLocation) avoidPoints.push({ lat: driverLocation.lat, lng: driverLocation.lng });
    dropoffs.forEach((s) => avoidPoints.push({ lat: s.lat, lng: s.lng }));

    const out: MapMarker[] = [];
    routes.forEach((route, idx) => {
      if (!route.points || route.points.length < 2) return;
      const anchor = pointAlongPathWithClearance(route.points, avoidPoints, 0.5);
      if (!anchor) return;
      out.push({
        id: `route-step-${idx + 1}`,
        lat: anchor.lat,
        lng: anchor.lng,
        type: 'route-step',
        badge: String(idx + 1),
        color: route.color,
        label: `Leg ${idx + 1}`,
      });
    });
    return out;
  }, [isEnded, routes, warehouseLocation, driverLocation, dropoffs]);

  // ── Status-bar values: prefer caller-supplied (server-computed); else sum legs.
  const computedDistanceKm = useMemo<number | null>(() => {
    // A server figure beyond the plausibility cap is a geocode error, not a
    // route — same '–' contract the leg fallbacks + list cells apply.
    if (
      typeof distanceKmProp === 'number' &&
      distanceKmProp > 0 &&
      distanceKmProp <= IMPLAUSIBLE_ROUTE_KM
    ) {
      return distanceKmProp;
    }
    // Trip leg only: the driver's approach to the pickup is not part of the
    // order's distance (its ETA is still summed below).
    const total = deliveryLeg.distanceKm || 0;
    return total > 0 ? total : null;
  }, [distanceKmProp, deliveryLeg.distanceKm]);

  const computedEtaMinutes = useMemo<number | null>(() => {
    if (typeof etaMinutesProp === 'number' && etaMinutesProp > 0) return etaMinutesProp;
    const total = Math.round((driverLeg.durationMin || 0) + (deliveryLeg.durationMin || 0));
    return total > 0 ? total : null;
  }, [etaMinutesProp, driverLeg.durationMin, deliveryLeg.durationMin]);

  const statusBar = useMemo(() => {
    if (isEnded) return null;
    return {
      stops: dropoffs.length || undefined,
      distanceKm: computedDistanceKm ?? undefined,
      etaMinutes: computedEtaMinutes ?? undefined,
      driver: driverLocation?.name
        ? {
            name: driverLocation.name,
            subtitle: driverLocation.vehicleType ? VEHICLE_LABELS[driverLocation.vehicleType] : undefined,
            avatar: driverLocation.avatar ?? undefined,
          }
        : null,
    };
  }, [isEnded, dropoffs.length, computedDistanceKm, computedEtaMinutes, driverLocation]);

  const liveLabel = useMemo(
    () => describeStatus(orderStatus, computedEtaMinutes, viewerRole),
    [orderStatus, computedEtaMinutes, viewerRole],
  );

  // Floating per-leg "Route summary" card — same component the Add Order
  // wizard paints on the Route step, now reused on every live-tracking
  // surface so a multi-stop run shows distance + ETA per hop instead of
  // just the totalled chip in the header. Skipped on ended states (no
  // route to summarise) and when fewer than two locations are resolved
  // (one-pin previews don't have legs). Gating on a real, non-zero leg
  // distance guarantees the card never paints "—" rows before OSRM
  // responds — once values land it appears in place. All three roles get
  // the card (the driver-only navigate pill that used to replace it was
  // removed — the delivery card's Navigate button covers that action), so
  // merchant, driver, and customer maps share the same top-left chrome.
  const routeSummaryAction = useMemo<React.ReactNode>(() => {
    if (isEnded) return null;
    if (!warehouseLocation || dropoffs.length === 0) return null;

    // A raw span beyond the plausibility cap means the fallback totals were
    // zeroed (geocode error — e.g. a dropoff or driver pin on the wrong
    // continent). Say so instead of silently dropping the card, so the
    // merchant learns WHY there is no route/summary and can fix the pin.
    const spanPoints: Coordinates[] = [
      { lat: warehouseLocation.lat, lng: warehouseLocation.lng },
      ...(driverLocation ? [{ lat: driverLocation.lat, lng: driverLocation.lng }] : []),
      ...dropoffs.map((s) => ({ lat: s.lat, lng: s.lng })),
    ];
    let maxSpanKm = 0;
    for (let i = 0; i < spanPoints.length; i++) {
      for (let j = i + 1; j < spanPoints.length; j++) {
        maxSpanKm = Math.max(maxSpanKm, haversineDistanceKm(spanPoints[i], spanPoints[j]));
      }
    }
    if (maxSpanKm > IMPLAUSIBLE_ROUTE_KM) {
      return (
        <div className="pointer-events-auto max-w-[300px] rounded-xl border border-amber-200 bg-amber-50/95 px-3 py-2 text-[11px] font-medium text-amber-800 shadow-sm dark:border-amber-500/40 dark:bg-amber-950/80 dark:text-amber-300">
          This order's pins are about {Math.round(maxSpanKm).toLocaleString()} km
          apart — a pickup, drop off, or driver location looks misplaced.
          Check the order's address pins.
        </div>
      );
    }

    const driverLegHasDistance = (driverLeg.distanceKm || 0) > 0;
    const deliveryLegHasDistance = (deliveryLeg.distanceKm || 0) > 0;
    if (!driverLegHasDistance && !deliveryLegHasDistance) return null;

    const legs: RouteSummaryLeg[] = [];
    let sequence = 1;
    if (showDriverWarehouseLeg && driverLegHasDistance) {
      legs.push({
        id: 'driver-leg',
        label: 'Driver → Pickup',
        approach: true,
        sequence: sequence++,
        color: ROUTE_COLOR_ACTIVE,
        distanceKm: driverLeg.distanceKm,
        durationMin: driverLeg.durationMin,
        trafficMin: driverLeg.etaWithTrafficMin,
        approximate: !driverLeg.snapped,
      });
    }

    // Delivery-side legs — one row per `pickup → stop1 → stop2 → …`
    // hop. Use the routing hook's per-leg breakdown when it's available
    // (road-snapped); otherwise the totals come out as a single row so
    // the card stays useful without faking per-leg numbers we don't
    // have.
    const stopsCount = dropoffs.length;
    const routedLegs = deliveryLeg.snapped && deliveryLeg.legs.length >= stopsCount
      ? deliveryLeg.legs
      : [];
    const stopLabel = (idx: number): string => dropoffs[idx]?.name?.trim() || `Stop ${idx + 1}`;
    const originLabel = isPickedUp ? 'Driver' : 'Pickup';

    if (routedLegs.length === stopsCount) {
      routedLegs.forEach((leg, i) => {
        const fromLabel = i === 0 ? originLabel : stopLabel(i - 1);
        const toLabel = stopsCount === 1 ? 'Customer' : stopLabel(i);
        const isActiveDeliveryLeg = i === 0 && !showDriverWarehouseLeg;
        legs.push({
          id: `stop-leg-${i}`,
          label: `${fromLabel} → ${toLabel}`,
          sequence: sequence++,
          color: isActiveDeliveryLeg ? ROUTE_COLOR_ACTIVE : ROUTE_COLOR_PLANNED,
          distanceKm: leg.distanceKm,
          durationMin: leg.durationMin,
          // Per-leg ETA respects Google's real traffic duration when present.
          trafficMin: etaMinutesFor(leg.durationMin, leg.trafficAware),
        });
      });
    } else if (deliveryLegHasDistance) {
      const isActiveDeliveryLeg = !showDriverWarehouseLeg;
      const finalLabel = stopsCount === 1 ? 'Customer' : stopLabel(stopsCount - 1);
      legs.push({
        id: 'delivery-leg',
        label: `${originLabel} → ${finalLabel}`,
        sequence: sequence++,
        color: isActiveDeliveryLeg ? ROUTE_COLOR_ACTIVE : ROUTE_COLOR_PLANNED,
        distanceKm: deliveryLeg.distanceKm,
        durationMin: deliveryLeg.durationMin,
        trafficMin: deliveryLeg.etaWithTrafficMin,
        approximate: !deliveryLeg.snapped,
      });
    }

    if (legs.length === 0) return null;

    const waiting =
      (driverLegHasDistance && (!driverLeg.snapped || driverLeg.geometry.length < 2)) ||
      (deliveryLegHasDistance && (!deliveryLeg.snapped || deliveryLeg.geometry.length < 2));
    const loading =
      (driverLegHasDistance && driverLeg.loading) ||
      (deliveryLegHasDistance && deliveryLeg.loading);
    const note = waiting
      ? {
          text: loading ? 'Finding road route...' : 'Road route unavailable. Line hidden.',
          tone: loading ? ('info' as const) : ('warn' as const),
        }
      : null;

    return <RouteSummaryCard legs={legs} note={note} />;
  }, [
    isEnded,
    isPickedUp,
    showDriverWarehouseLeg,
    warehouseLocation,
    driverLocation,
    dropoffs,
    driverLeg.distanceKm,
    driverLeg.durationMin,
    driverLeg.etaWithTrafficMin,
    driverLeg.geometry.length,
    driverLeg.loading,
    driverLeg.snapped,
    deliveryLeg.distanceKm,
    deliveryLeg.durationMin,
    deliveryLeg.etaWithTrafficMin,
    deliveryLeg.geometry.length,
    deliveryLeg.legs,
    deliveryLeg.loading,
    deliveryLeg.snapped,
  ]);

  // Driver-only navigate CTA. Picks the right destination based on
  // status — pre-pickup goes to the warehouse, after-pickup to the
  // customer. We render the button as a top-left action card so it
  // sits above the map without clashing with the bottom status bar.
  // The on-map "Navigate to pickup/customer" pill was removed — the driver
  // already has a "Navigate to Pickup/Dropoff" button on the delivery card
  // (which frames the route via onNavigateNextStop), so the floating map pill
  // was redundant. `onFocusNextStop`/`onOpenInMaps` stay in the props for
  // back-compat but are no longer rendered here.

  /**
   * Map center anchor.
   *
   * Customer tracking views prefer the driver as the camera anchor while
   * a delivery is in progress — the customer's primary question is
   * "where is my driver right now?", and an anchored-on-driver camera
   * naturally tracks them as their position updates. Falls through to
   * warehouse → customer → driver → fallback for any other viewer or
   * non-active state so all the existing flows behave as before.
   */
  const isActiveDelivery = !isEnded && orderStatus !== 'pending';
  const center =
    viewerRole === 'customer' && isActiveDelivery && driverLocation
      ? { lat: driverLocation.lat, lng: driverLocation.lng }
      : warehouseLocation
        ? { lat: warehouseLocation.lat, lng: warehouseLocation.lng }
        : customerLocation
          ? { lat: customerLocation.lat, lng: customerLocation.lng }
          : driverLocation
            ? { lat: driverLocation.lat, lng: driverLocation.lng }
            : FALLBACK_CENTER;

  /** Skip fitBounds when the bounding span would force a continental
   *  view. Real deliveries don't span hundreds of km; test data
   *  occasionally does, and fitting those produces a useless globe-zoom
   *  shot where the customer can't see the driver or their dropoff. */
  const FIT_BOUNDS_MAX_KM = 500;

  const fitBounds = useMemo(() => {
    const pts: Array<{ lat: number; lng: number }> = [];
    if (warehouseLocation && !isEnded) {
      pts.push({ lat: warehouseLocation.lat, lng: warehouseLocation.lng });
    }
    if (driverLocation && orderStatus !== 'delivered') {
      pts.push({ lat: driverLocation.lat, lng: driverLocation.lng });
    }
    if (!isEnded) {
      dropoffs.forEach((s) => pts.push({ lat: s.lat, lng: s.lng }));
    }
    if (pts.length < 2) return undefined;
    // If any two points would force a >500 km bounding box, one of them is
    // almost certainly mis-pinned (a >500 km delivery isn't real). Fitting
    // everything gives a useless globe-zoom shot, but dropping bounds
    // entirely (the old behaviour) stranded the far pin off-screen with no
    // hint it existed — the merchant read that as "the map lost my drop
    // off". Frame the LARGEST cluster of mutually-near pins instead, and
    // let the route-summary card's misplaced-pin note explain the rest.
    const maxSpan = pts.slice(1).reduce(
      (max, p) => Math.max(max, haversineDistanceKm(pts[0], p)),
      0,
    );
    if (maxSpan > FIT_BOUNDS_MAX_KM) {
      let best: Array<{ lat: number; lng: number }> = [];
      for (const anchor of pts) {
        const cluster = pts.filter(
          (p) => haversineDistanceKm(anchor, p) <= FIT_BOUNDS_MAX_KM,
        );
        if (cluster.length > best.length) best = cluster;
      }
      return best.length >= 2 ? best : undefined;
    }
    return pts;
  }, [warehouseLocation, driverLocation, dropoffs, isEnded, orderStatus]);

  // Camera-focus override: when the parent requests a focus (e.g. the driver
  // taps "Navigate to pickup"), frame a tight ~660 m box around the target so
  // the renderer zooms to street level on it, overriding the fit-to-all view.
  // The nonce is forwarded so re-tapping re-frames even after the user pans.
  const FOCUS_BOX_DELTA = 0.003; // ~330 m; box ≈ 660 m → maxZoom-capped street view
  // Precedence: frameBounds (frame the whole route) > cameraFocus (zoom to a
  // pin) > default fit-to-all. frameBounds feeds the renderer's existing
  // fitBounds+nonce path, so a multi-point route is framed with no renderer
  // change; the maxZoom cap keeps it at street/neighborhood level.
  const hasFrame = !!frameBounds && frameBounds.points.length >= 2;
  const effectiveCenter = !hasFrame && cameraFocus ? { lat: cameraFocus.lat, lng: cameraFocus.lng } : center;
  const effectiveFitBounds = hasFrame
    ? frameBounds!.points
    : cameraFocus
      ? [
          { lat: cameraFocus.lat - FOCUS_BOX_DELTA, lng: cameraFocus.lng - FOCUS_BOX_DELTA },
          { lat: cameraFocus.lat + FOCUS_BOX_DELTA, lng: cameraFocus.lng + FOCUS_BOX_DELTA },
        ]
      : fitBounds;
  const effectiveRecenterNonce = frameBounds?.nonce ?? cameraFocus?.nonce;

  const overlay = renderOverlay({
    orderStatus,
    viewerRole,
    customerName,
    deliveredAt,
    proofOfDeliveryUrl,
    onViewPod,
    failureReason,
    onReassignDriver,
  });

  // Compact mode — drops the header/LIVE pill/fullscreen so the component
  // can render inside dense panels (Settings → Locations tile). All the
  // status-based pin/route/overlay logic still applies, so passing
  // `orderStatus={null}` + only `warehouseLocation` shows nothing more
  // than the same warehouse pin every other surface uses. Layer toggle
  // is suppressed; the bottom status bar auto-hides because there are
  // no values to render.
  // Numbered route-step chips overlay on top of the pickup/dropoff/driver
  // pins — same draw order the Add-Order wizard uses (steps last so they
  // sit above the road line but below the higher-z pin captions).
  const markersWithRouteSteps = useMemo<MapMarker[]>(
    () => [...markers, ...routeStepMarkers],
    [markers, routeStepMarkers],
  );

  if (compact) {
    return (
      <div className="relative h-full w-full overflow-hidden rounded-xl">
        <MapShell
          provider={provider}
          center={effectiveCenter}
          markers={markersWithRouteSteps}
          routes={routes}
          polygons={polygons}
          heatmapPoints={heatmapPoints}
          fitBounds={effectiveFitBounds}
          recenterNonce={effectiveRecenterNonce}
          layerToggle={false}
          statusBar={null}
          showTraffic={showTraffic}
          searchBar={searchBar}
          myLocation={myLocation}
          className="h-full w-full"
        />
        {overlay}
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <OrderMapPanel
        provider={provider}
        title={title}
        // Drop the verbose status pill ("Driver assigned · ETA X min")
        // that used to live next to the title — merchants flagged it as
        // redundant with the Route-summary card (which already shows
        // per-leg ETA) and the order-card status badges in the left
        // pane. The default "LIVE" indicator keeps the real-time
        // affordance without duplicating the status text.
        markers={markersWithRouteSteps}
        routes={routes}
        polygons={polygons}
        heatmapPoints={heatmapPoints}
        center={effectiveCenter}
        fitBounds={effectiveFitBounds}
        recenterNonce={effectiveRecenterNonce}
        statusBar={statusBar}
        disableFullscreen={disableFullscreen}
        hideHeader={hideHeader}
        hideLayerToggle={hideLayerToggle}
        showTraffic={showTraffic}
        topLeftAction={routeSummaryAction}
        searchBar={searchBar}
        myLocation={myLocation}
      />
      {overlay}
    </div>
  );
};

interface OverlayOpts {
  orderStatus: DeliveryMapStatus;
  viewerRole: DeliveryMapViewerRole;
  customerName?: string;
  deliveredAt?: string;
  proofOfDeliveryUrl?: string | null;
  onViewPod?: () => void;
  failureReason?: string | null;
  onReassignDriver?: () => void;
}

function deliveredCopy(role: DeliveryMapViewerRole): string {
  if (role === 'customer') return 'Your order has been delivered';
  if (role === 'driver') return 'Delivery complete';
  return 'Delivered successfully';
}

function failedCopy(role: DeliveryMapViewerRole, status: DeliveryMapStatus): string {
  if (status === 'cancelled') {
    return role === 'customer' ? 'Your order was cancelled' : 'Delivery cancelled';
  }
  if (role === 'customer') return 'Delivery unsuccessful - please contact support';
  if (role === 'driver') return 'Delivery failed';
  return 'Delivery failed';
}

function renderOverlay(opts: OverlayOpts): React.ReactNode {
  if (opts.orderStatus === 'delivered') {
    return (
      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/45 backdrop-blur-[1px]">
        <div className="pointer-events-auto rounded-2xl bg-white px-6 py-5 text-center shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <p className="mt-3 text-base font-semibold text-slate-900">{deliveredCopy(opts.viewerRole)}</p>
          {(opts.customerName || opts.deliveredAt) && (
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              {[opts.customerName, opts.deliveredAt].filter(Boolean).join(' · ')}
            </p>
          )}
          {opts.proofOfDeliveryUrl && opts.onViewPod && (
            <button
              type="button"
              onClick={opts.onViewPod}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e3d8f]"
            >
              View proof of delivery
            </button>
          )}
        </div>
      </div>
    );
  }

  if (opts.orderStatus === 'failed' || opts.orderStatus === 'cancelled') {
    // Customers never see the "Reassign driver" CTA — that's an
    // operational action only the merchant can take. Drivers don't see
    // it either; if they had a problem they're already on a different
    // flow (mark-failed reason form).
    const showReassign = opts.viewerRole === 'merchant' && !!opts.onReassignDriver;
    return (
      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/45 backdrop-blur-[1px]">
        <div className="pointer-events-auto max-w-xs rounded-2xl bg-white px-6 py-5 text-center shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <p className="mt-3 text-base font-semibold text-slate-900">{failedCopy(opts.viewerRole, opts.orderStatus)}</p>
          {opts.failureReason && (
            <p className="mt-0.5 text-xs font-medium text-slate-500">{opts.failureReason}</p>
          )}
          {showReassign && (
            <button
              type="button"
              onClick={opts.onReassignDriver}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e3d8f]"
            >
              Reassign driver
            </button>
          )}
        </div>
      </div>
    );
  }

  return null;
}

export default DeliveryMap;
