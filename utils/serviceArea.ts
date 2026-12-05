export interface ServiceAreaPolygon {
  /** Outer ring + optional inner rings (holes), in lat/lng. */
  rings: Array<Array<{ lat: number; lng: number }>>;
}

/**
 * Point-in-polygon test using the standard ray-casting algorithm. Supports
 * polygons with holes — a point is "inside" if it's inside the outer ring
 * but outside every hole.
 *
 * Lat/lng is treated as planar (no projection). For city-scale delivery
 * polygons this is fine; the error compounds slowly enough that a polygon
 * authored on a leaflet map with the same lat/lng convention agrees with
 * what the user sees on screen.
 */
export function isPointInPolygon(
  point: { lat: number; lng: number },
  polygon: ServiceAreaPolygon,
): boolean {
  const [outer, ...holes] = polygon.rings;
  if (!outer || outer.length < 3) return false;
  if (!ringContains(outer, point)) return false;
  for (const hole of holes) {
    if (ringContains(hole, point)) return false;
  }
  return true;
}

/** True when `point` is inside any of the supplied polygons. */
export function isPointInAnyPolygon(
  point: { lat: number; lng: number },
  polygons: ServiceAreaPolygon[],
): boolean {
  return polygons.some((p) => isPointInPolygon(point, p));
}

function ringContains(ring: Array<{ lat: number; lng: number }>, point: { lat: number; lng: number }): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].lng;
    const yi = ring[i].lat;
    const xj = ring[j].lng;
    const yj = ring[j].lat;
    const intersect =
      yi > point.lat !== yj > point.lat &&
      point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
