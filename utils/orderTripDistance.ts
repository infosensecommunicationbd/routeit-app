import { haversineTotalKm, type Coordinates } from '../services/routing';
import { isUsableCoordinate, toUsablePoint } from './coordinates';
import { IMPLAUSIBLE_ROUTE_KM } from './formatRouteSummary';

/**
 * The one definition of an order's distance, shared by every surface that
 * shows it (merchant list and order page, deliveries board, customer list and
 * order page, driver deliveries, live map status bar).
 *
 *   An order's distance is the trip from pickup to drop-off, through its
 *   stops in order.
 *
 * The driver's approach to the pickup is a DIFFERENT figure ("driver is X
 * away"). It must never be added in: before this helper the merchant list
 * included it and the order page did not, so one order read 14 km in one place
 * and 17 km in another. Surfaces that show the approach leg (the live route
 * summary) label it separately.
 *
 * Road distance wins when it is known; with only coordinates we fall back to
 * the straight-line figure and mark it approximate, so every surface renders
 * the same "≈" rule (see `formatRouteDistance`).
 */

export interface TripPoint {
  lat?: number | null;
  lng?: number | null;
}

export interface TripOrderShape {
  status?: string;
  /** The store the parcel is collected from; preferred over `pickup`. */
  warehouse?: TripPoint | null;
  pickup?: TripPoint | null;
  dropoff?: TripPoint | null;
  stops?: readonly TripPoint[] | null;
}

/** Statuses with nothing left to travel: surfaces show no distance for them. */
const ENDED_STATUSES = new Set(['delivered', 'cancelled', 'failed']);

/** Ordered, usable drop-off points: every stop of a batch, else the single
 *  drop-off. Null Island (0,0) points are dropped so a bad geocode can never
 *  produce an ocean-crossing figure. */
export const collectDropoffPoints = (order: TripOrderShape): Coordinates[] => {
  const points: Coordinates[] = [];
  for (const stop of order.stops ?? []) {
    const point = toUsablePoint(stop.lat, stop.lng);
    if (point) points.push(point);
  }
  if (points.length === 0) {
    const single = toUsablePoint(order.dropoff?.lat, order.dropoff?.lng);
    if (single) points.push(single);
  }
  return points;
};

/** The collection point: the warehouse when it has usable coordinates (same
 *  anchor the live map uses), otherwise the free-form pickup. */
export const collectPickupPoint = (order: TripOrderShape): Coordinates | null => {
  const source =
    order.warehouse && isUsableCoordinate(order.warehouse.lat, order.warehouse.lng)
      ? order.warehouse
      : order.pickup;
  return toUsablePoint(source?.lat, source?.lng);
};

/**
 * Waypoints of the order's trip: pickup, then each drop-off in order. Never
 * includes the driver. Null when the order has ended or there are not enough
 * usable coordinates to measure anything (a lone drop-off with no pickup has
 * nothing to measure against).
 */
export const planTripWaypoints = (order: TripOrderShape): Coordinates[] | null => {
  if (order.status && ENDED_STATUSES.has(order.status)) return null;
  const dropoffs = collectDropoffPoints(order);
  if (dropoffs.length === 0) return null;
  const pickup = collectPickupPoint(order);
  const waypoints = pickup ? [pickup, ...dropoffs] : dropoffs;
  return waypoints.length >= 2 ? waypoints : null;
};

export interface TripDistance {
  km: number;
  /** True when `km` is a straight-line estimate rather than a road distance. */
  approximate: boolean;
}

/**
 * The trip distance for `waypoints`: the road figure when one is available,
 * otherwise the straight-line total marked approximate. Rounded once to
 * 0.1 km. Null when there are fewer than two waypoints or the result is
 * implausible (an intercontinental pair from a bad geocode), so callers show
 * no figure instead of a nonsense one.
 */
export const resolveTripDistance = (
  waypoints: readonly Coordinates[] | null | undefined,
  roadKm?: number | null,
): TripDistance | null => {
  if (!waypoints || waypoints.length < 2) return null;
  const hasRoad = roadKm != null && Number.isFinite(roadKm) && roadKm > 0;
  const km = hasRoad ? roadKm : haversineTotalKm([...waypoints]);
  if (!Number.isFinite(km) || km <= 0 || km > IMPLAUSIBLE_ROUTE_KM) return null;
  return { km: +km.toFixed(1), approximate: !hasRoad };
};
