import { emptyAddressInputValue, type AddressInputValue } from '../../../../components/common/AddressInput';
import type { ApiAddress, SavedAddress } from './types';

export function apiToLocal(a: ApiAddress): SavedAddress {
  const cityParts = [a.city, a.state, a.postal_code].filter(Boolean).join(', ');
  return {
    id: a.id,
    label: a.label,
    line1: a.street,
    city: cityParts,
    phone: a.phone || '',
    isDefault: a.is_default,
    deletedAt: a.deleted_at ?? null,
  };
}

export const googleMapsHref = (addr: SavedAddress) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    [addr.line1, addr.city].filter(Boolean).join(', '),
  )}`;

/** Build the form's AddressInputValue from a saved ApiAddress, plus the
 *  derived line2 string. The original code split the street on " | " to
 *  recover a synthetic "line2" field — preserve that behaviour. */
export function hydrateFormAddress(api: ApiAddress): {
  address: AddressInputValue;
  line2: string;
  line1Main: string;
} {
  const [line1Main, ...line2Rest] = api.street.split(/\s*\|\s*/);
  return {
    line1Main: line1Main || '',
    line2: line2Rest.join(' | '),
    address: {
      street: line1Main || api.street || '',
      city: api.city || '',
      state: api.state || '',
      postalCode: api.postal_code || '',
      country: api.country || 'United States',
      country_id: api.country_id ?? null,
      state_id: api.state_id ?? null,
      city_id: api.city_id ?? null,
      latitude: api.latitude ?? null,
      longitude: api.longitude ?? null,
    },
  };
}

/** Build the API payload for create/update from the current form state. */
export function buildAddressPayload(params: {
  formLabel: string;
  formAddress: AddressInputValue;
  formLine2: string;
  formPhone: string;
  formEmail: string;
  formSetDefault: boolean;
  formUseBilling: boolean;
  isAddMode: boolean;
}) {
  const { formLabel, formAddress, formLine2, formPhone, formEmail, formSetDefault, formUseBilling, isAddMode } = params;
  const combinedStreet = [formAddress.street.trim(), formLine2.trim()]
    .filter(Boolean)
    .join(' | ');
  return {
    label: formLabel.trim() || (isAddMode ? 'New address' : 'Address'),
    street: combinedStreet,
    postal_code: formAddress.postalCode.trim() || undefined,
    phone: formPhone.trim() || undefined,
    email: formEmail.trim() || undefined,
    country_id: formAddress.country_id,
    state_id: formAddress.state_id,
    city_id: formAddress.city_id,
    latitude: formAddress.latitude,
    longitude: formAddress.longitude,
    is_default: formSetDefault,
    is_billing: formUseBilling,
  };
}

/** Reverse-geocode lat/lng via Nominatim and return an AddressInputValue
 *  patch suitable for spreading over previous form state. */
export async function reverseGeocodeToAddressPatch(
  latitude: number,
  longitude: number,
  prev: AddressInputValue,
): Promise<Partial<AddressInputValue>> {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
    { headers: { Accept: 'application/json' } },
  );
  const data = await res.json();
  const a = data.address || {};
  return {
    street: [a.house_number, a.road].filter(Boolean).join(' ') || prev.street,
    city: a.city || a.town || a.village || prev.city,
    state: a.state || prev.state,
    postalCode: a.postcode || prev.postalCode,
    country: a.country || prev.country,
    // Persist the GPS coords so the saved address has lat/lng
    // without a second geocode round-trip.
    latitude,
    longitude,
  };
}

/** Forward-geocode a free-form address string via Nominatim. Returns null
 *  for legacy records that fail to resolve. */
export async function forwardGeocode(
  query: string,
): Promise<{ lat: number; lng: number } | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`,
      { headers: { Accept: 'application/json' } },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ lat: string; lon: string }>;
    if (data && data[0]) {
      return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    }
    return null;
  } catch {
    return null;
  }
}

export { emptyAddressInputValue };
