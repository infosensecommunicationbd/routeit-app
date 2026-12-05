import { describe, expect, it } from 'vitest';
import { formatAddressString } from '../../../../../components/common/AddressFields';
import { wallTimeToUtcIso } from '../../../../../utils/date';
import { draftToCreatePayload } from '../../orders/helpers';
import { SERVICE_BY_ID } from './constants';
import {
  addressFromSavedLine,
  anchorStopsToSavedAddresses,
  draftToPrefill,
  type DraftOrderSource,
  type DraftPrefill,
} from './draftPrefill';
import { buildOrderPayload } from './helpers';

const TZ = 'America/New_York';

/** A delivery draft as the orders API returns it: two stops, two catalog
 *  lines, a saved card, tags, a coupon and package details. */
const deliveryDraft = (overrides: DraftOrderSource = {}): DraftOrderSource => ({
  fulfillment_type: 'takeaway',
  order_origin: 'customer:package',
  special_instructions: null,
  stops: [
    {
      address: '12 Main Street, Springfield, IL, 62701, United States',
      lat: 39.78,
      lng: -89.65,
      full_name: 'Maria Garcia',
      phone: '+12175550101',
      notes: 'Leave at the front desk',
      scheduled_at: null,
      dropoff_type: 'reception',
      proof_required: false,
    },
    {
      address: '48 Oak Avenue, Springfield',
      lat: null,
      lng: null,
      full_name: null,
      phone: null,
      notes: null,
      scheduled_at: null,
      dropoff_type: null,
      proof_required: null,
    },
  ],
  dropoff_address: '12 Main Street, Springfield, IL, 62701, United States',
  pickup_address: '1 Market Square, Springfield',
  pickup_notes: 'Ring the bell',
  pickup_lat: 39.8,
  pickup_lng: -89.6,
  delivery_type: 'express',
  scheduled_at: null,
  priority: 'high',
  tags: ['Fragile', 'Gift'],
  payment_method: 'card',
  payment_details: null,
  notes: 'Call when you arrive',
  package_details: { weight_kg: 1.5, length_cm: 30, width_cm: 20, height_cm: 10, package_type: 'small_box' },
  discount_code: 'WELCOME10',
  discount_amount: 2.5,
  draft: {
    items: [
      { name: 'Gyoza · 6 pieces', quantity: 2, price: 8.5, product_id: 4, product_variant_id: 41, sku: 'GYO-6' },
      { name: 'Green tea', quantity: 1, price: 3, product_id: 9, product_variant_id: 90, sku: null },
    ],
    pickup_location_id: 3,
    payment_method_id: 17,
    service_type: 'package',
    description: null,
    has_delivery_address: true,
  },
  ...overrides,
});

describe('draftToPrefill — a delivery draft', () => {
  const prefill = draftToPrefill(deliveryDraft(), TZ);

  it('answers the delivery / store pickup question and names the service', () => {
    expect(prefill.fulfillment).toBe('takeaway');
    expect(prefill.serviceType).toBe('package');
  });

  it('puts the catalog lines back by their variant, with no stock yet', () => {
    expect(prefill.items).toEqual([
      { name: 'Gyoza · 6 pieces', quantity: 2, price: 8.5, product_id: 4, product_variant_id: 41, sku: 'GYO-6' },
      { name: 'Green tea', quantity: 1, price: 3, product_id: 9, product_variant_id: 90, sku: undefined },
    ]);
    expect(prefill.items.every((item) => item.on_hand_quantity === undefined)).toBe(true);
  });

  it('rebuilds every drop off: address, pin, recipient, notes and handoff', () => {
    expect(prefill.dropoffs).toHaveLength(2);
    const [first, second] = prefill.dropoffs;
    expect(formatAddressString(first.address)).toBe('12 Main Street, Springfield, IL, 62701, United States');
    expect(first).toMatchObject({
      lat: 39.78,
      lng: -89.65,
      recipientName: 'Maria Garcia',
      recipientPhone: '+12175550101',
      notes: 'Leave at the front desk',
      dropoffType: 'reception',
      proofRequired: false,
      savedId: null,
      expanded: true,
    });
    // Blank fields on a stop fall back to what a new stop starts with.
    expect(formatAddressString(second.address)).toBe('48 Oak Avenue, Springfield');
    expect(second).toMatchObject({
      lat: null,
      lng: null,
      recipientName: '',
      recipientPhone: '',
      notes: '',
      dropoffType: 'customer',
      proofRequired: true,
      expanded: false,
    });
    expect(first.id).not.toBe(second.id);
  });

  it('restores the branch, the pickup notes, the speed, priority, payment, notes, tags and coupon', () => {
    expect(prefill).toMatchObject({
      branchId: 3,
      pickupNotes: 'Ring the bell',
      pickupLat: 39.8,
      pickupLng: -89.6,
      deliveryType: 'express',
      scheduledDate: '',
      scheduledTime: '',
      priority: 'high',
      paymentMethod: 'card',
      selectedCardId: 17,
      otherPaymentDetails: '',
      notes: 'Call when you arrive',
      tags: ['Fragile', 'Gift'],
      couponCode: 'WELCOME10',
      couponDiscount: 2.5,
    });
    expect(formatAddressString(prefill.pickupAddress)).toBe('1 Market Square, Springfield');
  });

  it('restores the package details in kilograms and centimetres', () => {
    expect(prefill).toMatchObject({
      measurementMode: 'both',
      packageWeightInput: '1.5',
      packageLengthCm: '30',
      packageWidthCm: '20',
      packageHeightCm: '10',
      packageType: 'small_box',
    });
  });

  it('reads a weight-only and a dimensions-only package as that mode', () => {
    expect(draftToPrefill(deliveryDraft({ package_details: { weight_kg: 2 } }), TZ).measurementMode).toBe('weight');
    const dimensionsOnly = draftToPrefill(deliveryDraft({ package_details: { length_cm: 12, width_cm: 8, height_cm: 4 } }), TZ);
    expect(dimensionsOnly.measurementMode).toBe('dimensions');
    expect(dimensionsOnly.packageWeightInput).toBe('');
  });

  it('shows a scheduled draft at the merchant wall-clock time it was saved for', () => {
    const scheduledAt = wallTimeToUtcIso('2027-01-15', '15:30', TZ);
    const scheduled = draftToPrefill(deliveryDraft({ delivery_type: 'scheduled', scheduled_at: scheduledAt }), TZ);

    expect(scheduled.deliveryType).toBe('scheduled');
    expect(scheduled.scheduledDate).toBe('2027-01-15');
    expect(scheduled.scheduledTime).toBe('15:30');
  });

  it('keeps payment details only for the "other" arrangement, and a card only for card', () => {
    const other = draftToPrefill(deliveryDraft({ payment_method: 'other', payment_details: 'Bank transfer' }), TZ);
    expect(other.paymentMethod).toBe('other');
    expect(other.otherPaymentDetails).toBe('Bank transfer');
    expect(other.selectedCardId).toBeNull();
  });

  it('saves back as the same order it was reopened from', () => {
    const service = SERVICE_BY_ID[prefill.serviceType];
    const rebuilt = draftToCreatePayload(buildOrderPayload({
      serviceType: prefill.serviceType,
      currentService: service,
      pickupAddress: prefill.pickupAddress,
      pickupLat: prefill.pickupLat,
      pickupLng: prefill.pickupLng,
      pickupNotes: prefill.pickupNotes,
      dropoffs: prefill.dropoffs,
      deliveryType: prefill.deliveryType ?? 'standard',
      paymentMethod: prefill.paymentMethod ?? 'card',
      selectedCardId: prefill.selectedCardId,
      otherPaymentDetails: prefill.otherPaymentDetails,
      priority: prefill.priority,
      notes: prefill.notes,
      validItems: prefill.items,
      description: prefill.description,
      scheduledDate: prefill.scheduledDate,
      scheduledTime: prefill.scheduledTime,
      tenantTimezone: TZ,
      total: 20,
      routedTo: service.routesTo,
      driverName: null,
      branchId: prefill.branchId,
      couponCode: prefill.couponCode,
      tags: prefill.tags,
      fulfillmentType: prefill.fulfillment,
      measurementMode: prefill.measurementMode,
      packageWeightInput: prefill.packageWeightInput,
      weightUnit: 'kg',
      packageLengthCm: prefill.packageLengthCm,
      packageWidthCm: prefill.packageWidthCm,
      packageHeightCm: prefill.packageHeightCm,
      packageType: prefill.packageType,
    }));

    expect(rebuilt).toMatchObject({
      order_origin: 'customer:package',
      fulfillment_type: 'takeaway',
      pickup_location_id: 3,
      pickup_address: '1 Market Square, Springfield',
      pickup_notes: 'Ring the bell',
      delivery_type: 'express',
      priority: 'high',
      payment_method: 'card',
      payment_method_id: 17,
      notes: 'Call when you arrive',
      tags: ['Fragile', 'Gift'],
      coupon_code: 'WELCOME10',
      weight_kg: 1.5,
      length_cm: 30,
      width_cm: 20,
      height_cm: 10,
      volume_l: 6,
      package_type: 'small_box',
    });
    expect(rebuilt.items).toEqual([
      { name: 'Gyoza · 6 pieces', quantity: 2, price: 8.5, product_id: 4, product_variant_id: 41, sku: 'GYO-6' },
      { name: 'Green tea', quantity: 1, price: 3, product_id: 9, product_variant_id: 90, sku: undefined },
    ]);
    expect(rebuilt.dropoffs).toEqual([
      {
        address: '12 Main Street, Springfield, IL, 62701, United States',
        lat: 39.78,
        lng: -89.65,
        full_name: 'Maria Garcia',
        phone: '+12175550101',
        notes: 'Leave at the front desk',
        scheduled_at: undefined,
        dropoff_type: 'reception',
        proof_required: false,
      },
      {
        address: '48 Oak Avenue, Springfield',
        lat: undefined,
        lng: undefined,
        full_name: undefined,
        phone: undefined,
        notes: undefined,
        scheduled_at: undefined,
        dropoff_type: 'customer',
        proof_required: true,
      },
    ]);
  });
});

describe('draftToPrefill — a store-pickup draft', () => {
  const pickup = draftToPrefill({
    fulfillment_type: 'store_pickup',
    order_origin: 'customer:food',
    stops: [],
    dropoff_address: null,
    pickup_address: '1 Market Square, Springfield',
    delivery_type: 'standard',
    payment_method: 'cash',
    discount_code: 'WELCOME10',
    discount_amount: 2,
    draft: {
      items: [{ name: 'Ramen', quantity: 1, price: 12, product_id: 2, product_variant_id: 20, sku: 'RAM-1' }],
      pickup_location_id: 5,
      payment_method_id: null,
      service_type: 'food',
      description: null,
      has_delivery_address: true,
    },
  }, TZ);

  it('skips the chooser as a store pickup and keeps the store it is collected from', () => {
    expect(pickup.fulfillment).toBe('store_pickup');
    expect(pickup.serviceType).toBe('food');
    expect(pickup.branchId).toBe(5);
  });

  it('keeps one unused drop off slot and no coupon', () => {
    expect(pickup.dropoffs).toHaveLength(1);
    expect(pickup.dropoffs[0].address.street).toBe('');
    expect(pickup.couponCode).toBe('');
    expect(pickup.couponDiscount).toBe(0);
  });

  it('keeps its items and its cash payment', () => {
    expect(pickup.items).toHaveLength(1);
    expect(pickup.items[0].product_variant_id).toBe(20);
    expect(pickup.paymentMethod).toBe('cash');
    expect(pickup.selectedCardId).toBeNull();
  });

  it('ignores a delivery address left on a pickup', () => {
    const withStops = draftToPrefill({
      fulfillment_type: 'store_pickup',
      stops: [{ address: '12 Main Street', lat: 1, lng: 2 }],
    }, TZ);

    expect(withStops.dropoffs).toHaveLength(1);
    expect(withStops.dropoffs[0].address.street).toBe('');
    expect(withStops.dropoffs[0].lat).toBeNull();
  });
});

describe('draftToPrefill — a draft saved without an address', () => {
  it('treats "Pending address" as no address, and drops the pin with it', () => {
    const prefill = draftToPrefill(deliveryDraft({
      stops: [{ address: 'Pending address', lat: 23.8, lng: 90.4, full_name: 'Maria Garcia' }],
      dropoff_address: 'Pending address',
    }), TZ);

    expect(prefill.dropoffs).toHaveLength(1);
    expect(prefill.dropoffs[0].address.street).toBe('');
    expect(formatAddressString(prefill.dropoffs[0].address)).toBe('');
    expect(prefill.dropoffs[0].lat).toBeNull();
    expect(prefill.dropoffs[0].lng).toBeNull();
    // What was entered beside the missing address is still there.
    expect(prefill.dropoffs[0].recipientName).toBe('Maria Garcia');
  });

  it('reads the placeholder in any casing, and on the single-address field too', () => {
    const prefill = draftToPrefill({ stops: [], dropoff_address: ' pending ADDRESS ' }, TZ);

    expect(prefill.dropoffs).toHaveLength(1);
    expect(prefill.dropoffs[0].address.street).toBe('');
  });
});

describe('draftToPrefill — missing fields', () => {
  it('opens a draft with nothing in it as a blank delivery order', () => {
    const blank: DraftPrefill = draftToPrefill({}, TZ);

    expect(blank).toMatchObject({
      fulfillment: 'takeaway',
      serviceType: 'package',
      description: '',
      branchId: null,
      pickupNotes: '',
      deliveryType: null,
      scheduledDate: '',
      scheduledTime: '',
      priority: 'normal',
      paymentMethod: null,
      selectedCardId: null,
      notes: '',
      tags: [],
      couponCode: '',
      measurementMode: 'weight',
      packageWeightInput: '',
      packageLengthCm: '',
      packageType: '',
    });
    // One blank line and one empty stop — what a new order starts with.
    expect(blank.items).toEqual([{ name: '', quantity: 1, price: 0 }]);
    expect(blank.dropoffs).toHaveLength(1);
    expect(blank.dropoffs[0].address.street).toBe('');
  });

  it('reads the service from the order when an older payload has no draft block', () => {
    const older = draftToPrefill({
      order_origin: 'customer:documents',
      special_instructions: 'Two signed contracts',
      dropoff_address: '12 Main Street',
      dropoff_lat: 1.5,
      dropoff_lng: 2.5,
    }, TZ);

    expect(older.serviceType).toBe('documents');
    expect(older.description).toBe('Two signed contracts');
    expect(older.dropoffs[0].address.street).toBe('12 Main Street');
    expect(older.dropoffs[0].lat).toBe(1.5);
  });

  it('keeps the text of a description service out of the item list', () => {
    const documents = draftToPrefill({
      draft: {
        items: [{ name: 'Two signed contracts', quantity: 1, price: 0, product_id: null, product_variant_id: null, sku: null }],
        pickup_location_id: null,
        payment_method_id: null,
        service_type: 'documents',
        description: 'Two signed contracts',
        has_delivery_address: false,
      },
    }, TZ);

    expect(documents.description).toBe('Two signed contracts');
    expect(documents.items).toEqual([{ name: '', quantity: 1, price: 0 }]);
  });

  it('falls back safely on values the wizard does not know', () => {
    const odd = draftToPrefill({
      // An unknown service, payment method and priority, a bad schedule.
      order_origin: 'customer:helicopter',
      payment_method: 'crypto' as never,
      priority: 'whenever' as never,
      scheduled_at: 'not a date',
      delivery_type: '' as never,
      stops: [{ address: '12 Main Street', dropoff_type: 'catapult' }],
      package_details: { weight_kg: 0, length_cm: null },
      tags: ['Fragile', '', '  '],
      draft: {
        items: [
          { name: '', quantity: 0, price: 0, product_id: null, product_variant_id: null, sku: null },
          { name: 'Gyoza', quantity: 0, price: 5, product_id: 1, product_variant_id: 10, sku: null },
        ],
        pickup_location_id: null,
        payment_method_id: 9,
        service_type: 'helicopter',
        description: null,
        has_delivery_address: true,
      },
    }, TZ);

    expect(odd.serviceType).toBe('package');
    expect(odd.paymentMethod).toBeNull();
    // A card id is only meaningful beside the card method.
    expect(odd.selectedCardId).toBeNull();
    expect(odd.priority).toBe('normal');
    expect(odd.deliveryType).toBeNull();
    expect(odd.scheduledDate).toBe('');
    expect(odd.dropoffs[0].dropoffType).toBe('customer');
    expect(odd.packageWeightInput).toBe('');
    expect(odd.tags).toEqual(['Fragile']);
    // The nameless, unlinked line is dropped; a zero quantity becomes one.
    expect(odd.items).toEqual([
      { name: 'Gyoza', quantity: 1, price: 5, product_id: 1, product_variant_id: 10, sku: undefined },
    ]);
  });
});

describe('addressFromSavedLine', () => {
  it('formats back to the line it was saved as', () => {
    for (const saved of [
      '12 Main Street',
      '12 Main Street, Springfield, IL, 62701, United States',
      'House 12, Road 5, Dhanmondi, Dhaka, Dhaka Division, 1209, Bangladesh',
    ]) {
      expect(formatAddressString(addressFromSavedLine(saved))).toBe(saved);
    }
  });

  it('keeps a repeated part (a city and state with one name)', () => {
    const saved = '350 5th Avenue, New York, New York, 10118, United States';
    const address = addressFromSavedLine(saved);

    expect(formatAddressString(address)).toBe(saved);
    expect(address).toMatchObject({ street: '350 5th Avenue', city: 'New York', state: 'New York' });
  });

  it('is empty for no address and for the placeholder', () => {
    for (const none of [null, undefined, '', '   ', 'Pending address']) {
      expect(addressFromSavedLine(none).street).toBe('');
    }
  });
});

describe('anchorStopsToSavedAddresses', () => {
  const saved = [
    { id: 7, formatted: '12 Main Street, Springfield, IL, 62701, United States' },
    { id: 8, formatted: '9 Elm Road' },
  ];

  it('re-attaches a reopened stop to the saved address it is exactly', () => {
    const { dropoffs } = draftToPrefill(deliveryDraft(), TZ);

    const anchored = anchorStopsToSavedAddresses(dropoffs, saved);

    expect(anchored[0].savedId).toBe(7);
    // No saved address matches the second stop: it stays a one-off entry.
    expect(anchored[1].savedId).toBeNull();
    // Only the anchor changes — the address and pin are the draft's own.
    expect(anchored[0].lat).toBe(39.78);
  });

  it('returns the same stops when nothing matches, and never anchors an empty stop', () => {
    const { dropoffs } = draftToPrefill({ stops: [{ address: 'Pending address' }] }, TZ);

    expect(anchorStopsToSavedAddresses(dropoffs, [{ id: 1, formatted: '' }, ...saved])).toBe(dropoffs);
  });
});
