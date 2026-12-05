import { describe, expect, it } from 'vitest';
import { catalogLineDetails, emptyDraftItem, withCatalogDetails, withFreshStock } from './helpers';
import type { CustomerOrderItemDraft } from './publicTypes';

const line = (overrides: Partial<CustomerOrderItemDraft>): CustomerOrderItemDraft => ({
  ...emptyDraftItem(),
  name: 'Gyoza',
  quantity: 3,
  price: 10,
  product_id: 1,
  product_variant_id: 10,
  on_hand_quantity: 3,
  ...overrides,
});

describe('withFreshStock', () => {
  it('moves the limit on a picked line to what the catalog now says', () => {
    const items = [line({})];

    const next = withFreshStock(items, [{ variants: [{ id: 10, on_hand_quantity: 2 }] }]);

    expect(next[0].on_hand_quantity).toBe(2);
    // The quantity is the customer's to bring down.
    expect(next[0].quantity).toBe(3);
  });

  it('leaves a line alone when the catalog read does not list it', () => {
    const items = [line({})];

    const next = withFreshStock(items, [{ variants: [{ id: 99, on_hand_quantity: 7 }] }]);

    expect(next).toBe(items);
  });

  it('ignores variants with no stock figure and lines that are not catalog picks', () => {
    const items = [line({}), line({ name: 'Typed item', product_variant_id: undefined, on_hand_quantity: undefined })];

    const next = withFreshStock(items, [{ variants: [{ id: 10, on_hand_quantity: null }] }, { variants: null }]);

    expect(next).toBe(items);
  });

  it('gives a reopened draft line, which has no limit yet, the one the catalog reports', () => {
    const items = [line({ on_hand_quantity: undefined })];

    const next = withFreshStock(items, [{ variants: [{ id: 10, on_hand_quantity: 0 }] }]);

    expect(next[0].on_hand_quantity).toBe(0);
  });
});

/** A catalog variant as the customer catalog serves it. */
const variant = (overrides: Partial<Parameters<typeof catalogLineDetails>[1]> = {}) => ({
  id: 10,
  image_url: null,
  on_hand_quantity: 4,
  weight: 500,
  weight_unit_id: 2,
  weight_kg: 0.5,
  length: 20,
  width: 10,
  height: 5,
  length_unit_id: 7,
  length_cm: 20,
  width_cm: 10,
  height_cm: 5,
  ...overrides,
});

describe('catalogLineDetails', () => {
  it('takes the weight and dimensions the catalog already converted, with no unit to look up', () => {
    const details = catalogLineDetails({ image_url: '/storage/gyoza.jpg' }, variant());

    expect(details).toEqual({
      image: '/storage/gyoza.jpg',
      on_hand_quantity: 4,
      weight: 0.5,
      weightUnitId: null,
      length: 20,
      width: 10,
      height: 5,
      lengthUnitId: null,
    });
  });

  it('falls back to the raw values and their unit ids on an API without the converted fields', () => {
    const details = catalogLineDetails(
      { image_url: null },
      variant({ weight_kg: undefined, length_cm: undefined, width_cm: undefined, height_cm: undefined }),
    );

    expect(details.weight).toBe(500);
    expect(details.weightUnitId).toBe(2);
    expect(details.lengthUnitId).toBe(7);
  });

  it('prefers the variant photo and records an unknown weight as null', () => {
    const details = catalogLineDetails(
      { image_url: '/storage/product.jpg' },
      variant({ image_url: '/storage/variant.jpg', weight: null, weight_kg: null }),
    );

    expect(details.image).toBe('/storage/variant.jpg');
    expect(details.weight).toBeNull();
  });
});

describe('withCatalogDetails', () => {
  // What `draftToPrefill` builds: the variant, name, quantity and price only.
  const draftLine = (overrides: Partial<CustomerOrderItemDraft> = {}): CustomerOrderItemDraft => ({
    name: 'Gyoza',
    quantity: 2,
    price: 10,
    product_id: 1,
    product_variant_id: 10,
    ...overrides,
  });
  const catalog = [{ image_url: '/storage/gyoza.jpg', variants: [variant()] }];

  it('gives a reopened draft line its photo and weight, and leaves the saved name, quantity and price', () => {
    const next = withCatalogDetails([draftLine()], catalog);

    expect(next[0]).toMatchObject({
      name: 'Gyoza',
      quantity: 2,
      price: 10,
      image: '/storage/gyoza.jpg',
      weight: 0.5,
      length: 20,
    });
  });

  it('leaves stock to withFreshStock', () => {
    const next = withCatalogDetails([draftLine()], catalog);

    expect(next[0].on_hand_quantity).toBeUndefined();
    expect(withFreshStock(next, catalog)[0].on_hand_quantity).toBe(4);
  });

  it('does not touch a line picked in this session, or one the catalog read does not list', () => {
    const picked = [line({ weight: 1.2, image: '/storage/picked.jpg' }), draftLine({ product_variant_id: 77 })];

    expect(withCatalogDetails(picked, catalog)).toBe(picked);
  });
});
