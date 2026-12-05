import { describe, expect, it } from 'vitest';
import { adaptMerchantRefund, sumInvoicedTotal } from './helpers';
import type { ApiInvoice } from '../../../../services/invoices';
import type { MerchantRefund } from '../../../../services/refunds';

const inv = (total: number, orderStatus: string | null): ApiInvoice =>
  ({ total, order: orderStatus === null ? null : { id: 1, order_number: '1', status: orderStatus } } as unknown as ApiInvoice);

describe('sumInvoicedTotal', () => {
  it('leaves out invoices of cancelled and failed orders', () => {
    expect(sumInvoicedTotal([inv(10, 'delivered'), inv(5, 'cancelled'), inv(7, 'failed'), inv(3, null)])).toBe(13);
  });
  it('is zero for no invoices', () => {
    expect(sumInvoicedTotal([])).toBe(0);
  });
});

describe('adaptMerchantRefund', () => {
  const base = {
    id: 1, order_id: 1, order_number: '1', amount_cents: 500, currency: 'USD',
    reason: 'Wrong_item', status: 'completed', requested_at: '2026-12-03T13:45:00Z',
  } as unknown as MerchantRefund;

  it('humanises the stored reason', () => {
    expect(adaptMerchantRefund(base).reason).toBe('Wrong item');
  });
  it('carries a destination only when the API sent one', () => {
    expect(adaptMerchantRefund(base).destination).toBeNull();
    expect(adaptMerchantRefund({ ...base, destination: "the customer's wallet" } as MerchantRefund).destination).toBe("the customer's wallet");
  });
});
