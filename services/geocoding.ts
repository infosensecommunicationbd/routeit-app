import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import { isUsableCoordinate } from '../utils/coordinates';

/**
 * Address geocoding client.
 *
 * This used to call `https://nominatim.openstreetmap.org` directly from the
 * browser. OSM throttles/blocks anonymous browser traffic, so autocomplete +
 * "pin on map" reverse geocoding intermittently failed with "couldn't reach
 * the address service" (the driver home-address and order pin flows couldn't
 * gather a location). It now goes through our own API (`/api/geocode/*`),
 * which owns OSM's required User-Agent, a 30-day cache, and one polite origin
 * IP — same anonymous access model as the world (countries/states/cities)
 * reference endpoints. The public function signatures are unchanged, so every
 * call-site (AddressInput, MapPickerModal, order wizard, delivery fallbacks…)
 * keeps working without edits.
 */

/** Structured address parts pulled from the geocoder's response. Used by
 *  `AddressInput` to auto-fill the individual fields (street / city / state /
 *  postal / country) when a user picks a search suggestion or confirms a map
 *  pin. */
export interface StructuredAddress {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  /** ISO 3166-1 alpha-2 country code, uppercase. Used to map the country
   *  string to a `country_id` against the world tables when needed. */
  countryCode: string | null;
}

export interface GeocodedLocation {
  lat: number;
  lng: number;
  displayName: string;
  /**
   * Structured address parts. Always populated (empty strings when the
   * geocoder has no match for that field) so callers can read `value.street`
   * without null checks.
   */
  address: StructuredAddress;
  /**
   * True when the result didn't match the full input — we peeled off the
   * leading (more specific) parts of the address until the geocoder found
   * something. Pin sits in roughly the right area but not at the exact
   * street; the UI should warn the user and offer "Pin on map" for an exact
   * placement.
   */
  approximate?: boolean;
  /**
   * The trimmed query that actually produced a match. When `approximate` is
   * true this is shorter than the original input — useful for a "Matched
   * '<city, state>' instead of full address" hint.
   */
  matchedQuery?: string;
}

/**
 * Optional regional bias for forward geocoding. A *soft* preference only — it
 * nudges the geocoder's ranking toward the merchant's area so a genuinely
 * ambiguous local street ("Main St") resolves nearby, but it never excludes a
 * far result: a merchant in LA can still ship to an address in Bangladesh, so
 * the address text (which names its own city/country) is always the final say.
 */
export interface GeocodeBias {
  /** ISO 3166-1 alpha-2 codes (lowercased by us), e.g. ['us']. Constrains
   *  the search to these countries when set. Usually omitted so international
   *  addresses still resolve. */
  countryCodes?: string[];
  /** [west, south, east, north] preferred bounding box — biases ranking
   *  toward this area (sent as a preference, not a hard cut). */
  viewbox?: [number, number, number, number];
}

export interface ReverseGeocodeResult {
  displayName: string;
  address: StructuredAddress;
  /**
   * Where the geocoder's chosen address actually sits — which is NOT always
   * where the user dropped the pin. Nominatim answers a reverse lookup with
   * the nearest thing it knows about, so a pin in an unmapped courtyard comes
   * back labelled with the road outside it.
   *
   * The pin stays the source of truth; this is here purely so a caller can
   * measure the gap and tell the user their label was borrowed from nearby
   * rather than silently substituting it. Null on cached results written
   * before the backend started returning it.
   */
  matchedPoint?: { lat: number; lng: number } | null;
}

/** Thrown when the address service itself couldn't be reached (upstream down,
 *  rate-limited, timed out) — as opposed to answering "nothing is here". The
 *  two need different copy: one is retryable, the other isn't. */
export class GeocoderUnavailableError extends Error {
  constructor() {
    super('The address service is unavailable.');
    this.name = 'GeocoderUnavailableError';
  }
}

/** What every address-search box says when the address service failed (as
 *  opposed to finding no match). */
export const ADDRESS_SEARCH_UNAVAILABLE_MESSAGE =
  'Address search is unavailable right now. Enter the address manually.';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

// Client-side caches keep a session's repeated lookups off the network even
// though the server also caches — a picked suggestion re-render or a pin the
// user nudges back and forth shouldn't re-hit the API.
const searchCache = new Map<string, GeocodedLocation | null>();
const reverseStructuredCache = new Map<string, ReverseGeocodeResult | null>();

/* ------------------------------------------------------------------ */
/*  Backend payload shapes (snake_case) → mapped to the camelCase      */
/*  interfaces above.                                                   */
/* ------------------------------------------------------------------ */

interface BackendAddress {
  street: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  country_code: string | null;
}

interface BackendSearchRow {
  lat: number;
  lng: number;
  display_name: string;
  address: BackendAddress;
}

interface BackendReverseResult {
  display_name: string;
  address: BackendAddress;
  /** Coordinates of the matched feature. Optional — 30-day cache entries
   *  written before this field existed simply omit it. */
  lat?: number | null;
  lng?: number | null;
}

const EMPTY_STRUCTURED: StructuredAddress = {
  street: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
  countryCode: null,
};

function toStructured(a: BackendAddress | null | undefined): StructuredAddress {
  if (!a) return { ...EMPTY_STRUCTURED };
  return {
    street: a.street ?? '',
    city: a.city ?? '',
    state: a.state ?? '',
    postalCode: a.postal_code ?? '',
    country: a.country ?? '',
    countryCode: a.country_code ?? null,
  };
}

async function geocodeGet<T>(path: string, signal: AbortSignal | undefined, label: string): Promise<T> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    { method: 'GET', headers: { Accept: 'application/json' }, signal },
    { label },
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || payload.data === undefined) {
    throw new Error(payload.message || `Geocoding request failed (${label})`);
  }
  return payload.data as T;
}

/**
 * Multi-result search for the AddressInput autocomplete dropdown. Returns
 * up to `limit` matches with both lat/lng and the structured parts so the
 * UI can show a list and auto-fill all fields when the user picks one.
 */
export async function searchAddresses(
  query: string,
  options: { limit?: number; signal?: AbortSignal } = {},
): Promise<GeocodedLocation[]> {
  const trimmed = query.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 3) return [];
  const limit = Math.max(1, Math.min(options.limit ?? 5, 10));
  const params = new URLSearchParams({ q: trimmed, limit: String(limit) });
  const data = await geocodeGet<{ results: BackendSearchRow[]; unavailable?: boolean }>(
    `/geocode/search?${params.toString()}`,
    options.signal,
    'address search',
  );
  // An empty list with `unavailable` means the address service failed — not
  // that nothing matches. Throwing lets the caller say so (same signal as the
  // reverse lookup); a genuine no-match still returns [].
  if ((data.results ?? []).length === 0 && data.unavailable) {
    throw new GeocoderUnavailableError();
  }
  return (data.results ?? [])
    // A result the geocoder couldn't actually place (0,0 / out-of-range) is a
    // miss, not a suggestion — offering it puts the user's address in the
    // ocean the moment they click it.
    .filter((r) => isUsableCoordinate(r.lat, r.lng))
    .map((r) => ({
      lat: r.lat,
      lng: r.lng,
      displayName: r.display_name,
      address: toStructured(r.address),
      matchedQuery: trimmed,
    }));
}

// Single best-match search — one round-trip, no fallback logic. Used by
// `geocodeAddress` below for both the exact attempt and each progressive
// fallback. Returns null when the geocoder has no match for this exact query.
async function searchBest(
  query: string,
  signal: AbortSignal | undefined,
  bias?: GeocodeBias,
): Promise<GeocodedLocation | null> {
  const params = new URLSearchParams({ q: query, limit: '5' });
  if (bias?.countryCodes && bias.countryCodes.length > 0) {
    params.set('country_codes', bias.countryCodes.map((c) => c.toLowerCase()).join(','));
  }
  if (bias?.viewbox) {
    params.set('viewbox', bias.viewbox.join(','));
  }
  const data = await geocodeGet<{ results: BackendSearchRow[]; unavailable?: boolean }>(
    `/geocode/search?${params.toString()}`,
    signal,
    'address geocode',
  );
  // Service failure, not "no match": throw so geocodeAddress neither caches the
  // miss nor walks its fallbacks against a dead service.
  if ((data.results ?? []).length === 0 && data.unavailable) {
    throw new GeocoderUnavailableError();
  }
  // Take the best result we can actually place. Skipping the unusable ones
  // rather than trusting index 0 means a geocoder that answers with a 0,0 row
  // reads as "no match" — the outcome every caller already handles — instead
  // of persisting Null Island as a successful geocode.
  const first = (data.results ?? []).find((r) => isUsableCoordinate(r.lat, r.lng));
  if (!first) return null;
  return {
    lat: first.lat,
    lng: first.lng,
    displayName: first.display_name,
    address: toStructured(first.address),
  };
}

export async function geocodeAddress(query: string, signal?: AbortSignal, bias?: GeocodeBias): Promise<GeocodedLocation | null> {
  const normalizedQuery = query.trim().replace(/\s+/g, ' ');
  if (!normalizedQuery) return null;

  // The bias (country / viewbox) changes result ranking, so it's part of the
  // cache identity — otherwise a biased and an unbiased lookup of the same text
  // would collide.
  const biasKey = bias
    ? `|${(bias.countryCodes ?? []).join(',')}|${(bias.viewbox ?? []).map((n) => n.toFixed(1)).join(',')}`
    : '';
  const cacheKey = normalizedQuery.toLowerCase() + biasKey;
  if (searchCache.has(cacheKey)) {
    return searchCache.get(cacheKey) ?? null;
  }

  // Try the full query first — that's what the user typed and is the only
  // result that should come back without an `approximate` flag.
  const exact = await searchBest(normalizedQuery, signal, bias);
  if (exact) {
    const result: GeocodedLocation = { ...exact, matchedQuery: normalizedQuery };
    searchCache.set(cacheKey, result);
    return result;
  }

  // Best-effort fallback: addresses are usually written specific → general
  // ("123 main st, suite 4, Phnom Penh, Cambodia"). When the full query
  // doesn't resolve (typo, fake suite, or apartment number the geocoder doesn't
  // index), peel off leading segments and retry. The first match wins and is
  // flagged `approximate: true` so the UI can warn the user the pin sits in
  // roughly the right neighborhood, not at the exact street. A final "trailing
  // token" attempt (likely the postal code) lets "state 12345" resolve via the
  // bare "12345". Capped at 4 retries to keep the latency budget bounded.
  const segments = normalizedQuery.split(',').map((s) => s.trim()).filter(Boolean);
  const candidates: string[] = [];
  for (let drop = 1; drop < segments.length; drop++) {
    const candidate = segments.slice(drop).join(', ');
    if (candidate) candidates.push(candidate);
  }
  const lastSegment = segments[segments.length - 1] ?? '';
  const lastToken = lastSegment.split(/\s+/).filter(Boolean).pop() ?? '';
  if (lastToken && lastToken !== lastSegment && !candidates.includes(lastToken)) {
    candidates.push(lastToken);
  }

  for (const candidate of candidates.slice(0, 4)) {
    if (signal?.aborted) break;
    const match = await searchBest(candidate, signal, bias);
    if (match) {
      const result: GeocodedLocation = { ...match, approximate: true, matchedQuery: candidate };
      searchCache.set(cacheKey, result);
      return result;
    }
  }

  // Don't cache misses — a miss usually means an unrecognized address and
  // we'd rather pay one extra round-trip on a future render than poison the
  // cache for the rest of the session.
  return null;
}

export async function reverseGeocodeCoordinates(coords: { lat: number; lng: number }, signal?: AbortSignal): Promise<string | null> {
  const result = await reverseGeocodeStructured(coords, signal);
  return result?.displayName ?? null;
}

/**
 * Reverse geocode that also returns the structured address fields. Used by
 * `AddressInput` after a map-pin confirm so all the individual fields
 * (street / city / state / postal / country) auto-fill from the pinned
 * coordinates. The precise→broad zoom ladder that fills city/postcode on
 * sparse rural pins now runs server-side (see `NominatimGeocoder`).
 */
export async function reverseGeocodeStructured(
  coords: { lat: number; lng: number },
  signal?: AbortSignal,
  options?: {
    /** Skip the session cache. Used by the "Try again" affordance so a retry
     *  after a failed lookup actually re-hits the network — the cache stores
     *  nulls, so without this a retry silently returned the same miss. */
    force?: boolean;
  },
): Promise<ReverseGeocodeResult | null> {
  // Never ask the geocoder to name a point that isn't a place. It would
  // happily answer "Atlantic Ocean" for 0,0 and that label would then be
  // written into an address field as though someone had chosen it.
  if (!isUsableCoordinate(coords.lat, coords.lng)) return null;

  const cacheKey = `${coords.lat.toFixed(6)},${coords.lng.toFixed(6)}`;
  if (!options?.force && reverseStructuredCache.has(cacheKey)) {
    return reverseStructuredCache.get(cacheKey) ?? null;
  }

  const params = new URLSearchParams({ lat: String(coords.lat), lng: String(coords.lng) });
  const data = await geocodeGet<{ result: BackendReverseResult | null; unavailable?: boolean }>(
    `/geocode/reverse?${params.toString()}`,
    signal,
    'reverse geocode',
  );
  if (!data.result && data.unavailable) {
    // The geocoder is down, not silent about this point. Throwing routes the
    // caller into its "service unreachable, try again" branch instead of
    // "this location has no address", and nothing is cached so a retry works.
    throw new GeocoderUnavailableError();
  }
  const mapped: ReverseGeocodeResult | null = data.result
    ? {
        displayName: data.result.display_name,
        address: toStructured(data.result.address),
        matchedPoint: isUsableCoordinate(data.result.lat, data.result.lng)
          ? { lat: Number(data.result.lat), lng: Number(data.result.lng) }
          : null,
      }
    : null;
  reverseStructuredCache.set(cacheKey, mapped);
  return mapped;
}
