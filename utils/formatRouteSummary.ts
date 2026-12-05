/**
 * Distance / duration formatters shared by every map surface that shows
 * a route summary — Add Order route step, Deliveries live tracking,
 * Order Details inline + track modal. Centralising the rules here keeps
 * the same value from rendering as `12858 km` on one screen and
 * `12,858 km` on another, or `~146 min` vs `2h 26m` for the same ETA.
 *
 *   distance: under 1 km in metres (`850 m`); under 10 km with one
 *             decimal (`3.4 km`); rounded to integer past that (`12 km`).
 *   duration: under 1 h in minutes (`14 min`); past that as `Xh Ym`,
 *             dropping the minutes part on round hours (`2h`).
 */

/**
 * Beyond this a distance is almost certainly a geocode error (e.g. a
 * cross-continent pair from a bad test address); surfaces render '–'
 * rather than an absurd intercontinental total.
 *
 * Sized for the COMBINED journey the compact Distance/ETA cells now show —
 * driver → pickup → dropoff(s) before pickup — which is roughly twice a
 * single delivery leg. 3000 km still rejects the ~12 000 km intercontinental
 * garbage while letting a real combined total (e.g. 983 + 447 km) display.
 */
export const IMPLAUSIBLE_ROUTE_KM = 3000;

/**
 * `approximate` marks a straight-line estimate (no road route resolved yet or
 * available) with a leading "≈" so it is never mistaken for a road distance.
 * Every surface passes the same flag for the same order, so the figure reads
 * identically everywhere.
 */
export const formatRouteDistance = (km?: number | null, approximate = false): string => {
  if (km == null || !Number.isFinite(km) || km <= 0) return '–';
  const body = km < 1
    ? `${Math.round(km * 1000)} m`
    : km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km).toLocaleString()} km`;
  return approximate ? `≈ ${body}` : body;
};

export const formatRouteDuration = (min?: number | null): string => {
  if (min == null || !Number.isFinite(min) || min <= 0) return '–';
  if (min < 60) return `${Math.round(min)} min`;
  const hours = Math.floor(min / 60);
  const mins = Math.round(min % 60);
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
};

/**
 * ETA label + colour for an order row/card — the single source both the
 * merchant Orders cards and the customer "My orders" cards use, so the same
 * order reads with the same words AND the same colour on both surfaces.
 *
 * Terminal orders report their outcome instead of a countdown; a missing ETA
 * reports "Not available" rather than a fabricated number (real data only).
 * Colour bands: <=10 min amber (arriving), >30 min muted, otherwise brand blue.
 */
export const orderEtaLabel = (
  status: string | null | undefined,
  etaMinutes: number | null | undefined,
): { text: string; cls: string } => {
  if (status === 'delivered') return { text: 'Delivered', cls: 'text-emerald-600' };
  if (status === 'cancelled') return { text: 'Cancelled', cls: 'text-gray-400' };
  if (etaMinutes == null || !Number.isFinite(etaMinutes)) return { text: 'Not available', cls: 'text-gray-400' };
  const sign = etaMinutes < 0 ? '-' : '';
  const text = `~${sign}${formatRouteDuration(Math.abs(etaMinutes))}`;
  if (etaMinutes <= 10) return { text, cls: 'text-amber-600' };
  if (etaMinutes > 30) return { text, cls: 'text-gray-500' };
  return { text, cls: 'text-[#2548AB]' };
};

/** Single-line "distance · ETA" pair used in collapsed pills and tight
 *  headers. Returns null when neither value is renderable so callers can
 *  conditionally show / hide the line. */
export const formatRouteSummary = (
  distanceKm?: number | null,
  durationMin?: number | null,
  approximate = false,
): string | null => {
  const d = formatRouteDistance(distanceKm, approximate);
  const t = formatRouteDuration(durationMin);
  if (d === '–' && t === '–') return null;
  if (d === '–') return t;
  if (t === '–') return d;
  return `${d} · ${t}`;
};
