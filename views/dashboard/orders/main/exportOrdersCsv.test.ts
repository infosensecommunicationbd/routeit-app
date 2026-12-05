import { describe, expect, it } from 'vitest';
import { buildOrdersCsv } from './exportOrdersCsv';
import type { DummyOrder } from '../types';

const order = (over: Partial<DummyOrder>): DummyOrder => ({
  id: '1',
  orderNumber: '#abc-0001',
  customer: { name: 'Maria Garcia', phone: '+14155550123', email: '', address: '' },
  status: 'in_transit',
  paymentMethod: 'cash',
  total: 12,
  driver: null,
  createdAt: new Date('2026-12-03T14:06:00Z'),
  trackingUrl: 'https://example.com/track/abc',
  ...over,
} as DummyOrder);

describe('buildOrdersCsv', () => {
  it('writes status labels, the tracking url and measured distance / ETA', () => {
    const csv = buildOrdersCsv([order({})], { '1': { distance: 5.5, eta: 9.4 } });
    const row = csv.split('\n')[1];
    expect(row).toContain('On the way');
    expect(row).not.toContain('in_transit');
    expect(row).toContain('https://example.com/track/abc');
    expect(row).toContain(',5.5,9,');
  });

  it('leaves distance and ETA blank when unknown', () => {
    const csv = buildOrdersCsv([order({})], { '1': null });
    // The date cell holds a comma, so read the tail: distance, ETA, track.
    const [distance, eta, track] = csv.split('\n')[1].split(',').slice(-3);
    expect(distance).toBe('');
    expect(eta).toBe('');
    expect(track).toBe('https://example.com/track/abc');
  });

  it('quotes cells that contain commas', () => {
    const csv = buildOrdersCsv([order({ customer: { name: 'Garcia, Maria', phone: '', email: '', address: '' } })], {});
    expect(csv).toContain('"Garcia, Maria"');
  });
});
