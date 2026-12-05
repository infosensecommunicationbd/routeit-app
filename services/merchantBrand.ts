import { useEffect, useState } from 'react';
import { fetchMerchantSettings, resolveMerchantLogoUrl } from './settings';
import { getAuthSession } from './auth';

export interface MerchantBrand {
  /** Business name shown as the label header. Falls back to the tenant name in the session if the profile fetch fails. */
  name: string;
  /** Optional tagline shown under the business name. Null / empty → render nothing. */
  tagline: string | null;
  /** Resolved absolute URL for the merchant logo, or null when no logo is uploaded. Used as the pickup-pin avatar on the map. */
  logoUrl: string | null;
  /** ISO 4217 currency code (e.g. "USD", "BDT"). Used by the label renderer to format COD amounts. */
  currency: string;
  /** Merchant address — surfaced in invoice headers. Null when the merchant has not filled it in. */
  address: string | null;
  /** Merchant contact phone — surfaced in invoice headers. */
  phone: string | null;
  /** Merchant contact email — surfaced in invoice headers. */
  email: string | null;
  /** Optional merchant website — surfaced in invoice headers when set. */
  website: string | null;
  /** Merchant IANA timezone (e.g. "America/New_York"). Fallback source for
   *  `getMerchantTimezone()` on merchant surfaces before the session refresh.
   *  Empty string when unknown — callers fall back to the backend default. */
  timezone: string;
}

let cached: MerchantBrand | null = null;
let inflight: Promise<MerchantBrand> | null = null;

function fallbackFromSession(): MerchantBrand {
  const session = getAuthSession();
  return {
    name: session?.tenant?.name ?? '',
    tagline: null,
    logoUrl: null,
    currency: session?.tenant?.currency ?? 'USD',
    address: null,
    phone: null,
    email: null,
    website: null,
    timezone: session?.tenant?.timezone ?? '',
  };
}

export function getCachedMerchantBrand(): MerchantBrand {
  return cached ?? fallbackFromSession();
}

export function clearMerchantBrandCache(): void {
  cached = null;
  inflight = null;
}

// The settings endpoint answers merchant sessions only (owner on the apex,
// owner or staff on the store's own address).
const MERCHANT_ACTORS = new Set(['merchant_owner', 'tenant_merchant']);

export async function loadMerchantBrand(): Promise<MerchantBrand> {
  if (cached) return cached;
  if (inflight) return inflight;

  // Customers, drivers and platform admins are refused by the settings
  // endpoint, and asking anyway put a 403 in the console on every page. Their
  // session already carries what these surfaces read: the store's name,
  // currency and timezone. It is not cached, so a later merchant sign-in in
  // the same tab still loads the full profile.
  const actorType = getAuthSession()?.actorType;
  if (actorType && !MERCHANT_ACTORS.has(actorType)) return fallbackFromSession();

  inflight = (async () => {
    try {
      const settings = await fetchMerchantSettings();
      const name = settings.profile.business_name || settings.tenant.name || '';
      const tagline = settings.profile.tagline && settings.profile.tagline.trim() ? settings.profile.tagline.trim() : null;
      const logoUrl = resolveMerchantLogoUrl(settings.profile.logo_url);
      const currency = (settings.profile.currency || 'USD').toUpperCase();
      const trim = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);
      cached = {
        name,
        tagline,
        logoUrl,
        currency,
        address: trim(settings.profile.address),
        phone: trim(settings.profile.phone),
        email: trim(settings.profile.email),
        website: trim(settings.profile.website),
        timezone: settings.profile.timezone || '',
      };
      return cached;
    } catch {
      const fallback = fallbackFromSession();
      cached = fallback;
      return fallback;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

export function useMerchantBrand(): MerchantBrand {
  const [brand, setBrand] = useState<MerchantBrand>(() => cached ?? fallbackFromSession());

  useEffect(() => {
    let cancelled = false;
    void loadMerchantBrand().then((result) => {
      if (!cancelled) setBrand(result);
    });
    return () => { cancelled = true; };
  }, []);

  return brand;
}
