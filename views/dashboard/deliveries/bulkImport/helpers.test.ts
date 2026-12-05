import { describe, expect, it } from 'vitest';
import { findIgnoredColumns, ignoredColumnsNotice, mapRowToPayload } from './helpers';
import { stripRowPrefix } from '../../../../utils/importReason';

const defaults = { serviceType: 'standard', orderType: '', dialCode: '+1' };

describe('mapRowToPayload problems', () => {
  it('reports every problem of a row in plain words', () => {
    const r = mapRowToPayload({ 'Customer Name': '', Address: '' }, defaults);
    expect(r.ok).toBe(false);
    if (r.ok === false) {
      expect(r.reason).toContain('Customer name is missing');
      expect(r.reason).toContain('Delivery address is missing');
      expect(r.reason).not.toContain('customer_name');
    }
  });
  it('accepts a complete row', () => {
    const r = mapRowToPayload({ 'Customer Name': 'Maria Garcia', Address: '1 Main St', Phone: '+14155550123' }, defaults);
    expect(r.ok).toBe(true);
  });
});

describe('ignored columns', () => {
  it('lists headers no field reads', () => {
    const rows = [{ 'Customer Name': 'A', Address: 'B', Colour: 'red', 'Internal code': '1' }];
    expect(findIgnoredColumns(rows)).toEqual(['Colour', 'Internal code']);
    expect(ignoredColumnsNotice(rows)).toBe('Ignored columns: Colour, Internal code');
  });
  it('is empty when every column is used', () => {
    expect(ignoredColumnsNotice([{ 'Customer Name': 'A', Address: 'B' }])).toBe('');
  });
});

describe('stripRowPrefix', () => {
  it('drops the API batch position', () => {
    expect(stripRowPrefix('Row 3: Customer name is missing; Add a delivery address')).toBe(
      'Customer name is missing; Add a delivery address',
    );
    expect(stripRowPrefix('Row must be an object.')).toBe('Row must be an object.');
  });
});
