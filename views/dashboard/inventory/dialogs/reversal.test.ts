import { describe, expect, it } from 'vitest';
import { buildReversalPayload, canReverseMovement } from './reversal';
import type { ApiStockMovement } from '../../../../services/inventory';

const movement = (over: Partial<ApiStockMovement>): ApiStockMovement => ({
  id: 42,
  type: 'adjusted',
  quantity_delta: 5,
  balance_after: 15,
  reason: 'Damaged',
  order_id: null,
  location_id: 3,
  location_name: 'North',
  actor: { id: 1, name: 'Owner' },
  notes: null,
  created_at: '2026-11-01T10:00:00Z',
  ...over,
});

describe('canReverseMovement', () => {
  it('allows ordinary in/out movements', () => {
    expect(canReverseMovement(movement({ type: 'received', quantity_delta: 10 }))).toBe(true);
    expect(canReverseMovement(movement({ type: 'sold', quantity_delta: -2 }))).toBe(true);
    expect(canReverseMovement(movement({ type: 'returned', quantity_delta: 1 }))).toBe(true);
    expect(canReverseMovement(movement({ type: 'adjusted', quantity_delta: -3 }))).toBe(true);
  });

  it('refuses movements written by an order — the order itself gives stock back or takes it again', () => {
    expect(canReverseMovement(movement({ type: 'sold', quantity_delta: -2, order_id: 77 }))).toBe(false);
    expect(canReverseMovement(movement({ type: 'returned', quantity_delta: 2, order_id: 77 }))).toBe(false);
  });

  it('refuses goods received against a purchase order — the purchase order records what arrived', () => {
    expect(canReverseMovement(movement({ type: 'received', quantity_delta: 10, purchase_order_id: 5 }))).toBe(false);
  });

  it('refuses transfers — they are two-sided and reverse by transferring back', () => {
    expect(canReverseMovement(movement({ type: 'transferred', quantity_delta: -4 }))).toBe(false);
  });

  it('refuses to reverse a reversal', () => {
    expect(canReverseMovement(movement({ reason: 'Reversal', quantity_delta: -5 }))).toBe(false);
  });

  it('refuses zero-delta rows (nothing to undo)', () => {
    expect(canReverseMovement(movement({ quantity_delta: 0 }))).toBe(false);
  });
});

describe('buildReversalPayload', () => {
  it('journals the exact opposite delta on the same branch', () => {
    const payload = buildReversalPayload(movement({ quantity_delta: 5, location_id: 3 }));
    expect(payload.delta).toBe(-5);
    expect(payload.location_id).toBe(3);
    expect(payload.type).toBe('adjusted');
    expect(payload.reason).toBe('Reversal');
  });

  it('names the original movement in the note so the pair reads together', () => {
    const payload = buildReversalPayload(movement({ id: 42, type: 'adjusted', quantity_delta: 5, reason: 'Damaged' }));
    expect(payload.notes).toContain('#42');
    expect(payload.notes).toContain('Damaged');
  });

  it('reversing a negative movement adds stock back', () => {
    const payload = buildReversalPayload(movement({ quantity_delta: -7, reason: null }));
    expect(payload.delta).toBe(7);
  });
});
