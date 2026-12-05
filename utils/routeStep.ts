/**
 * Route-step helpers — pick a point along a polyline (and a non-overlapping
 * one when there are waypoints to avoid) so a leg can render a numbered
 * "1", "2", "3" chip somewhere readable along its length.
 *
 * Used by the Add-Order wizard and by `DeliveryMap` so every order map in
 * the app shows the same per-leg sequence annotations.
 */

import { haversineDistanceKm, type Coordinates } from '../services/routing';

/**
 * Returns the lat/lng `fraction` of the way along the polyline arc (0 = first
 * point, 1 = last). Falls back to the geometric midpoint when the path has
 * zero arc length and to the path's endpoints for out-of-range fractions.
 */
export function pointAlongPath(points: Coordinates[], fraction = 0.5): Coordinates | null {
  if (points.length === 0) return null;
  if (points.length === 1) return points[0];
  const lengths: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i].lat - points[i - 1].lat, points[i].lng - points[i - 1].lng);
    lengths.push(len);
    total += len;
  }
  if (total <= 0) return points[Math.floor(points.length / 2)];
  const target = total * Math.max(0, Math.min(1, fraction));
  let travelled = 0;
  for (let i = 0; i < lengths.length; i++) {
    const len = lengths[i];
    if (travelled + len >= target) {
      const a = points[i];
      const b = points[i + 1];
      const t = len > 0 ? (target - travelled) / len : 0;
      return {
        lat: a.lat + (b.lat - a.lat) * t,
        lng: a.lng + (b.lng - a.lng) * t,
      };
    }
    travelled += len;
  }
  return points[points.length - 1];
}

/**
 * Pick a point along the polyline that's reasonably far from `avoidPoints`
 * (typically the route waypoints themselves) so the numbered chip we drop
 * there doesn't visually collide with a pickup / dropoff / driver pin.
 *
 * Tries the preferred fraction first, then a small set of alternatives
 * around the midpoint. Scores each candidate by clearance from avoid points
 * minus a small penalty for drifting away from `preferredFraction` so the
 * chip lands near the middle of the leg when nothing's in the way.
 */
export function pointAlongPathWithClearance(
  points: Coordinates[],
  avoidPoints: Coordinates[],
  preferredFraction = 0.5,
): Coordinates | null {
  const fractions = [preferredFraction, 0.42, 0.58, 0.32, 0.68, 0.24, 0.76]
    .filter((fraction, index, all) => fraction >= 0.18 && fraction <= 0.82 && all.indexOf(fraction) === index);
  let best: { point: Coordinates; score: number } | null = null;
  fractions.forEach((fraction) => {
    const point = pointAlongPath(points, fraction);
    if (!point) return;
    const clearance = avoidPoints.length > 0
      ? Math.min(...avoidPoints.map((avoid) => haversineDistanceKm(point, avoid)))
      : 0;
    const score = clearance - Math.abs(fraction - preferredFraction) * 25;
    if (!best || score > best.score) best = { point, score };
  });
  return best?.point ?? pointAlongPath(points, preferredFraction);
}
