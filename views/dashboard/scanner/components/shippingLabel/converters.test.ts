import { describe, expect, it } from 'vitest';
import { formatLabelDate, parseDestinationZone } from './converters';

describe('parseDestinationZone', () => {
  it('uses the city and state, not the country or postcode', () => {
    expect(parseDestinationZone('1355 Market St, San Francisco, CA 94103, United States')).toBe('San Francisco, CA');
    expect(parseDestinationZone('1355 Market St, San Francisco, CA, USA')).toBe('San Francisco, CA');
  });

  it('uses the city when there is no state', () => {
    expect(parseDestinationZone('10 Downing St, London SW1A 2AA, United Kingdom')).toBe('London');
    expect(parseDestinationZone('Market St, San Francisco')).toBe('San Francisco');
  });

  it('uses the city, not the spelled-out state', () => {
    expect(parseDestinationZone('1355 Market St, San Francisco, California, 94103, United States')).toBe('San Francisco');
    expect(parseDestinationZone('1355 Market St, San Francisco, California, United States')).toBe('San Francisco');
  });

  it('uses the last place when too few segments remain to hold a state', () => {
    expect(parseDestinationZone('55 Elm Ave, Springfield')).toBe('Springfield');
    expect(parseDestinationZone('Street 51, Phnom Penh, Cambodia')).toBe('Phnom Penh');
    expect(parseDestinationZone('No. 12, Street 310, Boeng Keng Kang, Phnom Penh, Cambodia')).toBe('Boeng Keng Kang');
  });

  it('never returns the country alone or a bare postcode', () => {
    expect(parseDestinationZone('United States')).toBe('');
    expect(parseDestinationZone('94103')).toBe('');
    expect(parseDestinationZone('1355 Market St, 94103')).toBe('');
    expect(parseDestinationZone('')).toBe('');
    expect(parseDestinationZone(null)).toBe('');
  });
});

describe('formatLabelDate', () => {
  it('spells the month out so it cannot be read day-first or month-first', () => {
    expect(formatLabelDate(new Date('2026-12-03T15:51:00Z'))).toMatch(/^Dec 3, 2026, \d{1,2}:51 (am|pm)$/);
  });
  it('is empty for an invalid date', () => {
    expect(formatLabelDate('nope')).toBe('');
  });
});
