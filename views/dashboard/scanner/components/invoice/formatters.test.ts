import { describe, expect, it } from 'vitest';
import { defaultInvoiceTerms, invoicePaymentLine } from './formatters';

describe('invoice payment wording', () => {
  it('says the money is in only when the invoice is known to be paid', () => {
    expect(invoicePaymentLine('Card', 'paid')).toBe('Payment has been received in full. Thank you.');
    expect(invoicePaymentLine('Wallet', 'paid')).toContain('received in full');
  });

  it('never claims payment for a cancelled or unpaid order', () => {
    expect(invoicePaymentLine('Wallet', 'cancelled')).toBe('This order was cancelled. No payment is due.');
    expect(invoicePaymentLine('Card', 'due')).toBe('Payment is due.');
    expect(invoicePaymentLine('Card')).toBe('Payment method: Card.');
    expect(invoicePaymentLine('Card')).not.toContain('received');
  });

  it('asks for cash at the door while a cash order is unpaid', () => {
    expect(invoicePaymentLine('Cash on delivery', 'due')).toContain('due upon delivery');
    expect(invoicePaymentLine('Cash on delivery')).toContain('due upon delivery');
  });

  it('opens the terms with that sentence', () => {
    const [first] = defaultInvoiceTerms({ merchantName: 'Local Courier', paymentMethodLabel: 'Card', paymentStatus: 'cancelled' });
    expect(first.startsWith('This order was cancelled. No payment is due.')).toBe(true);
  });
});
