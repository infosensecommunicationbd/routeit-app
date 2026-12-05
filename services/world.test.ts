import { describe, expect, it } from 'vitest';
import { matchCityByName, splitE164, type WorldCountry } from './world';

const c = (name: string) => ({ id: name, name });

describe('matchCityByName', () => {
  it('prefers an exact match over a longer city that contains it', () => {
    const cities = [c('East New York'), c('New York'), c('New York Mills')];
    expect(matchCityByName(cities, ' new york ')?.name).toBe('New York');
  });

  it('maps New York to New York City, not East New York', () => {
    const cities = [c('East New York'), c('New York City'), c('West New York')];
    expect(matchCityByName(cities, 'New York')?.name).toBe('New York City');
  });

  it('strips a trailing "City" from the needle', () => {
    expect(matchCityByName([c('Dallas'), c('East Dallas')], 'Dallas City')?.name).toBe('Dallas');
  });

  it('falls back to the closest contained match by length', () => {
    const cities = [c('Greater Phnom Penh Metropolitan Area'), c('Phnom Penh Thmey')];
    expect(matchCityByName(cities, 'Phnom Penh')?.name).toBe('Phnom Penh Thmey');
  });

  it('returns null for no match or an empty needle', () => {
    expect(matchCityByName([c('Paris')], 'Lyon')).toBeNull();
    expect(matchCityByName([c('Paris')], '  ')).toBeNull();
  });
});

describe('splitE164', () => {
  const country = (iso2: string, name: string, phone_code: string) => ({ id: iso2.charCodeAt(0) * 100 + iso2.charCodeAt(1), iso2, name, phone_code } as unknown as WorldCountry);
  const countries = [country('AI', 'Anguilla', '1'), country('CA', 'Canada', '1'), country('US', 'United States', '1'), country('KH', 'Cambodia', '855')];

  it('shows the main country of a shared dial code', () => {
    const parsed = splitE164('+14155550123', countries);
    expect(parsed.country?.iso2).toBe('US');
    expect(parsed.code).toBe('1');
    expect(parsed.number).toBe('4155550123');
  });

  it('prefers the country the caller expects', () => {
    expect(splitE164('+14165550123', countries, 'ca').country?.iso2).toBe('CA');
    // A preference that does not share the code is ignored.
    expect(splitE164('+14155550123', countries, 'KH').country?.iso2).toBe('US');
  });

  it('still matches an unshared code', () => {
    expect(splitE164('+85512345678', countries).country?.iso2).toBe('KH');
  });
});
