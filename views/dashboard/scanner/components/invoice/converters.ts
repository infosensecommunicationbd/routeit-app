import type { ApiLabel } from '../../../../../services/labels';
import type { ApiInvoice } from '../../../../../services/invoices';
import { getCachedMerchantBrand, type MerchantBrand } from '../../../../../services/merchantBrand';
import type { DummyOrder } from '../../../orders/types';
import type { InvoiceData, InvoiceLineItem } from './types';
import { formatInvoiceDate, paymentMethodLabel, deliveryTypeLabel } from './formatters';

/* ================================================================================
 * Adapters — convert source shapes into InvoiceData
 * ================================================================================ */

/** Build an InvoiceData from an API label + its embedded order snapshot. Used by
 *  the Labels tab row action. */
export function apiLabelToInvoiceData(label: ApiLabel, brand?: MerchantBrand): InvoiceData {
  const b = brand ?? getCachedMerchantBrand();
  const o = label.order;
  const orderNumber = o?.order_number ?? label.order_reference ?? label.label_number;
  const items: InvoiceLineItem[] = (o?.items ?? []).map((i) => ({
    name: i.name,
    quantity: i.quantity,
    unitPrice: Number(i.price),
  }));
  const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const total = Number(o?.total ?? subtotal);
  const shippingFee = Math.max(0, total - subtotal);
  const customerAddress = label.dropoff_address ?? o?.customer?.address ?? '';
  const customerName = label.customer_name ?? o?.customer?.name ?? '-';
  const customerEmail = label.customer_email ?? o?.customer?.email ?? null;
  const customerPhone = label.customer_phone ?? o?.customer?.phone ?? null;
  return {
    merchantName: label.merchant_name ?? b.name ?? '',
    merchantTagline: label.merchant_tagline ?? b.tagline,
    merchantAddress: b.address,
    merchantPhone: b.phone,
    merchantEmail: b.email,
    merchantWebsite: b.website,
    merchantLogoUrl: b.logoUrl,
    invoiceNumber: orderNumber,
    invoiceDate: formatInvoiceDate(o?.created_at ?? label.created_at ?? new Date().toISOString()),
    orderNumber,
    paymentMethodLabel: paymentMethodLabel(o?.payment_method),
    deliveryTypeLabel: deliveryTypeLabel(o?.delivery_type),
    barcodeValue: orderNumber.replace('#', ''),
    billToName: customerName,
    billToAddress: customerAddress,
    billToEmail: customerEmail,
    billToPhone: customerPhone,
    shipToName: customerName,
    shipToAddress: customerAddress,
    shipToPhone: null,
    items,
    subtotal,
    shippingFee,
    shippingMethod: deliveryTypeLabel(o?.delivery_type),
    total,
    currency: b.currency,
    customerNote: o?.notes ?? null,
  };
}

/** Build an InvoiceData from a richer DummyOrder (the OrdersView row shape). The
 *  DummyOrder already carries the breakdown so we don't have to re-derive it. */
export function dummyOrderToInvoiceData(order: DummyOrder, brand?: MerchantBrand): InvoiceData {
  const b = brand ?? getCachedMerchantBrand();
  const items: InvoiceLineItem[] = order.items.map((i) => ({
    name: i.name,
    quantity: i.quantity,
    unitPrice: Number(i.price),
  }));
  const subtotal = typeof order.subtotal === 'number'
    ? order.subtotal
    : items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const shippingFee = typeof order.deliveryFee === 'number'
    ? order.deliveryFee
    : Math.max(0, order.total - subtotal);
  const address = order.customer.address || order.dropoff?.address || '';
  return {
    merchantName: b.name,
    merchantTagline: b.tagline,
    merchantAddress: b.address,
    merchantPhone: b.phone,
    merchantEmail: b.email,
    merchantWebsite: b.website,
    merchantLogoUrl: b.logoUrl,
    invoiceNumber: order.orderNumber,
    invoiceDate: formatInvoiceDate(order.createdAt),
    orderNumber: order.orderNumber,
    paymentMethodLabel: paymentMethodLabel(order.paymentMethod),
    deliveryTypeLabel: deliveryTypeLabel(order.deliveryType),
    barcodeValue: order.orderNumber.replace('#', ''),
    billToName: order.customer.name,
    billToAddress: address,
    billToEmail: order.customer.email || null,
    billToPhone: order.customer.phone || null,
    // `Recipient` only carries name + phone; the ship-to address still lives
    // on the order's dropoff/customer record, so fall back there.
    shipToName: order.recipient?.name || order.customer.name,
    shipToAddress: address,
    // `Recipient` carries a phone when the order was placed for someone else —
    // surface it so the printed ship-to block has the delivery contact.
    shipToPhone: order.recipient?.phone || null,
    items,
    subtotal,
    shippingFee,
    shippingMethod: deliveryTypeLabel(order.deliveryType),
    total: order.total,
    currency: b.currency,
    customerNote: order.notes || null,
  };
}

/** Build an InvoiceData from a persisted ApiInvoice row. Reads the snapshot
 *  fields directly so an invoice keeps its issue-time data even when the
 *  underlying order is later edited. Used by the Invoices list (preview /
 *  print row actions) and by CreateInvoice after a successful save. */
export function apiInvoiceToInvoiceData(invoice: ApiInvoice, brand?: MerchantBrand): InvoiceData {
  const b = brand ?? getCachedMerchantBrand();
  const items: InvoiceLineItem[] = (invoice.items ?? []).map((i) => ({
    name: i.name,
    quantity: i.quantity,
    unitPrice: Number(i.price),
  }));
  return {
    // Merchant lines fall back to the live brand cache only when the
    // snapshot doesn't carry the field — keeps very old invoices
    // (issued before the snapshot columns existed) presentable.
    merchantName: invoice.merchant_name ?? b.name ?? '',
    merchantTagline: invoice.merchant_tagline ?? b.tagline,
    merchantAddress: invoice.merchant_address ?? b.address,
    merchantPhone: invoice.merchant_phone ?? b.phone,
    merchantEmail: invoice.merchant_email ?? b.email,
    merchantWebsite: invoice.merchant_website ?? b.website,
    merchantLogoUrl: b.logoUrl,
    invoiceNumber: invoice.invoice_number,
    invoiceDate: formatInvoiceDate(invoice.created_at ?? new Date().toISOString()),
    orderNumber: invoice.order_reference ?? invoice.order?.order_number ?? invoice.invoice_number,
    paymentMethodLabel: paymentMethodLabel(invoice.payment_method),
    paymentStatus: invoice.payment_status,
    deliveryTypeLabel: undefined,
    barcodeValue: invoice.invoice_number.replace('#', ''),
    billToName: invoice.customer_name ?? '-',
    billToAddress: invoice.customer_address,
    billToEmail: invoice.customer_email,
    billToPhone: invoice.customer_phone,
    // Ship-to falls back to the bill-to (customer_*) snapshot when the
    // merchant didn't enter a distinct shipping identity. Distinct ship-to
    // values display on their own block in the invoice.
    shipToName: invoice.ship_to_name ?? invoice.customer_name ?? '-',
    shipToAddress: invoice.ship_to_address ?? invoice.customer_address,
    // Only a distinct ship-to phone renders — when null the bill-to phone
    // already covers the contact, so we don't duplicate it.
    shipToPhone: invoice.ship_to_phone,
    items,
    subtotal: Number(invoice.subtotal),
    shippingFee: Number(invoice.shipping_fee),
    shippingMethod: null,
    total: Number(invoice.total),
    currency: invoice.currency,
    customerNote: invoice.notes ?? null,
  };
}

