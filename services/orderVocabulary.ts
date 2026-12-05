/**
 * Canonical order VOCABULARY — the single source of truth for how an order's
 * delivery type and payment method are WORDED across every surface (merchant
 * dashboard, customer portal, driver app, public tracking page).
 *
 * Sibling of `services/orderStatus.ts`, which owns the same job for statuses.
 * Why this module exists: the merchant order detail and the customer order
 * detail each kept their own delivery-type map, so the SAME order read
 * "Dispatch now" to the merchant and "Standard" to the customer. Raw lowercase
 * keys remain the comparison values (see the docs/DEVELOPMENT_RULES.md "enum vs display"
 * rule) — only the label is unified here.
 *
 * The merchant map is canonical; the customer converges onto it.
 */

/**
 * Delivery-type keys. Mirrors `DeliveryType` in `views/dashboard/orders/types`
 * — the `(string & {})` branch keeps autocomplete on the seed keys while still
 * accepting the merchant-defined rate keys the API can return, and it is what
 * gives {@link DELIVERY_TYPE_LABELS} its string index signature. Declared here
 * rather than imported so a `services/` module never depends on `views/`.
 */
import { isTerminalStatus } from './orderStatus';

export type DeliveryTypeKey =
  | 'standard'
  | 'express'
  | 'scheduled'
  | 'food'
  | 'grocery'
  | 'parcel'
  | 'documents'
  | (string & {});

// Labels align with the Add New Order wizard's Order-type card wording:
// `standard` (the default when not scheduled) reads as "Dispatch now",
// `scheduled` stays "Scheduled". Other delivery-type values are kept with
// their natural labels since they describe *what* the delivery is, not when.
export const DELIVERY_TYPE_LABELS: Record<DeliveryTypeKey, string> = {
  standard: 'Dispatch now', express: 'Express', scheduled: 'Scheduled',
  food: 'Food', grocery: 'Grocery', parcel: 'Parcel', documents: 'Documents',
};

/**
 * Resolve a backend delivery-type key to a display label. Known keys map via
 * {@link DELIVERY_TYPE_LABELS}; unknown merchant-defined keys are humanized
 * ("white_glove" → "White glove", "same_day" → "Same day"). Falls back to the
 * `standard` label.
 */
export const deliveryTypeLabel = (key: string | null | undefined): string => {
  if (!key) return DELIVERY_TYPE_LABELS.standard;
  if (DELIVERY_TYPE_LABELS[key]) return DELIVERY_TYPE_LABELS[key];
  const s = key.replace(/[_-]+/g, ' ').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : DELIVERY_TYPE_LABELS.standard;
};

/**
 * The delivery-type label for an order list / detail. "Dispatch now" is an
 * instruction for an order still to be dispatched, so on a finished order
 * (delivered, cancelled, failed) the standard type reads as a dash instead;
 * other types ("Express", "Scheduled", ...) describe the order and stay.
 */
export const deliveryTypeLabelForOrder = (
  key: string | null | undefined,
  status: string | null | undefined,
): string => {
  if ((!key || key === 'standard') && isTerminalStatus(status)) return '-';
  return deliveryTypeLabel(key);
};

/** Payment-method keys. Mirrors `PaymentMethod` (merchant) and
 *  `CustomerPaymentMethod` (customer) — the two unions are identical. */
export type PaymentMethodKey = 'cash' | 'card' | 'online' | 'other' | 'wallet';

/**
 * DEFAULT payment-method rendering — the short, title-cased form the merchant
 * order detail has always shown ("Cash", "Card", "Online", "Other"). Every
 * order-detail surface should call this so the merchant and customer pages
 * read the same word for the same order.
 *
 * Defensive title-case + null-safety: the API can return a payment method
 * string that's empty / unexpected, and an unhandled null here would crash the
 * whole modal, so a missing value collapses to '-'.
 */
export const paymentMethodLabel = (method: string | null | undefined): string =>
  method ? method.charAt(0).toUpperCase() + method.slice(1) : '-';

/**
 * Verbose payment-method labels. Clearer than {@link paymentMethodLabel} but
 * NOT the order-detail default — swapping the merchant tile over would change
 * merchant-visible copy. Kept for surfaces that already use the long form
 * (customer order filters, driver payment callout) and for any future decision
 * to adopt it everywhere at once.
 */
export const PAYMENT_METHOD_LABELS: Record<PaymentMethodKey, string> = {
  cash: 'Cash on delivery',
  card: 'Credit / debit card',
  online: 'Online wallet',
  other: 'Other',
  wallet: 'Wallet',
};
