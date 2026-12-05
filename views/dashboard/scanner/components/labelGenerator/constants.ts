import type { LabelFilters } from './types';
import { ORDER_STATUS_LABELS } from '../../../../../services/orderStatus';

export const EMPTY_FILTERS: LabelFilters = { status: [], paymentMethod: [], priority: [], deliveryType: [], printStatus: ['not_printed'], amountMin: '', amountMax: '' };

export const STATUS_OPTIONS = [
  { value: 'assigned', label: 'Assigned', dotColor: 'bg-amber-500' },
  { value: 'picked_up', label: 'Picked up', dotColor: 'bg-cyan-500' },
  { value: 'in_transit', label: ORDER_STATUS_LABELS.in_transit, dotColor: 'bg-blue-500' },
  { value: 'delivered', label: 'Delivered', dotColor: 'bg-emerald-500' },
  { value: 'failed', label: 'Failed', dotColor: 'bg-rose-500' },
];

export const PAYMENT_OPTIONS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'online', label: 'Online' },
  { value: 'wallet', label: 'Wallet' },
];

export const PRIORITY_OPTIONS = [
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

export const TYPE_OPTIONS = [
  { value: 'standard', label: 'Standard' },
  { value: 'express', label: 'Express' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'food', label: 'Food' },
  { value: 'grocery', label: 'Grocery' },
  { value: 'parcel', label: 'Parcel' },
  { value: 'documents', label: 'Documents' },
];

export const PRINT_STATUS_OPTIONS = [
  { value: 'not_printed', label: 'Not printed', dotColor: 'bg-amber-500' },
  { value: 'printed', label: 'Printed', dotColor: 'bg-emerald-500' },
];
