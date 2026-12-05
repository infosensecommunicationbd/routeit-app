import type { InvoiceData, InvoiceLineItem } from '../../../dashboard/scanner/components/Invoice';
import { formatInvoiceDate } from '../../../dashboard/scanner/components/Invoice';
import type { MerchantBrand } from '../../../../services/merchantBrand';
import { deliveryTypeLabel, paymentMethodLabel } from '../../../../services/orderVocabulary';
import { parseServerDate } from '../../../../utils/date';
import type { CustomerOrderWithExtras } from './types';

/** Bill-to identity for the printed receipt. The order's own contact snapshot
 *  (`customer{}` on the payload) is authoritative; the caller resolves the
 *  session fallback before passing, so nothing here invents a name. */
export interface CustomerInvoiceParty {
  name: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
}

/**
 * Build the printable receipt for the CUSTOMER order-details page.
 *
 * Mirrors `dummyOrderToInvoiceData` (`views/dashboard/scanner/components/invoice/converters.ts`)
 * field-for-field so the customer's printout is the same document the merchant
 * prints for the same order — merchant block from the brand, lines from the
 * order's own items, subtotal / shipping from the persisted fee components.
 *
 * Money note: `total` stays TIP-EXCLUSIVE here on purpose. The invoice renderer
 * derives its Discount line as `subtotal + shipping − total`, so a tip-inclusive
 * total would silently swallow the tip into a wrong Discount figure and the
 * document would not foot. The tip is a customer→driver transfer and has no
 * line on the invoice template; the on-screen receipt (which does have a
 * `Driver tip` row) is where the tip-inclusive total lives.
 */
export function customerOrderToInvoiceData(
  order: CustomerOrderWithExtras,
  brand: MerchantBrand,
  billTo: CustomerInvoiceParty,
  opts: { subtotal: number; deliveryFee: number; total: number; createdAt?: string | null },
): InvoiceData {
  // Read the creation instant as UTC, exactly like every other stamp on the
  // page. `order.date` is the truncated `YYYY-MM-DD HH:mm` form, which
  // `new Date()` would read as browser-local and shift by the tz offset.
  const createdAt = parseServerDate(opts.createdAt ?? order.date);
  const items: InvoiceLineItem[] = (order.itemsList ?? []).map((i) => ({
    name: i.name,
    quantity: i.quantity,
    unitPrice: Number(i.price ?? 0),
    imageUrl: i.image ?? null,
  }));
  const typeLabel = deliveryTypeLabel(order.deliveryTypeRaw);
  const address = billTo.address || order.address || '';
  return {
    merchantName: brand.name,
    merchantTagline: brand.tagline,
    merchantAddress: brand.address,
    merchantPhone: brand.phone,
    merchantEmail: brand.email,
    merchantWebsite: brand.website,
    merchantLogoUrl: brand.logoUrl,
    invoiceNumber: order.orderNumber,
    invoiceDate: createdAt ? formatInvoiceDate(createdAt) : '',
    orderNumber: order.orderNumber,
    paymentMethodLabel: paymentMethodLabel(order.paymentMethod),
    deliveryTypeLabel: typeLabel,
    barcodeValue: order.orderNumber.replace('#', ''),
    billToName: billTo.name,
    billToAddress: address,
    billToEmail: billTo.email || null,
    billToPhone: billTo.phone || null,
    shipToName: billTo.name,
    shipToAddress: order.address || address,
    items,
    subtotal: opts.subtotal,
    shippingFee: opts.deliveryFee,
    shippingMethod: typeLabel,
    total: opts.total,
    currency: brand.currency,
    customerNote: order.notes || null,
  };
}
