import type { InvoicePaymentMethod } from '../../../../../services/invoices';

export const PAYMENT_METHODS: { value: InvoicePaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash on delivery' },
  { value: 'card', label: 'Card' },
  { value: 'online', label: 'Online' },
  { value: 'other', label: 'Other' },
];
