import type { Invoice } from '../../../../data/mockDashboardData';
import type { ApiInvoice } from '../../../../services/invoices';
import type { MerchantRefund } from '../../../../services/refunds';
import type { MerchantPaymentMethod } from '../../../../services/merchantPaymentMethods';
import type { PaymentMethod as PaymentMethodVM } from '../components/PaymentMethodsTab';
import { refundReasonLabel } from '../../../../utils/refundReason';

/* ------------------------------------------------------------------ */
/*  API → view-model adapter                                          */
/* ------------------------------------------------------------------ */

/**
 * Adapts a single `ApiInvoice` (server shape from `services/invoices.ts`)
 * into the legacy `Invoice` view-model that the child components
 * (`OverviewTab`, `InvoicesTab`, `InvoiceDetailModal`) already expect.
 *
 * Notes on shape mapping:
 *  - The merchant invoice service has no first-class `paid` / `pending` /
 *    `overdue` payment status — it tracks `print_status` instead. Until
 *    the backend adds a real payment-lifecycle field, every fetched
 *    invoice is surfaced as `paid` (these are receipts for completed
 *    orders, not unpaid bills). The legacy mock shape only supported
 *    paid/pending/overdue so we collapse to `paid` rather than invent
 *    a fake bucket.
 *  - `dueDate` does not exist on `ApiInvoice` — we mirror `created_at`.
 *  - `paymentMethod` is mapped from `payment_method` for display.
 *  - `subtotal` / `shipping_fee` / `currency` are carried through so the
 *    detail modal can foot the totals (Subtotal + Shipping + Adjustments ===
 *    Total) and every amount renders in the invoice's own currency.
 */
export function adaptApiInvoice(api: ApiInvoice): Invoice {
  const issued = new Date(api.created_at);
  return {
    id: String(api.id),
    invoiceNumber: api.invoice_number,
    date: issued,
    dueDate: issued,
    amount: Number(api.total) || 0,
    subtotal: Number(api.subtotal) || 0,
    shippingFee: Number(api.shipping_fee) || 0,
    currency: api.currency || 'USD',
    status: 'paid',
    items: (api.items ?? []).map((it) => ({
      description: it.name,
      quantity: it.quantity,
      rate: it.price,
      amount: it.price * it.quantity,
    })),
    paymentMethod: api.payment_method,
  };
}

/** Order statuses whose invoices never collected money. */
const VOIDED_ORDER_STATUSES = new Set(['cancelled', 'canceled', 'failed']);

/**
 * "Total invoiced": the sum of invoice totals, leaving out invoices whose
 * order was cancelled or failed (that money was never invoiced in any real
 * sense). Invoices not tied to an order (manual) always count.
 */
export function sumInvoicedTotal(invoices: ApiInvoice[]): number {
  return invoices.reduce((sum, inv) => {
    const orderStatus = inv.order?.status?.toLowerCase() ?? null;
    if (orderStatus && VOIDED_ORDER_STATUSES.has(orderStatus)) return sum;
    return sum + (Number(inv.total) || 0);
  }, 0);
}

/**
 * Adapts a `MerchantRefund` (server shape) into the row shape the
 * `RefundsTab` timeline renders. The tab paints three palette buckets —
 * `'completed'`, `'rejected'`, and `'pending'` — so we collapse the API
 * status directly to one of those here (single source of truth) rather
 * than remapping again inside the tab. `'completed'` stays `'completed'`,
 * `'rejected'` stays `'rejected'`, and both `'pending'` and `'processing'`
 * fall through to `'pending'`.
 */
export function adaptMerchantRefund(refund: MerchantRefund) {
  const status =
    refund.status === 'completed'
      ? 'completed'
      : refund.status === 'rejected'
        ? 'rejected'
        : 'pending';
  return {
    id: String(refund.id),
    orderId: refund.order_number,
    amount: refund.amount_cents / 100,
    currency: refund.currency,
    reason: refundReasonLabel(refund.reason),
    status,
    // Where the money went ("the customer's wallet", "the original payment
    // method") — only the API knows; the list payload does not carry it yet.
    destination: ((refund as { destination?: string | null }).destination ?? null) || null,
    requestedAt: new Date(refund.requested_at),
  };
}

/**
 * Adapts a `MerchantPaymentMethod` (server shape) into the legacy
 * `PaymentMethodVM` consumed by `PaymentMethodsTab`. The backend stores
 * card-only data for now, so every method is surfaced as `type: 'card'`
 * with the expiry rendered as `MM/YYYY` from `exp_month` / `exp_year`.
 */
export function adaptMerchantPaymentMethod(pm: MerchantPaymentMethod): PaymentMethodVM {
  const month = pm.exp_month != null ? String(pm.exp_month).padStart(2, '0') : '--';
  const year = pm.exp_year != null ? String(pm.exp_year) : '----';
  return {
    id: String(pm.id),
    type: 'card',
    brand: pm.brand || 'Card',
    last4: pm.last4,
    expiry: `${month}/${year}`,
    isDefault: pm.is_default,
  };
}

/* ------------------------------------------------------------------ */
/*  Add-payment-method form parser                                    */
/* ------------------------------------------------------------------ */

/**
 * The legacy add-card modal collects free-text inputs (number, name,
 * expiry MM/YY, cvv). The backend expects normalized fields. We derive
 * `brand` from the BIN (first digit), strip whitespace from the number
 * to pull last 4, and split `MM/YY` into the int pair the API wants.
 *
 * Returns `null` when the inputs are too incomplete to submit — caller
 * surfaces a generic validation toast in that case.
 */
export function parseNewCardForm(input: {
  number: string;
  name: string;
  expiry: string;
  cvv: string;
}): { brand: string; last4: string; exp_month: number; exp_year: number; holder_name: string } | null {
  const digits = input.number.replace(/\D/g, '');
  if (digits.length < 4) return null;
  const last4 = digits.slice(-4);

  const expiryParts = input.expiry.split('/').map((s) => s.trim());
  if (expiryParts.length !== 2) return null;
  const expMonth = Number.parseInt(expiryParts[0], 10);
  let expYear = Number.parseInt(expiryParts[1], 10);
  if (!Number.isFinite(expMonth) || !Number.isFinite(expYear)) return null;
  if (expYear < 100) expYear = 2000 + expYear;

  const head = digits[0];
  const brand =
    head === '4'
      ? 'Visa'
      : head === '5'
        ? 'Mastercard'
        : head === '3'
          ? 'American Express'
          : head === '6'
            ? 'Discover'
            : 'Card';

  return {
    brand,
    last4,
    exp_month: expMonth,
    exp_year: expYear,
    holder_name: input.name.trim() || 'Cardholder',
  };
}
