import type { InvoiceFilters } from './types';

export const EMPTY_FILTERS: InvoiceFilters = {
  paymentMethod: [],
  printStatus: ['not_printed'],
  source: [],
  amountMin: '',
  amountMax: '',
};

export const SOURCE_OPTIONS = [
  { value: 'order', label: 'From order' },
  { value: 'manual', label: 'Manual' },
];

export const PAYMENT_OPTIONS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'online', label: 'Online' },
  { value: 'other', label: 'Other' },
  { value: 'wallet', label: 'Wallet' },
];

export const PRINT_STATUS_OPTIONS = [
  { value: 'not_printed', label: 'Not printed', dotColor: 'bg-amber-500' },
  { value: 'printed', label: 'Printed', dotColor: 'bg-emerald-500' },
];
