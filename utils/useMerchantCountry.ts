// Resolves the merchant's operating country (nnjeim/world row) for the current
// session so a tenant's people — drivers, customers — get their phone dial code
// and country selectors preselected to the merchant's country instead of a
// hardcoded default. Reads `tenant.country_id` off the auth session via
// getMerchantCountryId (`utils/regional`), which rides on every login /
// `/auth/me` payload, so it works on brand-less surfaces (driver panels) where
// the merchant-settings endpoint isn't reachable.

import { useEffect, useState } from 'react';
import { fetchCountries, type WorldCountry } from '../services/world';
import { getMerchantCountryId } from './regional';

export interface MerchantCountryState {
  /** The merchant's country, or null on a legacy session with no country_id. */
  country: WorldCountry | null;
  /** True until the lookup settles. Callers must NOT apply their own fallback
   *  while this is true — a country handed to CountryPhoneInput after it has
   *  already preselected something else is ignored (it only preselects once). */
  loading: boolean;
}

/**
 * Resolve an explicit country id to its country row.
 *
 * The session-based helpers below only serve surfaces signed in AS the
 * merchant. Three others know the merchant's country id but not from a
 * session: the tenant login and forgot-password screens read it off
 * `/auth/tenant-config` before anyone has signed in, and the platform admin
 * console works across merchants, where the session's own tenant is the wrong
 * answer (or absent). They pass the id here instead.
 *
 * Same loading contract as useMerchantCountry: callers must not apply their
 * own fallback while `loading` is true.
 */
export function useCountryById(countryId: number | null | undefined): MerchantCountryState {
  const [state, setState] = useState<MerchantCountryState>(() => ({
    country: null,
    loading: countryId != null && countryId > 0,
  }));

  useEffect(() => {
    if (countryId == null || countryId <= 0) {
      // Covers the id arriving late (tenant config still loading) as well as
      // there being none at all — either way there is nothing to resolve yet.
      setState({ country: null, loading: false });
      return;
    }
    setState((prev) => (prev.loading ? prev : { ...prev, loading: true }));
    let cancelled = false;
    fetchCountries()
      .then((list) => {
        if (!cancelled) setState({ country: list.find((c) => c.id === countryId) ?? null, loading: false });
      })
      .catch((err) => {
        console.error('useCountryById: failed to load countries', err);
        if (!cancelled) setState({ country: null, loading: false });
      });
    return () => { cancelled = true; };
  }, [countryId]);

  return state;
}

/**
 * `defaultCountryIso2` for a phone field whose merchant country is known by
 * id rather than from the session. Undefined while resolving, for the same
 * preselect-once reason as useMerchantPhoneCountryIso2.
 *
 * Falls back to undefined rather than `us` when there is no id: on an admin
 * or pre-session screen, guessing a country is worse than leaving the picker
 * empty for the person to choose.
 */
export function useCountryIso2(countryId: number | null | undefined): string | undefined {
  const { country, loading } = useCountryById(countryId);
  return loading ? undefined : (country?.iso2 ?? undefined);
}

export function useMerchantCountry(): MerchantCountryState {
  // Seeded lazily: with no country_id there's nothing to fetch, so callers
  // never see a loading flash before falling back.
  const [state, setState] = useState<MerchantCountryState>(() => ({
    country: null,
    loading: getMerchantCountryId() != null,
  }));

  useEffect(() => {
    const id = getMerchantCountryId();
    if (id == null) return;
    let cancelled = false;
    // Countries are cached 24 h in localStorage, so this is usually a no-op.
    fetchCountries()
      .then((list) => {
        if (!cancelled) setState({ country: list.find(c => c.id === id) ?? null, loading: false });
      })
      .catch((err) => {
        console.error('useMerchantCountry: failed to load countries', err);
        if (!cancelled) setState({ country: null, loading: false });
      });
    return () => { cancelled = true; };
  }, []);

  return state;
}

/**
 * The value to hand `CountryPhoneInput`'s `defaultCountryIso2` so a phone field
 * opens on the merchant's dial code instead of an empty "Code" picker.
 *
 * Returns `undefined` while the lookup is in flight — deliberately, and this is
 * the whole reason the helper exists. `CountryPhoneInput` preselects exactly
 * once, so a caller that passes its own fallback immediately (`?? 'us'`) wins
 * the race and the real merchant country arrives too late to be applied. Wait
 * for `loading` to settle, then fall back.
 *
 * `us` only stands in for legacy sessions that carry no tenant country.
 */
export function useMerchantPhoneCountryIso2(): string | undefined {
  const { country, loading } = useMerchantCountry();
  return loading ? undefined : (country?.iso2 ?? 'us');
}

export default useMerchantCountry;

/**
 * Props that pin a `CountryPhoneInput` to the merchant's dial code — for the
 * merchant's own people (drivers, customers), whose number is by definition
 * in the merchant's country. Spread onto the input:
 *
 *   <CountryPhoneInput {...useMerchantLockedPhoneCountry()} value={…} onChange={…} />
 *
 * While the country is resolving nothing is pinned (no flash of a wrong
 * code); a legacy tenant with no country keeps a free picker, defaulting the
 * same way `useMerchantPhoneCountryIso2` does. The driver sign-up page pins
 * its picker by hand from `/auth/tenant-config`, since it has no session.
 */
export function useMerchantLockedPhoneCountry(): {
  country: WorldCountry | undefined;
  lockCountry: boolean;
  defaultCountryIso2: string | undefined;
} {
  const { country, loading } = useMerchantCountry();
  if (loading) return { country: undefined, lockCountry: false, defaultCountryIso2: undefined };
  if (country) return { country, lockCountry: true, defaultCountryIso2: undefined };
  return { country: undefined, lockCountry: false, defaultCountryIso2: 'us' };
}

/**
 * `useMerchantLockedPhoneCountry` for screens that know the merchant's
 * country by id rather than from a session — the tenant login and
 * forgot-password pages read it off `/auth/tenant-config` before anyone has
 * signed in. Same contract: nothing pinned while resolving, pinned once
 * known, a free picker (no default) for a tenant with no country.
 */
export function useLockedPhoneCountryById(countryId: number | null | undefined): {
  country: WorldCountry | undefined;
  lockCountry: boolean;
  defaultCountryIso2: string | undefined;
} {
  const { country, loading } = useCountryById(countryId);
  if (loading) return { country: undefined, lockCountry: false, defaultCountryIso2: undefined };
  if (country) return { country, lockCountry: true, defaultCountryIso2: undefined };
  return { country: undefined, lockCountry: false, defaultCountryIso2: undefined };
}
