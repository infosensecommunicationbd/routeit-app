import { describe, expect, it } from 'vitest';
import { emptyAddressInputValue } from '../../../../components/common/AddressInput';
import { isHomeAddressDirty, nextHomeAddressBaseline } from './addressDirty';

const saved = {
  ...emptyAddressInputValue(),
  street: '12 Main St',
  latitude: 11.5564,
  longitude: 104.9282,
  city: 'Phnom Penh',
  state: 'Phnom Penh',
  country: 'Cambodia',
  postalCode: '12000',
  country_id: null,
  state_id: null,
  city_id: null,
};

describe('isHomeAddressDirty', () => {
  it('is pristine for the loaded value itself', () => {
    expect(isHomeAddressDirty(saved, { ...saved })).toBe(false);
  });
  it('ignores ids the address picker resolves from the names', () => {
    expect(isHomeAddressDirty(saved, { ...saved, country_id: 36, state_id: 7, city_id: 99 })).toBe(false);
  });
  it('ignores case, spacing and coordinate precision', () => {
    expect(
      isHomeAddressDirty(saved, {
        ...saved,
        street: '  12  main st ',
        city: 'PHNOM PENH',
        latitude: 11.556400004,
        longitude: 104.928199998,
      }),
    ).toBe(false);
  });
  it('flags a real edit', () => {
    expect(isHomeAddressDirty(saved, { ...saved, street: '14 Main St' })).toBe(true);
    expect(isHomeAddressDirty(saved, { ...saved, country: 'Thailand' })).toBe(true);
    expect(isHomeAddressDirty(saved, { ...saved, latitude: 11.6 })).toBe(true);
  });
  it('is pristine before a snapshot exists', () => {
    expect(isHomeAddressDirty(null, saved)).toBe(false);
  });
});

describe('nextHomeAddressBaseline', () => {
  const settled = { ...saved, country: 'United States', state: 'Illinois', country_id: 233, state_id: 14 };
  it('follows automatic changes made before the person touches the form', () => {
    const baseline = nextHomeAddressBaseline(saved, settled, false);
    expect(baseline).toEqual(settled);
    expect(isHomeAddressDirty(baseline, settled)).toBe(false);
  });
  it('keeps the baseline once the person has edited', () => {
    const edited = { ...saved, street: '99 Other Rd' };
    const baseline = nextHomeAddressBaseline(saved, edited, true);
    expect(baseline).toBe(saved);
    expect(isHomeAddressDirty(baseline, edited)).toBe(true);
  });
  it('has no baseline to move before the address has loaded', () => {
    expect(nextHomeAddressBaseline(null, saved, false)).toBeNull();
  });
});
