import type { FromOrderDraft, ManualDraft } from './types';

export const INITIAL_FROM_ORDER_DRAFT: FromOrderDraft = {
  pickupAddress: '',
  dropoffAddress: '',
  customerName: '',
  customerPhone: '',
  customerEmail: '',
};

export const INITIAL_MANUAL_DRAFT: ManualDraft = {
  orderNumber: '',
  pickupAddress: '',
  dropoffAddress: '',
  customerName: '',
  customerPhone: '',
  customerEmail: '',
  deliveryType: 'standard',
  priority: 'normal',
  paymentMethod: 'cash',
  totalAmount: '',
  weight: '',
  itemCount: '1',
  notes: '',
  tags: [],
};

export const DELIVERY_TYPE_OPTIONS = [
  'standard',
  'express',
  'scheduled',
  'food',
  'grocery',
  'parcel',
  'documents',
] as const;

export const HANDLING_TAGS = [
  'Fragile',
  'Keep upright',
  'Temperature sensitive',
  'Do not stack',
  'Perishable',
  'Heavy',
  'Gift',
  'Notify customer',
  'Return if away',
];
