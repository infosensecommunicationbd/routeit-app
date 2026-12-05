import { fetchWithDiagnostics, parseApiEnvelope } from './http';

/**
 * Client for the nnjeim/world public endpoints on the API.
 * Countries/states/cities are global reference data so these calls are
 * anonymous (no Bearer token, no X-Tenant-Domain header) and cached in
 * localStorage for 24 h. Callers typed against the shapes below.
 */

export interface WorldCountry {
  id: number;
  iso2: string;
  iso3: string;
  name: string;
  phone_code: string;
  emoji?: string;
}

export interface WorldState {
  id: number;
  country_id: number;
  country_code: string;
  name: string;
}

export interface WorldCity {
  id: number;
  state_id: number;
  name: string;
}

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
/**
 * Version suffix on the cache key. Bump when the API response shape changes
 * OR when we need to invalidate stale caches (e.g. old empty-array caches
 * written before world:install populated the DB).
 */
const CACHE_PREFIX = 'routeit_world_v2';

interface CacheEntry<T> {
  ts: number;
  data: T;
}

function readCache<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}:${key}`);
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheEntry<T>;
    if (Date.now() - entry.ts > CACHE_TTL_MS) return null;
    // Don't serve an empty-array cache — the API was likely unseeded when the
    // entry was written. Re-fetch so the data shows up once the DB is seeded.
    if (Array.isArray(entry.data) && entry.data.length === 0) return null;
    return entry.data;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  // Never cache an empty array — it just masks a transient failure.
  if (Array.isArray(data) && data.length === 0) return;
  try {
    const entry: CacheEntry<T> = { ts: Date.now(), data };
    window.localStorage.setItem(`${CACHE_PREFIX}:${key}`, JSON.stringify(entry));
  } catch {
    // quota — silently ignore
  }
}

async function getJson<T>(path: string, label: string): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  }, { label });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || payload.data === undefined) {
    throw new Error(payload.message || `Failed to fetch ${label}`);
  }
  return payload.data as T;
}

/** All countries, sorted by name, cached 24 h. */
export async function fetchCountries(): Promise<WorldCountry[]> {
  const cached = readCache<WorldCountry[]>('countries');
  if (cached) return cached;

  const data = await getJson<WorldCountry[]>(
    '/countries?fields=id,iso2,iso3,name,phone_code,emoji',
    'world countries',
  );
  const sorted = [...data].sort((a, b) => a.name.localeCompare(b.name));
  writeCache('countries', sorted);
  return sorted;
}

/** States for a country, cached 24 h per country. */
export async function fetchStates(countryId: number): Promise<WorldState[]> {
  if (!countryId) return [];
  const cacheKey = `states:${countryId}`;
  const cached = readCache<WorldState[]>(cacheKey);
  if (cached) return cached;

  const data = await getJson<WorldState[]>(
    `/states?filters[country_id]=${countryId}&fields=id,name,country_id,country_code`,
    `world states country=${countryId}`,
  );
  const sorted = [...data].sort((a, b) => a.name.localeCompare(b.name));
  writeCache(cacheKey, sorted);
  return sorted;
}

/** Cities for a state, cached 24 h per state. */
export async function fetchCities(stateId: number): Promise<WorldCity[]> {
  if (!stateId) return [];
  const cacheKey = `cities:${stateId}`;
  const cached = readCache<WorldCity[]>(cacheKey);
  if (cached) return cached;

  const data = await getJson<WorldCity[]>(
    `/cities?filters[state_id]=${stateId}&fields=id,name,state_id`,
    `world cities state=${stateId}`,
  );
  const sorted = [...data].sort((a, b) => a.name.localeCompare(b.name));
  writeCache(cacheKey, sorted);
  return sorted;
}

/** Phone-code dropdown option shape shared by CountryPhoneInput. */
export interface PhoneCodeOption {
  id: number;
  iso2: string;
  name: string;
  phone_code: string;
  emoji?: string;
}

/** Synchronous lookup helpers — useful for rendering stored IDs back into names. */
export function findCountryById(countries: WorldCountry[], id: number | null | undefined): WorldCountry | null {
  if (!id) return null;
  return countries.find(c => c.id === id) || null;
}

/**
 * Pick the city a geocoded name refers to. Order: exact (case-insensitive,
 * trimmed) match, then "<name> city" / the name without a trailing " city",
 * then a contained match in either direction preferring the name closest in
 * length — never the first fuzzy hit ("New York" must not become
 * "East New York").
 */
export function matchCityByName<T extends { name: string }>(cities: T[], rawNeedle: string): T | null {
  const needle = rawNeedle.trim().toLowerCase();
  if (!needle) return null;
  const lower = (c: T) => c.name.trim().toLowerCase();

  const exact = cities.find((c) => lower(c) === needle);
  if (exact) return exact;

  const base = needle.replace(/\s+city$/, '');
  const aliases = new Set([`${base} city`, base]);
  const alias = cities.find((c) => aliases.has(lower(c)));
  if (alias) return alias;

  let best: T | null = null;
  let bestGap = Infinity;
  for (const c of cities) {
    const n = lower(c);
    if (!n || !(n.includes(needle) || needle.includes(n))) continue;
    const gap = Math.abs(n.length - needle.length);
    if (gap < bestGap) {
      best = c;
      bestGap = gap;
    }
  }
  return best;
}

/**
 * Resolve country / state / city *names* (e.g. from a Nominatim reverse
 * geocode) into their world-table FK ids. Used by `AddressInput` after a
 * map pin or autocomplete pick so the structured dropdowns can pre-select
 * the matching country / state / city without making the user re-pick.
 *
 * Matching is case-insensitive and tolerates trailing punctuation. The
 * country lookup prefers an exact `iso2` match when one is supplied (the
 * authoritative ISO code from Nominatim's `country_code` field) — the
 * name match is the fallback for free-text inputs.
 */
export async function resolveLocationByNames(input: {
  countryCode?: string | null;
  countryName?: string | null;
  stateName?: string | null;
  cityName?: string | null;
}): Promise<{
  country_id: number | null;
  country_name: string;
  state_id: number | null;
  state_name: string;
  city_id: number | null;
  city_name: string;
}> {
  const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase();
  const isoNeedle = (input.countryCode ?? '').trim().toUpperCase();
  const countryNeedle = norm(input.countryName);

  const countries = await fetchCountries().catch(() => [] as WorldCountry[]);
  const country = countries.find((c) => isoNeedle && c.iso2.toUpperCase() === isoNeedle)
    ?? countries.find((c) => countryNeedle && c.name.toLowerCase() === countryNeedle)
    ?? null;

  if (!country) {
    return {
      country_id: null,
      country_name: input.countryName ?? '',
      state_id: null,
      state_name: input.stateName ?? '',
      city_id: null,
      city_name: input.cityName ?? '',
    };
  }

  const stateNeedle = norm(input.stateName);
  const states = stateNeedle ? await fetchStates(country.id).catch(() => [] as WorldState[]) : [];
  const state = states.find((s) => s.name.toLowerCase() === stateNeedle)
    // Fallback: state names from Nominatim sometimes differ slightly
    // (e.g. "Phnom Penh" vs "Phnom penh province"). Try a contains match.
    ?? states.find((s) => stateNeedle && s.name.toLowerCase().includes(stateNeedle))
    ?? states.find((s) => stateNeedle && stateNeedle.includes(s.name.toLowerCase()))
    ?? null;

  if (!state) {
    return {
      country_id: country.id,
      country_name: country.name,
      state_id: null,
      state_name: input.stateName ?? '',
      city_id: null,
      city_name: input.cityName ?? '',
    };
  }

  const cityNeedle = norm(input.cityName);
  const cities = cityNeedle ? await fetchCities(state.id).catch(() => [] as WorldCity[]) : [];
  const city = matchCityByName(cities, cityNeedle);

  return {
    country_id: country.id,
    country_name: country.name,
    state_id: state.id,
    state_name: state.name,
    city_id: city?.id ?? null,
    city_name: city?.name ?? (input.cityName ?? ''),
  };
}

/**
 * Parse a phone string like "+85512345678" into { code, number }.
 * Matches longest phone_code that prefixes the digits.
 */
/**
 * Several countries share one dial code (+1 is the United States, Canada and
 * most of the Caribbean). When nothing says which one a number belongs to,
 * the flag shown is the code's main country — a US merchant's "+1" used to
 * show Anguilla's flag, simply because it sorts first.
 */
const PRIMARY_COUNTRY_FOR_DIAL_CODE: Record<string, string> = {
  '1': 'US', '7': 'RU', '44': 'GB', '61': 'AU', '64': 'NZ', '47': 'NO', '358': 'FI', '39': 'IT', '212': 'MA',
  '262': 'RE', '590': 'GP', '599': 'CW',
};

/**
 * `preferIso2`: the country the caller expects (the merchant's own, a sibling
 * country picker). It wins among countries that share the matched dial code.
 */
export function splitE164(
  phoneWithPlus: string,
  countries: WorldCountry[],
  preferIso2?: string | null,
): { code: string; number: string; country: WorldCountry | null } {
  if (!phoneWithPlus || !phoneWithPlus.startsWith('+')) {
    return { code: '', number: phoneWithPlus.replace(/\+/g, ''), country: null };
  }
  const digits = phoneWithPlus.slice(1).replace(/\D/g, '');
  const codeOf = (c: WorldCountry) => String(c.phone_code || '').replace(/\D/g, '');
  // Try longest codes first so +1 doesn't steal +1242 (Bahamas).
  const sorted = [...countries].sort((a, b) => codeOf(b).length - codeOf(a).length);
  const first = sorted.find((c) => codeOf(c) && digits.startsWith(codeOf(c)));
  if (!first) return { code: '', number: digits, country: null };

  const code = codeOf(first);
  const sharing = countries.filter((c) => codeOf(c) === code);
  const byIso = (iso?: string | null) =>
    (iso ? sharing.find((c) => c.iso2?.toUpperCase() === iso.toUpperCase()) : undefined);
  const country = byIso(preferIso2) ?? byIso(PRIMARY_COUNTRY_FOR_DIAL_CODE[code]) ?? first;
  return { code, number: digits.slice(code.length), country };
}

/** Compose an E.164-ish phone: `+{code}{number}` with digits only. */
export function joinE164(code: string, number: string): string {
  const c = String(code || '').replace(/\D/g, '');
  const n = String(number || '').replace(/\D/g, '');
  if (!c || !n) return '';
  return `+${c}${n}`;
}
