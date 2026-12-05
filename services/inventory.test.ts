import { describe, expect, it } from 'vitest';
import {
  ADJUST_REASON_OPTIONS,
  adjustReasonOption,
  buildDuplicatePayload,
  type ApiProduct,
} from './inventory';

// The adjust dialog used to journal every manual change as a generic
// `adjusted` movement with reason: null, so the history could not tell
// breakage from a count fix. These options are the contract between the
// dialog's reason picker and the API's movement journal.
describe('adjust reason options', () => {
  it('maps every picker choice to a valid movement type and journal reason', () => {
    const validTypes = ['received', 'sold', 'adjusted', 'returned', 'transferred'];
    for (const option of ADJUST_REASON_OPTIONS) {
      expect(validTypes).toContain(option.type);
      expect(option.key).not.toBe('');
      expect(option.label).not.toBe('');
    }
  });

  it('keeps receipts and returns on their own movement types', () => {
    expect(adjustReasonOption('received')).toMatchObject({ type: 'received', reason: 'Stock received' });
    expect(adjustReasonOption('returned')).toMatchObject({ type: 'returned', reason: 'Customer return' });
  });

  it('journals damage and shrinkage as adjustments with a structured reason', () => {
    expect(adjustReasonOption('damaged')).toMatchObject({ type: 'adjusted', reason: 'Damaged' });
    expect(adjustReasonOption('shrinkage')).toMatchObject({ type: 'adjusted', reason: 'Shrinkage' });
  });

  it('defaults to the count-correction option for an unknown key', () => {
    expect(adjustReasonOption('nonsense').key).toBe('count-correction');
    expect(adjustReasonOption('count-correction')).toMatchObject({ type: 'adjusted', reason: 'Count correction' });
  });

  it('leaves the reason empty for "Other" so the note carries the detail', () => {
    expect(adjustReasonOption('other').reason).toBeNull();
  });
});

// Duplicating a product copies its catalogue data under fresh SKUs — and
// never its stock: the copy starts at zero.
describe('buildDuplicatePayload', () => {
  const product = {
    id: 7,
    name: 'Trail Shoes',
    description: 'Lightweight',
    category_id: 3,
    category: null,
    image_url: '/storage/shoe.jpg',
    images: ['/storage/shoe.jpg'],
    is_active: true,
    archived_at: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    attributes: [{ value_id: 11, attribute_id: 1, attribute: 'Brand', value: 'Acme' }],
    total_on_hand: 40,
    price_min: 50,
    price_max: 55,
    variants: [
      {
        id: 71, product_id: 7, name: 'Red / 42', sku: 'SHOE-RED-42', barcode: '123',
        price: 50, cost: 30, on_hand_quantity: 25, low_stock_threshold: 4, is_active: true,
        is_low_stock: false, is_out_of_stock: false,
        weight: 0.8, weight_unit_id: 1, length: null, width: null, height: null, length_unit_id: null,
        attributes: [{ value_id: 21, attribute_id: 2, attribute: 'Color', value: 'Red' }],
      },
      {
        id: 72, product_id: 7, name: 'Blue / 42', sku: 'SHOE-BLUE-42', barcode: null,
        price: 55, cost: null, on_hand_quantity: 15, low_stock_threshold: 2, is_active: true,
        is_low_stock: false, is_out_of_stock: false,
        weight: null, weight_unit_id: null, length: null, width: null, height: null, length_unit_id: null,
      },
    ],
  } as unknown as ApiProduct;

  it('copies catalog data with the supplied fresh SKUs and a (copy) name', () => {
    const payload = buildDuplicatePayload(product, ['SHOE-RED-42-COPY', 'SHOE-BLUE-42-COPY']);
    expect(payload.name).toBe('Trail Shoes (copy)');
    expect(payload.category_id).toBe(3);
    expect(payload.variants.map((v) => v.sku)).toEqual(['SHOE-RED-42-COPY', 'SHOE-BLUE-42-COPY']);
    expect(payload.variants[0]).toMatchObject({ price: 50, cost: 30, low_stock_threshold: 4, barcode: '123' });
    expect(payload.attribute_value_ids).toEqual([11]);
    expect(payload.variants[0].attribute_value_ids).toEqual([21]);
  });

  it('never copies stock — the duplicate starts at zero', () => {
    const payload = buildDuplicatePayload(product, ['A-1', 'A-2']);
    for (const variant of payload.variants) {
      expect(variant.opening_stock).toBeUndefined();
      expect(variant.opening_stock_by_location).toBeUndefined();
    }
  });
});
