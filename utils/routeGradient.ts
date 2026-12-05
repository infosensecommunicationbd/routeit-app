/**
 * Gradient route helpers.
 *
 * Both the Leaflet and Google Maps renderers expose a single-colour polyline
 * API. To draw a smooth Uber-style gradient along a route we sample the path
 * at a fixed cadence and emit one short polyline per sample, each filled with
 * a colour interpolated between the gradient endpoints. With ~40 segments
 * per leg the gradient reads as continuous at every zoom level, while
 * staying cheap enough to redraw on every prop change.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

export interface GradientStops {
  /** Colour at the start of the route (closest to the driver / origin pin). */
  from: string;
  /** Colour at the end of the route (closest to the destination pin). */
  to: string;
}

export interface GradientSegment {
  points: [LatLng, LatLng];
  color: string;
}

/**
 * Default gradient palettes for each route role. These match the pin
 * gradients so the line visually flows out of the origin pin and into the
 * destination pin.
 */
export const ROUTE_GRADIENTS = {
  // Every active leg gradient now terminates at brand blue (`#2548AB`)
  // so route lines on every map surface match Add Order's flat brand
  // blue. Earlier the driver-leg used sky blue (`#0EA5E9`) and the
  // multi-stop leg used bright cyan (`#22D3EE`); the merchant flagged
  // both as visually inconsistent with the create-order map's deep
  // blue, so all three roles now share the same end colour. The gradient
  // is still navy → brand blue (rather than flat) for renderers that
  // can draw a smooth gradient — Leaflet does, Google flattens to the
  // `.to` colour either way.
  driverToPickup: { from: '#1E3A8A', to: '#2548AB' }, // deep navy → brand blue
  pickupToDropoff: { from: '#1E3A8A', to: '#2548AB' }, // deep navy → brand blue
  multiStop: { from: '#1E3A8A', to: '#2548AB' }, // deep navy → brand blue
} as const;

const HEX_RE = /^#?([a-f\d]{3}|[a-f\d]{6})$/i;

const parseHex = (hex: string): [number, number, number] | null => {
  const match = HEX_RE.exec(hex.trim());
  if (!match) return null;
  let raw = match[1];
  if (raw.length === 3) raw = raw.split('').map((c) => c + c).join('');
  const num = parseInt(raw, 16);
  return [(num >> 16) & 0xff, (num >> 8) & 0xff, num & 0xff];
};

const toHex = (n: number): string => {
  const clamped = Math.max(0, Math.min(255, Math.round(n)));
  return clamped.toString(16).padStart(2, '0');
};

/**
 * Linearly interpolates between two hex colours and returns a `#rrggbb`
 * string. Falls back to the start colour if either input is unparseable.
 */
export function lerpColor(from: string, to: string, t: number): string {
  const a = parseHex(from);
  const b = parseHex(to);
  if (!a || !b) return from;
  const clamped = Math.max(0, Math.min(1, t));
  const r = a[0] + (b[0] - a[0]) * clamped;
  const g = a[1] + (b[1] - a[1]) * clamped;
  const bl = a[2] + (b[2] - a[2]) * clamped;
  return `#${toHex(r)}${toHex(g)}${toHex(bl)}`;
}

/**
 * Splits a polyline into segments along its arc length and returns a list of
 * `[start, end]` pairs each tagged with an interpolated colour. Adjacent
 * segments share an endpoint, which combined with rounded line caps produces
 * a seamless gradient with no hairline gaps.
 *
 * When the input already has at least `segmentCount` edges (typical for
 * road-snapped routes from the routing service — they return hundreds of
 * vertices along curves), each input edge becomes one gradient segment so
 * the colour follows the actual road geometry instead of cutting corners
 * through a downsampled approximation. For sparse inputs (e.g. a 2-point
 * preview), the path is densified to `segmentCount` samples so the gradient
 * still reads as continuous instead of stepped between a handful of vertices.
 */
export function buildGradientSegments(
  points: LatLng[],
  stops: GradientStops,
  segmentCount: number = 40,
): GradientSegment[] {
  if (points.length < 2 || segmentCount < 1) return [];

  // Cumulative euclidean distance along the path. Lat/lng aren't equal-area
  // but for the purpose of evenly distributing colour stops along a route
  // this approximation is close enough — and keeps the helper free of
  // expensive trig.
  const cumulative: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].lng - points[i - 1].lng;
    const dy = points[i].lat - points[i - 1].lat;
    cumulative.push(cumulative[i - 1] + Math.hypot(dx, dy));
  }
  const total = cumulative[cumulative.length - 1];
  if (total === 0) return [];

  // Dense input: emit one segment per existing edge so the gradient line
  // tracks the polyline exactly. Without this, a 1000-vertex road route
  // would be downsampled to 40 straight segments that visibly cut corners
  // (and drift away from the white casing rendered from the same points).
  if (points.length - 1 >= segmentCount) {
    const segments: GradientSegment[] = [];
    for (let i = 1; i < points.length; i++) {
      const midDist = (cumulative[i - 1] + cumulative[i]) / 2;
      segments.push({
        points: [points[i - 1], points[i]],
        color: lerpColor(stops.from, stops.to, midDist / total),
      });
    }
    return segments;
  }

  const sampleAt = (target: number): LatLng => {
    if (target <= 0) return points[0];
    if (target >= total) return points[points.length - 1];
    let i = 1;
    while (i < cumulative.length && cumulative[i] < target) i++;
    const segLen = cumulative[i] - cumulative[i - 1];
    const t = segLen > 0 ? (target - cumulative[i - 1]) / segLen : 0;
    const a = points[i - 1];
    const b = points[i];
    return {
      lat: a.lat + (b.lat - a.lat) * t,
      lng: a.lng + (b.lng - a.lng) * t,
    };
  };

  const segments: GradientSegment[] = [];
  let prev = sampleAt(0);
  for (let s = 1; s <= segmentCount; s++) {
    const next = sampleAt((total * s) / segmentCount);
    // Colour each segment at its midpoint so the gradient feels balanced
    // (the first segment isn't 100 % `from`, the last isn't 100 % `to`).
    const tMid = (s - 0.5) / segmentCount;
    segments.push({
      points: [prev, next],
      color: lerpColor(stops.from, stops.to, tMid),
    });
    prev = next;
  }
  return segments;
}
