import React from 'react';
import { LocationSelect, type LocationValue } from './LocationSelect';
import RequiredMark from './RequiredMark';

export interface AddressData {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  /** FK ids from the nnjeim/world tables — populated by LocationSelect. */
  country_id: number | null;
  state_id: number | null;
  city_id: number | null;
}

export const emptyAddress = (): AddressData => ({
  street: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
  country_id: null,
  state_id: null,
  city_id: null,
});

/**
 * Flatten into a single string for display or legacy string-column storage.
 * Reads the denormalized name fields so it works whether the caller picked
 * from the dropdown or parsed the address from a free-text blob.
 *
 * Tokens are de-duplicated (case-insensitively, first occurrence wins) so a
 * `street` that carried a full reverse-geocode "display_name" doesn't get its
 * city/state/postal/country re-appended — the source of the garbled, repeating
 * "Islon, 1998, Bangladesh, Madhupur, …, 1998, Bangladesh, Madhupur, …" address
 * from the bug list. This also self-heals any already-polluted stored value.
 */
export const formatAddressString = (addr: AddressData): string => {
  // The street may itself be a comma-joined blob (a pinned display_name).
  // Collapse repeats WITHIN that blob, and remember its tokens…
  const streetSeen = new Set<string>();
  const streetTokens: string[] = [];
  for (const token of (addr.street ?? '').split(',').map(t => t.trim()).filter(Boolean)) {
    const key = token.toLowerCase();
    if (streetSeen.has(key)) continue;
    streetSeen.add(key);
    streetTokens.push(token);
  }
  const out = streetTokens.length ? [streetTokens.join(', ')] : [];
  // …then append the structured fields, skipping only the ones ALREADY embedded
  // in the street blob (the duplication source). Genuine sibling repeats — e.g.
  // city "New York" with state "New York" — are preserved, since they're
  // filtered against the street tokens only, not against each other.
  for (const part of [addr.city, addr.state, addr.postalCode, addr.country]) {
    const value = (part ?? '').trim();
    if (!value || streetSeen.has(value.toLowerCase())) continue;
    out.push(value);
  }
  return out.join(', ');
};

/**
 * Parse a comma-separated blob into the name fields. FK ids are left null —
 * pre-existing records that stored a free-text address can't be resolved to
 * ids without a fuzzy lookup, and callers that need ids will load the fresh
 * address from the API which now includes them.
 */
export const parseAddressString = (raw: string): AddressData => {
  if (!raw) return emptyAddress();
  const parts = raw.split(',').map(s => s.trim());
  return {
    ...emptyAddress(),
    street: parts[0] || '',
    city: parts[1] || '',
    state: parts[2] || '',
    postalCode: parts[3] || '',
    country: parts[4] || '',
  };
};

interface AddressFieldsProps {
  value: AddressData;
  onChange: (addr: AddressData) => void;
  required?: boolean;
  inputClass?: string;
  labelClass?: string;
  compact?: boolean;
  /** Skip rendering the Street address input. Used by callers that already
   *  render their own street field paired with a Pin-on-map button (Add /
   *  Edit Customer, CustomerDetailModal). Without this, those screens
   *  ended up with two duplicate Street address inputs stacked vertically. */
  hideStreet?: boolean;
}

export const AddressFields: React.FC<AddressFieldsProps> = ({
  value,
  onChange,
  required = false,
  inputClass = 'w-full min-w-0 box-border px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-[12px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]/40 transition-all duration-200 overflow-hidden',
  labelClass = 'block text-[11px] font-medium text-gray-700 mb-1.5 uppercase tracking-wide',
  compact = false,
  hideStreet = false,
}) => {
  const update = (patch: Partial<AddressData>) => onChange({ ...value, ...patch });

  const locationValue: LocationValue = {
    country_id: value.country_id,
    state_id: value.state_id,
    city_id: value.city_id,
    country_name: value.country,
    state_name: value.state,
    city_name: value.city,
  };

  const handleLocationChange = (loc: LocationValue) => {
    update({
      country_id: loc.country_id,
      state_id: loc.state_id,
      city_id: loc.city_id,
      country: loc.country_name,
      state: loc.state_name,
      city: loc.city_name,
    });
  };

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      {!hideStreet && (
        <div>
          <label className={labelClass}>Street address{required && <RequiredMark />}</label>
          <input
            type="text"
            required={required}
            value={value.street}
            onChange={(e) => update({ street: e.target.value })}
            placeholder="e.g. 123 Main St, Apt 4B"
            className={inputClass}
          />
        </div>
      )}
      <LocationSelect
        value={locationValue}
        onChange={handleLocationChange}
        required={required}
        inputClass={inputClass}
        labelClass={labelClass}
      />
      <div>
        <label className={labelClass}>Postal code</label>
        <input
          type="text"
          value={value.postalCode}
          onChange={(e) => update({ postalCode: e.target.value })}
          placeholder="e.g. 10001"
          className={inputClass}
        />
      </div>
    </div>
  );
};
