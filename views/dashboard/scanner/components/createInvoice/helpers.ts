import type { InvoicePaymentMethod } from '../../../../../services/invoices';

export function paymentLabel(method: InvoicePaymentMethod | string | null | undefined): string {
  switch (method) {
    case 'cash': return 'Cash on delivery';
    case 'card': return 'Card';
    case 'online': return 'Online';
    case 'other': return 'Other';
    case 'wallet': return 'Wallet';
    default: return 'Other';
  }
}
