import { describe, expect, it } from 'vitest';
import {
  buildReorderUpdatePayload,
  groupLowStockBySupplier,
  type ApiLowStockItem,
} from './purchasing';
import type { ApiProduct } from './inventory';

const lowItem = (over: Partial<ApiLowStockItem>): ApiLowStockItem => ({
  variant_id: 1,
  product_id: 10,
  product_name: 'Widget',
  variant_name: null,
  sku: 'W-1',
  price: 10,
  cost: 4,
  on_hand: 2,
  alert_level: 5,
  low_stock_threshold: 5,
  reorder_point: null,
  reorder_quantity: null,
  supplier: null,
  suggested_quantity: 8,
  ...over,
});

describe('groupLowStockBySupplier', () => {
  it('groups rows under their supplier, alphabetically, with the supplier-less group last', () => {
    const groups = groupLowStockBySupplier([
      lowItem({ variant_id: 1, supplier: { id: 2, name: 'Zeta Parts' } }),
      lowItem({ variant_id: 2, supplier: null }),
      lowItem({ variant_id: 3, supplier: { id: 1, name: 'Acme Supply' } }),
      lowItem({ variant_id: 4, supplier: { id: 2, name: 'Zeta Parts' } }),
    ]);

    expect(groups.map((g) => g.supplier?.name ?? null)).toEqual(['Acme Supply', 'Zeta Parts', null]);
    expect(groups[1].items.map((i) => i.variant_id)).toEqual([1, 4]);
    expect(groups[2].items.map((i) => i.variant_id)).toEqual([2]);
  });

  it('returns no groups for an empty report', () => {
    expect(groupLowStockBySupplier([])).toEqual([]);
  });
});

describe('buildReorderUpdatePayload', () => {
  const product = {
    id: 10,
    name: 'Trail Shoes',
    description: 'Lightweight',
    category_id: 3,
    category: { id: 3, name: 'Footwear' },
    image_url: '/storage/shoe.jpg',
    is_active: true,
    archived_at: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    total_on_hand: 12,
    price_min: 50,
    price_max: 55,
    variants: [
      {
        id: 100, product_id: 10, name: 'UK 9', sku: 'SHOE-9', barcode: '111', image_url: null,
        price: 50, cost: 30, on_hand_quantity: 2, low_stock_threshold: 5,
        supplier_id: null, reorder_point: null, reorder_quantity: null,
        is_active: true, is_low_stock: true, is_out_of_stock: false,
        weight: 0.8, weight_unit_id: 1, length: 30, width: 12, height: 11, length_unit_id: 2,
        created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 101, product_id: 10, name: 'UK 10', sku: 'SHOE-10', barcode: '222', image_url: null,
        price: 55, cost: 32, on_hand_quantity: 10, low_stock_threshold: 5,
        supplier_id: 7, reorder_point: 4, reorder_quantity: 20,
        is_active: true, is_low_stock: false, is_out_of_stock: false,
        weight: 0.9, weight_unit_id: 1, length: 31, width: 12, height: 11, length_unit_id: 2,
        created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
      },
    ],
  } as unknown as ApiProduct;

  it('round-trips EVERY variant row in full, so an inline edit cannot wipe sibling fields', () => {
    const payload = buildReorderUpdatePayload(product, 100, {
      supplier_id: 9, reorder_point: 6, reorder_quantity: 24,
    });

    expect(payload.variants).toHaveLength(2);
    // Untouched sibling keeps everything, including its own reorder policy.
    expect(payload.variants![1]).toMatchObject({
      id: 101, sku: 'SHOE-10', price: 55, cost: 32, low_stock_threshold: 5,
      supplier_id: 7, reorder_point: 4, reorder_quantity: 20,
      weight: 0.9, weight_unit_id: 1, length: 31,
    });
    // Product-level fields survive too.
    expect(payload).toMatchObject({ name: 'Trail Shoes', category_id: 3, is_active: true });
  });

  it('applies the reorder patch to only the edited variant', () => {
    const payload = buildReorderUpdatePayload(product, 100, {
      supplier_id: 9, reorder_point: 6, reorder_quantity: 24,
    });

    expect(payload.variants![0]).toMatchObject({
      id: 100, sku: 'SHOE-9', price: 50,
      supplier_id: 9, reorder_point: 6, reorder_quantity: 24,
    });
  });

  it('can clear the reorder policy back to nulls', () => {
    const payload = buildReorderUpdatePayload(product, 101, {
      supplier_id: null, reorder_point: null, reorder_quantity: null,
    });

    expect(payload.variants![1].supplier_id).toBeNull();
    expect(payload.variants![1].reorder_point).toBeNull();
    expect(payload.variants![1].reorder_quantity).toBeNull();
  });
});
