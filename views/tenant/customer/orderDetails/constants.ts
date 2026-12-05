import type { CustomerOrder } from '../orderData';
import type { CustomerRefundReason } from '../../../../services/orders';
import { ORDER_STATUS_LABELS, ORDER_STATUS_BADGE, type OrderStatus } from '../../../../services/orderStatus';

/** Seven-day tip window in ms — matches the backend validator. */
export const TIP_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

// The reason → label map and `refundReasonLabel` live in utils/refundReason.ts
// (shared with the merchant refund panel); re-exported so existing imports hold.
export { REFUND_REASON_LABELS, refundReasonLabel } from '../../../../utils/refundReason';
import { REFUND_REASON_LABELS } from '../../../../utils/refundReason';

/** Fulfillment mode → what the customer reads. The stored value `takeaway` is
 *  an internal word for home delivery; customers see "Delivery". */
export const FULFILLMENT_LABELS = {
  takeaway: 'Delivery',
  store_pickup: 'Store pickup',
} as const;

export const REFUND_REASON_OPTIONS: Array<{ value: CustomerRefundReason; label: string }> =
  (Object.keys(REFUND_REASON_LABELS) as CustomerRefundReason[]).map((value) => ({
    value,
    label: REFUND_REASON_LABELS[value],
  }));

// Delivery-type and payment-method wording now come from the shared
// `services/orderVocabulary` module, so this page reads the same word for an
// order as the merchant order detail does. Two deliberate consequences of
// converging on the merchant map: `standard` now reads "Dispatch now" (was
// "Standard"), and `same_day` is humanized to "Same day" by `deliveryTypeLabel`
// instead of coming from an explicit entry — same output either way.
//
// `paymentMethodLabel` is the order-detail default ("Cash", "Card"); the
// verbose PAYMENT_METHOD_LABELS map is re-exported for the surfaces that
// already show the long form.
export {
  DELIVERY_TYPE_LABELS,
  deliveryTypeLabel,
  PAYMENT_METHOD_LABELS,
  paymentMethodLabel,
} from '../../../../services/orderVocabulary';

export const PRIORITY_LABELS: Record<CustomerOrder['priority'], { label: string; text: string; bg: string }> = {
  normal: { label: 'Normal', text: 'text-gray-600', bg: 'bg-gray-50 border-gray-200' },
  high: { label: 'High', text: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
  urgent: { label: 'Urgent', text: 'text-red-700', bg: 'bg-red-50 border-red-200' },
};

// Built from the shared vocabulary so the detail badge reads the same word +
// hue for a status as every other surface (the full 5-step lifecycle). The
// header also renders the canonical per-status label directly via
// `orderStatusLabel(rawStatus)`; this map supplies the colour chrome.
export const STATUS_CONFIG = Object.fromEntries(
  (Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((s) => [
    s,
    { label: ORDER_STATUS_LABELS[s], text: ORDER_STATUS_BADGE[s].text, dot: ORDER_STATUS_BADGE[s].dot, bg: ORDER_STATUS_BADGE[s].bg },
  ]),
) as Record<OrderStatus, { label: string; text: string; dot: string; bg: string }>;

export const TIP_PRESETS = [1, 2, 5, 10] as const;
export const TIP_MAX = 500;
