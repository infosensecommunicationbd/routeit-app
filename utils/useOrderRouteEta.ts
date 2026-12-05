import { useEffect, useMemo, useRef, useState } from 'react';
import {
  applyTrafficFactor,
  estimateFallbackEtaMin,
  etaMinutesFor,
  fetchRoute,
  haversineTotalKm,
  type Coordinates,
  type GoogleRouteMode,
} from '../services/routing';
import { IMPLAUSIBLE_ROUTE_KM } from './formatRouteSummary';
import { toUsablePoint } from './coordinates';
import {
  collectDropoffPoints,
  collectPickupPoint,
  planTripWaypoints,
  resolveTripDistance,
} from './orderTripDistance';

/**
 * Structural inputs — deliberately minimal so every per-order list surface
 * (merchant Orders table, dispatcher Deliveries board, driver deliveries
 * pane) can feed its own row shape into the SAME hook and get the SAME
 * numbers, instead of each surface growing a private distance/ETA
 * computation. `DummyOrder` / `AvailableDriver` satisfy these as-is.
 */
export interface RouteEtaPoint {
  lat?: number | null;
  lng?: number | null;
}

export interface RouteEtaOrder {
  id: string;
  status: string;
  /** The store the parcel is collected from. When set, this is the middle
   *  anchor of the pre-pickup route (Driver → warehouse → dropoff) — the SAME
   *  tenant_location the live tracking map anchors its two legs on. Preferred
   *  over `pickup` so the compact figure routes through the store rather than
   *  straight to the customer. Falls back to `pickup` when absent. */
  warehouse?: RouteEtaPoint | null;
  pickup?: RouteEtaPoint | null;
  dropoff?: RouteEtaPoint | null;
  stops?: readonly RouteEtaPoint[] | null;
  driver?: { id: string } | null;
}

export interface RouteEtaDriver {
  id: string;
  currentLat?: number | null;
  currentLng?: number | null;
  defaultLat?: number | null;
  defaultLng?: number | null;
}

/**
 * Skip the road-routing call for waypoint sets whose straight-line total
 * exceeds this threshold. Google Directions / OSRM both refuse / time out
 * on intercontinental driving routes; without this gate, every order with
 * cross-state-to-cross-continent test waypoints burned the full OSRM 8 s
 * timeout (× 1 per order) on every Orders-table mount. With dozens of
 * orders that adds tens of seconds of background network thrash that made
 * the table feel slow to settle. The haversine fallback is what we'd have
 * produced after the timeout anyway, so short-circuiting straight to it is
 * a pure win for these rows.
 *
 * Unified with `IMPLAUSIBLE_ROUTE_KM` and the road-route cap in
 * `utils/useRoute.ts` — all three share this one value so a map leg and the
 * compact list figure for the same order never disagree (one silently
 * road-routing while the other flips to haversine). Applied PER SEGMENT — the
 * hook now routes each leg (driver → pickup, pickup → dropoff(s)) as its own
 * fetch, mirroring the map's per-leg gate — so 3000 km comfortably covers a
 * legitimate single leg while still rejecting the ~12 000 km intercontinental
 * geocode garbage on whichever leg carries it.
 */
const MAX_ROAD_ROUTE_KM = IMPLAUSIBLE_ROUTE_KM;

export interface OrderRouteInfo {
  /** The order's trip distance in km: pickup → drop-off(s), the driver's
   *  approach NOT included. Road-snapped, falling back to straight-line until
   *  the road route resolves. 0 when it cannot be measured. */
  distance: number;
  /** Traffic-adjusted ETA in minutes until delivery (includes the approach). */
  eta: number;
  /** True while `distance` is a straight-line estimate (road route not
   *  resolved / unavailable). Surfaces show "≈" so the same order never reads
   *  as a road distance on one screen and a straight line on another. */
  approximate?: boolean;
}

/* Waypoint SEGMENTS for an order's compact "Distance / ETA" cell, by status.
 * The order total is the SUM of every segment's road-snapped figure — the
 * same combined value the map's route-summary card produces by summing its
 * per-leg rows — so the merchant, dispatcher, driver and customer all read
 * one honest "how far / how long until this is delivered" figure:
 *
 *  - delivered / cancelled / failed → no route (consumer renders blank/dot).
 *  - pending / assigned (BEFORE pickup) → TWO segments: [driver → pickup] and
 *    [pickup → every dropoff]. Fetched and cached SEPARATELY, then summed, so
 *    the cell equals (driver→pickup) + (pickup→customer). The driver point is
 *    the assigned driver's live GPS, falling back to their saved home. No
 *    driver assigned yet (or a surface that carries no driver coords, e.g. the
 *    customer list) → single segment: pickup → dropoff(s).
 *  - picked_up / in_transit (AFTER pickup) → single segment driver → every
 *    dropoff: the REAL remaining distance once the parcel is aboard, matching
 *    the tracking map's post-pickup "Driver → Customer" leg (anchored at the
 *    live driver position). No driver point → pickup → dropoff(s) so the cell
 *    never blanks.
 *
 * Why split the pre-pickup journey into two fetches instead of one
 * `[driver, pickup, dropoff]` request: a single multi-waypoint route returns
 * the WHOLE-TRIP optimised total, which absorbs the short pickup→customer
 * via-leg and reads ~1–2 km short of the map. The map computes its combined
 * figure from two INDEPENDENT fetchRoute calls (DeliveryMap's `driverLeg` +
 * `deliveryLeg`, summed as `driverLeg.distanceKm + deliveryLeg.distanceKm` in
 * RouteSummaryCard), so we mirror that exactly — separate legs, summed — and
 * the two surfaces agree by construction.
 *
 * These segments now feed the ETA ONLY ("how long until it is delivered", so
 * the approach leg counts there). The DISTANCE is a separate figure — the trip
 * from pickup to drop-off, never the approach — from `utils/orderTripDistance`,
 * the same meaning the create-order wizard and the delivery-fee quote use.
 */
const planSegments = (
  order: RouteEtaOrder,
  drivers: readonly RouteEtaDriver[],
): Coordinates[][] | null => {
  const status = order.status;
  if (status === 'delivered' || status === 'cancelled' || status === 'failed') return null;

  // Ordered dropoff coordinates — every valid stop for a multi-stop batch,
  // otherwise the single dropoff (shared with the trip distance, so both read
  // the same points). Null Island endpoints are dropped there.
  const dropoffPts = collectDropoffPoints(order);
  if (dropoffPts.length === 0) return null;

  // Middle anchor = the store the parcel is collected from. Prefer the order's
  // explicit warehouse (the SAME tenant_location the live tracking map anchors
  // its Driver → Warehouse → Customer legs on), falling back to the free-form
  // pickup. Store orders often carry ONLY the warehouse — using pickup alone
  // dropped leg 1, so the compact figure read the single driver → dropoff hop
  // and came up short of the map's combined total by the warehouse detour.
  const pickupPt: Coordinates | null = collectPickupPoint(order);

  // Assigned driver's position: prefer live GPS, fall back to saved home.
  // Absent when no driver is assigned yet or the surface carries no driver
  // coordinates (e.g. the customer list) — callers then get the
  // pickup → dropoff fallback below.
  let driverPt: Coordinates | null = null;
  if (order.driver) {
    const d = drivers.find((x) => x.id === order.driver!.id);
    if (d) {
      // Round to 3 decimals (~110 m) — the SAME grid the live tracking map's
      // useOrderRoute uses for its post-pickup driver origin, so the tile and
      // the map resolve the identical OSRM route (matching distance/ETA), and
      // GPS jitter below ~110 m stops re-keying the fetch on every poll.
      // Live GPS first, then saved home — each only when it is a real position.
      const anchor = toUsablePoint(d.currentLat, d.currentLng) ?? toUsablePoint(d.defaultLat, d.defaultLng);
      if (anchor) {
        driverPt = { lat: Math.round(anchor.lat * 1000) / 1000, lng: Math.round(anchor.lng * 1000) / 1000 };
      }
    }
  }

  const afterPickup = status === 'picked_up' || status === 'in_transit';

  if (afterPickup) {
    // Remaining run: driver → dropoff(s), a SINGLE segment. Matches the
    // tracking map's post-pickup "Driver → Customer" leg, which is anchored at
    // the LIVE driver position once the parcel is aboard (DeliveryMap's
    // `deliveryLegWaypoints`: `isPickedUp && driverLocation` → route from the
    // driver). Keep this in lock-step: the compact Distance/ETA cell = that
    // same driver → customer figure, so the table and the map agree.
    // NOTE: OrderStop carries no per-stop completion flag, so a multi-stop
    // batch routes through every stop, not only the pending ones — it can
    // overstate the remaining distance until a completion signal exists.
    // Single-stop (the common case) is exact. No driver point → pickup →
    // dropoff(s) so the cell never blanks.
    if (driverPt) return [[driverPt, ...dropoffPts]];
    if (pickupPt) return [[pickupPt, ...dropoffPts]];
    // Neither a driver nor a pickup fix: a multi-stop batch can still be
    // measured between its dropoffs; a lone dropoff has nothing to route
    // against, so leave it as a deliberate no-route.
    return dropoffPts.length >= 2 ? [dropoffPts] : null;
  }

  // Before pickup (pending / assigned): the full journey the driver must
  // still travel, as the sum of the two legs the map's route summary shows.
  // With BOTH a driver and a pickup fix this is TWO separate segments —
  // [driver → pickup] and [pickup → dropoff(s)] — routed and cached
  // independently so the short delivery leg is never absorbed into a
  // whole-trip optimisation (see the header comment). When the pickup coords
  // are MISSING we no longer blank the cell: fall back to driver → dropoff(s)
  // when a driver point exists, then to the dropoff-only leg for a multi-stop
  // batch, so an assigned/active order still yields a figure instead of '–'.
  if (driverPt && pickupPt) return [[driverPt, pickupPt], [pickupPt, ...dropoffPts]];
  if (pickupPt) return [[pickupPt, ...dropoffPts]];
  if (driverPt) return [[driverPt, ...dropoffPts]];
  return dropoffPts.length >= 2 ? [dropoffPts] : null;
};

const coordsKey = (pts: Coordinates[]): string =>
  pts.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join('|');

const haversineFallback = (waypoints: Coordinates[]): OrderRouteInfo => {
  let pts = waypoints;
  let km = haversineTotalKm(pts);
  // Past the road-route cap the combined total is usually a single
  // implausibly-long LEADING leg (a far / bad driver-approach hop), not a
  // genuinely intercontinental delivery. Rather than blanking the cell,
  // peel the leading approach point off and re-measure the remaining
  // delivery portion (driver → pickup → dropoff  ⇒  pickup → dropoff  ⇒
  // dropoff-only), stopping once the remainder is plausible or only a
  // single measurable leg (2 points) is left. This keeps the active order's
  // priced delivery distance visible instead of showing '–'.
  while (km > IMPLAUSIBLE_ROUTE_KM && pts.length > 2) {
    pts = pts.slice(1);
    km = haversineTotalKm(pts);
  }
  // Even the trimmed remainder is intercontinental → a real geocode error;
  // surface '–' instead of an absurd number.
  if (km > IMPLAUSIBLE_ROUTE_KM) return { distance: 0, eta: 0, approximate: true };
  return {
    approximate: true,
    distance: +km.toFixed(1),
    // Shared fallback speed/floor (services/routing) — same estimate the
    // map's useRoute paints while a road route resolves.
    eta: applyTrafficFactor(estimateFallbackEtaMin(km)),
  };
};

/**
 * Combine every segment's {distance, eta} into one order total. Before pickup
 * the driver→pickup and pickup→dropoff legs are routed and cached separately
 * (so the short delivery via-leg is never absorbed into a whole-trip
 * optimisation), then summed here to equal the tracking map's route-summary
 * combined figure. Rounds ONCE on the sum — distance to 0.1 km, ETA to the
 * minute — mirroring how RouteSummaryCard sums the raw legs and formats the
 * total a single time. Single-segment orders (after pickup, or before pickup
 * without a driver) pass through unchanged: `sumInfos([info])` reproduces the
 * previous per-order rounding exactly.
 */
const sumInfos = (infos: OrderRouteInfo[]): OrderRouteInfo => {
  let distance = 0;
  let eta = 0;
  let approximate = false;
  for (const info of infos) {
    distance += info.distance;
    eta += info.eta;
    if (info.approximate) approximate = true;
  }
  return { distance: +distance.toFixed(1), eta: Math.round(eta), approximate };
};

/**
 * Per-order distance + ETA, using the same road-snapped routing source the
 * Track / DeliveryMap pages use. Returns immediate haversine values so the
 * table never paints "—" while OSRM is in flight, then upgrades to
 * road-snapped numbers once they resolve. Orders in an ended state
 * (delivered / cancelled / failed) return `null` so consumers can render
 * a deliberate "no route" state.
 */
export function useOrderRouteEta(
  orders: readonly RouteEtaOrder[],
  drivers: readonly RouteEtaDriver[],
): Record<string, OrderRouteInfo | null> {
  const [snappedByKey, setSnappedByKey] = useState<Record<string, OrderRouteInfo>>({});
  const inflightRef = useRef<Set<string>>(new Set());
  // Keys whose route came back degraded (no road figure). They are not cached
  // by fetchRoute, so without this every unrelated state update re-ran the
  // effect and re-requested them — a billed Google call each time.
  const degradedRef = useRef<Set<string>>(new Set());
  // Results are kept while the list is mounted. A per-effect "cancelled" flag
  // used to drop results whenever another row resolved first, leaving rows on
  // the straight-line figure until something else re-triggered the effect.
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const plansByOrder = useMemo(() => {
    // One entry per order → its ordered list of segments. Before pickup with a
    // driver this is two segments (driver→pickup, pickup→dropoff); every other
    // case is a single segment. Each segment carries its own coord-derived key
    // so it caches / dedupes independently in `snappedByKey`.
    const out: Record<string, Array<{ waypoints: Coordinates[]; key: string }>> = {};
    for (const order of orders) {
      const segments = planSegments(order, drivers);
      if (segments) {
        out[order.id] = segments.map((waypoints) => ({ waypoints, key: coordsKey(waypoints) }));
      }
    }
    return out;
  }, [orders, drivers]);

  // The trip (pickup → drop-offs) behind the DISTANCE figure. Before pickup it
  // is the same segment the ETA plan already fetches, so it costs no extra
  // request; after pickup the ETA plan starts at the driver, so this adds one
  // cached fetch per order.
  const tripByOrder = useMemo(() => {
    const out: Record<string, { waypoints: Coordinates[]; key: string }> = {};
    for (const order of orders) {
      const waypoints = planTripWaypoints(order);
      if (waypoints) out[order.id] = { waypoints, key: coordsKey(waypoints) };
    }
    return out;
  }, [orders]);

  useEffect(() => {
    const inflight = inflightRef.current;
    const degraded = degradedRef.current;

    for (const orderId of Object.keys(plansByOrder)) {
      const toFetch = [...plansByOrder[orderId]];
      const trip = tripByOrder[orderId];
      if (trip) toFetch.push(trip);
      for (const { waypoints, key } of toFetch) {
        if (snappedByKey[key] || inflight.has(key) || degraded.has(key)) continue;
        // Distance-only short-circuit, applied PER SEGMENT. Cross-continent
        // test data (Asia→US deliveries built from bad geocoded test
        // addresses) will never get a road route — skip the 8 s timeout for
        // that segment and keep its haversine fallback. Gating per segment
        // (not on the combined total) matches the map, which gates each leg
        // independently; a genuine intercontinental driver→pickup segment
        // zeroes out (its haversine > cap) while the plausible delivery
        // segment still road-routes.
        if (haversineTotalKm(waypoints) > MAX_ROAD_ROUTE_KM) continue;
        inflight.add(key);

        // A list shows many orders at once, and Google bills every request.
        // Only the order's own trip (pickup → drop-offs) goes to Google: it
        // never changes, so it is one request per order, without the dearer
        // live-traffic option. A leg that starts at the driver is re-keyed
        // whenever the driver moves ~110 m, which on Google would be a new
        // billed request per row per move — those stay on the free source.
        // The map page for a single order still uses Google in full.
        const google: GoogleRouteMode = trip && key === trip.key ? 'free-flow' : 'off';

        fetchRoute(waypoints, { google })
          .then((result) => {
            if (!mountedRef.current) return;
            if (result.degraded) {
              degraded.add(key); // keep haversine fallback, don't ask again
              return;
            }
            setSnappedByKey((prev) => ({
              ...prev,
              // Store the raw per-segment figures; `sumInfos` rounds ONCE on
              // the combined total so the summed distance/ETA matches the
              // map's "sum raw legs, format once" arithmetic.
              [key]: {
                distance: result.distanceKm,
                // Real traffic ETA when Google returned duration_in_traffic;
                // else free-flow folded through the synthetic curve.
                eta: etaMinutesFor(result.durationMin, result.trafficAware),
              },
            }));
          })
          .catch(() => {
            /* swallow — haversine fallback already paints */
          })
          .finally(() => {
            inflight.delete(key);
          });
      }
    }

  }, [plansByOrder, tripByOrder, snappedByKey]);

  return useMemo(() => {
    const out: Record<string, OrderRouteInfo | null> = {};
    for (const order of orders) {
      const segments = plansByOrder[order.id];
      if (!segments) {
        out[order.id] = null;
        continue;
      }
      // Each segment resolves to its road-snapped figure once available,
      // falling back to haversine until then, so the cell never blanks while
      // routing is in flight. Sum across segments = the combined journey total.
      const infos = segments.map(
        (seg) => snappedByKey[seg.key] ?? haversineFallback(seg.waypoints),
      );
      const journey = sumInfos(infos);
      // Distance comes from the trip alone (never the driver's approach), so
      // the list, the order page and the map bar all read the same figure.
      const trip = tripByOrder[order.id];
      const tripDistance = trip
        ? resolveTripDistance(trip.waypoints, snappedByKey[trip.key]?.distance)
        : null;
      out[order.id] = {
        distance: tripDistance?.km ?? 0,
        eta: journey.eta,
        approximate: tripDistance ? tripDistance.approximate : true,
      };
    }
    return out;
  }, [orders, plansByOrder, tripByOrder, snappedByKey]);
}
