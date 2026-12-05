import { haversineDistanceKm } from '../services/routing';

export interface StopPoint {
  lat: number;
  lng: number;
}

export interface OptimizedRoute<T extends StopPoint> {
  /** Stops in their new order (the input array, reordered). */
  ordered: T[];
  /** Indices into the original `stops` array, in the optimised order. */
  indexOrder: number[];
  /** Total straight-line distance for the new order, including the
   *  origin → first leg. Useful for computing savings vs the input order. */
  totalDistanceKm: number;
}

/**
 * Cheap multi-stop reorder for the Add Order wizard. Pickup is fixed —
 * only the dropoffs are reordered.
 *
 * Strategy:
 *   • For ≤ 7 stops, brute-force every permutation (≤ 5040). Cheap and
 *     guaranteed optimal under the Haversine cost (which doesn't capture
 *     real road costs but tracks them well enough for a "what order should
 *     I run these in?" hint).
 *   • For 8 + stops, nearest-neighbour seed → 2-opt refinement. Polynomial,
 *     near-optimal in practice for the small fleets we expect.
 *
 * Cost is open-loop (origin → s₁ → s₂ → … → sₙ). We don't return to the
 * origin because deliveries don't loop back. If a future feature needs a
 * round trip, add a `closeLoop` flag and add the haversine back to origin.
 */
export function optimizeStops<T extends StopPoint>(
  origin: StopPoint,
  stops: T[],
): OptimizedRoute<T> {
  if (stops.length === 0) {
    return { ordered: [], indexOrder: [], totalDistanceKm: 0 };
  }
  if (stops.length === 1) {
    return {
      ordered: [stops[0]],
      indexOrder: [0],
      totalDistanceKm: haversineDistanceKm(origin, stops[0]),
    };
  }

  const indexOrder =
    stops.length <= 7 ? bruteForceOrder(origin, stops) : twoOptRefine(nearestNeighbourOrder(origin, stops), origin, stops);
  const ordered = indexOrder.map((i) => stops[i]);
  const totalDistanceKm = computeTotal(origin, ordered);
  return { ordered, indexOrder, totalDistanceKm };
}

/** Total open-loop Haversine distance for an ordered set of stops, starting
 *  from `origin`. */
export function computeTotal(origin: StopPoint, stops: StopPoint[]): number {
  let total = 0;
  let prev: StopPoint = origin;
  for (const stop of stops) {
    total += haversineDistanceKm(prev, stop);
    prev = stop;
  }
  return total;
}

function bruteForceOrder(origin: StopPoint, stops: StopPoint[]): number[] {
  const indices = stops.map((_, i) => i);
  let best = indices.slice();
  let bestCost = computeTotal(
    origin,
    best.map((i) => stops[i]),
  );
  permute(indices, 0, (perm) => {
    const cost = computeTotal(
      origin,
      perm.map((i) => stops[i]),
    );
    if (cost < bestCost) {
      bestCost = cost;
      best = perm.slice();
    }
  });
  return best;
}

function permute(arr: number[], start: number, visit: (perm: number[]) => void): void {
  if (start === arr.length - 1) {
    visit(arr);
    return;
  }
  for (let i = start; i < arr.length; i++) {
    [arr[start], arr[i]] = [arr[i], arr[start]];
    permute(arr, start + 1, visit);
    [arr[start], arr[i]] = [arr[i], arr[start]];
  }
}

function nearestNeighbourOrder(origin: StopPoint, stops: StopPoint[]): number[] {
  const remaining = stops.map((_, i) => i);
  const out: number[] = [];
  let from: StopPoint = origin;
  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < remaining.length; i++) {
      const cand = stops[remaining[i]];
      const d = haversineDistanceKm(from, cand);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const next = remaining.splice(bestIdx, 1)[0];
    out.push(next);
    from = stops[next];
  }
  return out;
}

function twoOptRefine(seed: number[], origin: StopPoint, stops: StopPoint[]): number[] {
  let order = seed.slice();
  let improved = true;
  let bestCost = computeTotal(
    origin,
    order.map((i) => stops[i]),
  );
  // Bound iterations so we never spin on large inputs. 50 passes is plenty
  // for the fleet sizes we expect (≤ 30 stops). Each pass is O(n²).
  let pass = 0;
  while (improved && pass < 50) {
    improved = false;
    pass++;
    for (let i = 0; i < order.length - 1; i++) {
      for (let k = i + 1; k < order.length; k++) {
        const candidate = order
          .slice(0, i)
          .concat(order.slice(i, k + 1).reverse())
          .concat(order.slice(k + 1));
        const candCost = computeTotal(
          origin,
          candidate.map((i) => stops[i]),
        );
        if (candCost + 1e-9 < bestCost) {
          bestCost = candCost;
          order = candidate;
          improved = true;
        }
      }
    }
  }
  return order;
}
