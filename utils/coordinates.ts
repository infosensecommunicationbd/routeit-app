/**
 * The single "are these coordinates real?" predicate for the whole app.
 *
 * Every coordinate check used to be a bare `lat !== null && lng !== null`,
 * which happily accepts `0, 0` — Null Island, a patch of open water in the
 * Gulf of Guinea. A failed geocode, an uninitialised column or a truncated
 * import all land there, so the map mounted, painted, and centred itself on
 * the ocean: a plain blue pane with no pin, no error, and nothing telling the
 * user their order has no location.
 *
 * A coordinate pair is usable only when it is present, numeric, inside the
 * real lat/lng ranges, and NOT sitting on the origin. Anything else must take
 * the surface's existing "no location" path — an honest empty state beats a
 * confident wrong one.
 *
 * Mirrors `App\Support\Concerns\ValidatesCoordinates` in routeit-api; keep the
 * two definitions (epsilon included) in step.
 */

export interface LatLngLike {
  lat: number;
  lng: number;
}

/**
 * Half-width of the dead zone around (0, 0). ~0.0001° is roughly 11 m — wide
 * enough to swallow the float noise a failed geocode leaves behind, and far
 * too small to reject a real address (the nearest land to Null Island is some
 * 570 km away).
 */
export const NULL_ISLAND_EPSILON = 0.0001;

/** Coerce a payload value to a finite number. Laravel emits decimal columns as
 *  strings on some paths, so a plain `typeof === 'number'` test would discard
 *  perfectly good coordinates. */
const toFiniteNumber = (value: unknown): number | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

/** True when this pair can be mapped, routed and measured. */
export function isUsableCoordinate(lat: unknown, lng: unknown): boolean {
  const latitude = toFiniteNumber(lat);
  const longitude = toFiniteNumber(lng);
  if (latitude === null || longitude === null) return false;
  if (latitude < -90 || latitude > 90) return false;
  if (longitude < -180 || longitude > 180) return false;
  // Null Island. A legitimate delivery is never here; a broken one always is.
  return Math.abs(latitude) > NULL_ISLAND_EPSILON || Math.abs(longitude) > NULL_ISLAND_EPSILON;
}

/** Object form of {@link isUsableCoordinate} for the `{ lat, lng }` shapes the
 *  map layer passes around. */
export function isUsablePoint(point: { lat: unknown; lng: unknown } | null | undefined): boolean {
  return !!point && isUsableCoordinate(point.lat, point.lng);
}

/** Normalise a pair to a `{ lat, lng }` point, or null when it isn't usable.
 *  Lets a call site collapse "parse, validate, coerce" into one expression. */
export function toUsablePoint(lat: unknown, lng: unknown): LatLngLike | null {
  if (!isUsableCoordinate(lat, lng)) return null;
  return { lat: Number(lat), lng: Number(lng) };
}
