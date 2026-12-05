import { describe, expect, it } from 'vitest';
import { formatAddressString } from '../../../../../components/common/AddressFields';
import { reorderToPrefill, type ReorderSource } from './reorderPrefill';

const TZ = 'America/New_York';

/** A delivered order as the orders API returns it to its customer. */
const finishedOrder = (overrides: ReorderSource = {}): ReorderSource => ({
  fulfillment_type: 'takeaway',
  order_origin: 'customer:package',
  special_instructions: 'Ring twice',
  stops: [
    {
      address: '12 Main Street, Springfield',
      lat: 39.78,
      lng: -89.65,
      full_name: 'Maria Garcia',
      phone: '+12175550101',
      notes: 'Leave at the front desk',
      scheduled_at: '2026-11-20T15:00:00.000000Z',
      dropoff_type: 'reception',
      proof_required: false,
    },
  ],
  dropoff_address: '12 Main Street, Springfield',
  pickup_address: '1 Market Square, Springfield',
  delivery_type: 'express',
  scheduled_at: null,
  priority: 'high',
  tags: ['Fragile'],
  payment_method: 'cash',
  payment_details: null,
  notes: 'Call when you arrive',
  package_details: { weight_kg: 1.5, length_cm: null, width_cm: null, height_cm: null, package_type: 'small_box' },
  discount_code: 'WELCOME10',
  discount_amount: 2,
  reorder: {
    items: [{ name: 'Rice bag', quantity: 2, price: 6, product_id: 4, product_variant_id: 9, sku: 'RICE-1' }],
    pickup_location_id: 3,
    payment_method_id: null,
    service_type: 'package',
    description: 'Ring twice',
    has_delivery_address: true,
    notes: 'Call when you arrive',
  },
  ...overrides,
});

describe('reorderToPrefill', () => {
  it('carries over what makes it the same order again', () => {
    const prefill = reorderToPrefill(finishedOrder(), TZ);

    expect(prefill.fulfillment).toBe('takeaway');
    expect(prefill.items).toEqual([
      { name: 'Rice bag', quantity: 2, price: 6, product_id: 4, product_variant_id: 9, sku: 'RICE-1' },
    ]);
    expect(prefill.branchId).toBe(3);
    expect(prefill.description).toBe('Ring twice');
    expect(prefill.dropoffs).toHaveLength(1);
    expect(formatAddressString(prefill.dropoffs[0].address)).toBe('12 Main Street, Springfield');
    expect(prefill.dropoffs[0]).toMatchObject({
      lat: 39.78,
      lng: -89.65,
      recipientName: 'Maria Garcia',
      recipientPhone: '+12175550101',
      notes: 'Leave at the front desk',
      dropoffType: 'reception',
      proofRequired: false,
    });
    expect(prefill.deliveryType).toBe('express');
    expect(prefill.priority).toBe('high');
    expect(prefill.tags).toEqual(['Fragile']);
    expect(prefill.paymentMethod).toBe('cash');
    expect(prefill.notes).toBe('Call when you arrive');
    expect(prefill.packageWeightInput).toBe('1.5');
  });

  it('leaves the old schedule, coupon and saved card behind', () => {
    const prefill = reorderToPrefill(
      finishedOrder({
        delivery_type: 'scheduled',
        scheduled_at: '2026-11-20T15:00:00.000000Z',
        payment_method: 'card',
      }),
      TZ,
    );

    expect(prefill.deliveryType).toBeNull();
    expect(prefill.scheduledDate).toBe('');
    expect(prefill.scheduledTime).toBe('');
    expect(prefill.dropoffs[0].scheduledAt).toBe('');
    expect(prefill.couponCode).toBe('');
    expect(prefill.couponDiscount).toBe(0);
    expect(prefill.selectedCardId).toBeNull();
  });

  it('repeats a store pickup as a store pickup', () => {
    const prefill = reorderToPrefill(finishedOrder({ fulfillment_type: 'store_pickup', stops: [] }), TZ);

    expect(prefill.fulfillment).toBe('store_pickup');
    expect(formatAddressString(prefill.dropoffs[0].address)).toBe('');
  });

  it('drops the cancellation reason when the API does not send cleaned notes', () => {
    const prefill = reorderToPrefill(
      finishedOrder({
        reorder: undefined,
        notes: '[Cancellation reason] Changed my mind\n\nCall when you arrive',
      }),
      TZ,
    );

    expect(prefill.notes).toBe('Call when you arrive');
    // Without the block there are no catalog lines to put back: one blank line.
    expect(prefill.items).toHaveLength(1);
    expect(prefill.items[0].product_variant_id).toBeUndefined();
  });
});
