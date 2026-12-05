/*
 * Audit - Driver location reporter
 *   Before: no telemetry loop - the driver app never sent coordinates so the
 *   dispatch proximity math had nothing to work with.
 *   This helper wraps `navigator.geolocation.watchPosition` and forwards each
 *   position to the canonical /driver/me/location endpoint (rate-limited to once
 *   every MIN_REPORT_INTERVAL_MS so we don't hammer the API).
 */

import { updateDriverLocation } from './drivers';

const MIN_REPORT_INTERVAL_MS = 10_000;

/** Fixes less precise than this (metres) aren't reported. A desktop browser
 *  without GPS answers from Wi-Fi / IP lookups that can be kilometres off —
 *  it put a driver sitting in one neighbourhood on the merchant's map in the
 *  next one over. Skipping them leaves the map on the driver's saved home
 *  location instead, which is at least where they said they are. */
const MAX_ACCURACY_M = 1_000;

let watchId: number | null = null;
let lastReportedAt = 0;
// Remember the last position so we can derive a heading when the browser
// doesn't provide one (most desktop browsers omit `coords.heading`).
let lastReportedLat: number | null = null;
let lastReportedLng: number | null = null;

const toRadians = (value: number) => (value * Math.PI) / 180;
const toDegrees = (value: number) => (value * 180) / Math.PI;

/**
 * Bearing between two lat/lng points, returned in degrees [0, 360).
 * 0 = north, 90 = east, 180 = south, 270 = west - matches the convention
 * the map's driver pin rotation uses.
 */
function computeBearing(fromLat: number, fromLng: number, toLat: number, toLng: number): number {
  const phi1 = toRadians(fromLat);
  const phi2 = toRadians(toLat);
  const lambdaDelta = toRadians(toLng - fromLng);
  const y = Math.sin(lambdaDelta) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(lambdaDelta);
  const theta = Math.atan2(y, x);
  return (toDegrees(theta) + 360) % 360;
}

export function startDriverLocationTracking(): void {
  if (watchId !== null) return;
  if (typeof navigator === 'undefined' || !navigator.geolocation) return;

  watchId = navigator.geolocation.watchPosition(
    (position) => {
      const now = Date.now();
      if (now - lastReportedAt < MIN_REPORT_INTERVAL_MS) return;
      // Too coarse to be a position — see MAX_ACCURACY_M.
      if (!Number.isFinite(position.coords.accuracy) || position.coords.accuracy > MAX_ACCURACY_M) return;
      lastReportedAt = now;

      const { latitude, longitude, heading, speed } = position.coords;

      // Browser-supplied heading is the gold standard but is `null` on most
      // desktops and even some mobiles. Fall back to deriving it from the
      // delta against the last reported position so the merchant/customer
      // map can still rotate the driver pin.
      let resolvedHeading: number | null = (heading !== null && !Number.isNaN(heading)) ? heading : null;
      if (resolvedHeading === null && lastReportedLat !== null && lastReportedLng !== null) {
        const distMoved = Math.hypot(latitude - lastReportedLat, longitude - lastReportedLng);
        // Only derive a heading if we've actually moved - sub-meter jitter
        // produces meaningless rotation.
        if (distMoved > 0.00005) {
          resolvedHeading = computeBearing(lastReportedLat, lastReportedLng, latitude, longitude);
        }
      }

      const resolvedSpeed = (speed !== null && !Number.isNaN(speed) && speed >= 0) ? speed : null;

      lastReportedLat = latitude;
      lastReportedLng = longitude;

      void updateDriverLocation({
        latitude,
        longitude,
        heading: resolvedHeading ?? undefined,
        speed: resolvedSpeed ?? undefined,
      }).catch(() => {
        // Silent failure - we'll try again on the next tick.
      });
    },
    () => { /* permission denied or unavailable - silently ignore */ },
    { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 }
  );
}

export function stopDriverLocationTracking(): void {
  if (watchId !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }
  lastReportedLat = null;
  lastReportedLng = null;
}
