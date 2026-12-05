import type { CustomerDeliveryType, CustomerOrder } from '../orderData';
import type { CustomerRefundReason } from '../../../../services/orders';
import { ORDER_STATUS_LABELS, ORDER_STATUS_BADGE, type OrderStatus } from '../../../../services/orderStatus';
import type { QuickFilterKey } from './types';

/** Seven-day tip window in ms — matches the backend validator. */
export const TIP_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * What a delivery draft saved without an address carries in place of one. The
 * create payload has to name a drop off, so "none entered" travels as this
 * literal — wherever an address is read back it means there is none, and it
 * must never be shown, suggested or delivered to.
 */
export const PENDING_ADDRESS = 'Pending address';

/** True for the {@link PENDING_ADDRESS} placeholder (any casing / padding). */
export const isPendingAddress = (address: string | null | undefined): boolean =>
  (address ?? '').trim().toLowerCase() === PENDING_ADDRESS.toLowerCase();

export const REFUND_REASON_LABELS: Record<CustomerRefundReason, string> = {
  wrong_item: 'Wrong item',
  damaged: 'Damaged on arrival',
  missing_item: 'Missing item',
  late_delivery: 'Late delivery',
  quality_issue: 'Quality issue',
  other: 'Other',
};

export const REFUND_REASON_OPTIONS: Array<{ value: CustomerRefundReason; label: string }> =
  (Object.keys(REFUND_REASON_LABELS) as CustomerRefundReason[]).map((value) => ({
    value,
    label: REFUND_REASON_LABELS[value],
  }));

export const TIP_PRESETS = [1, 2, 5, 10] as const;
export const TIP_MAX = 500;

export const DELIVERY_TYPE_LABELS: Record<CustomerDeliveryType, string> = {
  standard: 'Standard',
  express: 'Express',
  scheduled: 'Scheduled',
  same_day: 'Same day',
};

// Built from the shared vocabulary so the customer list reads the same word +
// hue for a status as every other surface — the full 5-step lifecycle
// (Pending → Driver assigned → Picked up → On the way → Delivered).
export const STATUS_CONFIG = Object.fromEntries(
  (Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((s) => [
    s,
    { label: ORDER_STATUS_LABELS[s], text: ORDER_STATUS_BADGE[s].text, dot: ORDER_STATUS_BADGE[s].dot, bg: ORDER_STATUS_BADGE[s].bg },
  ]),
) as Record<OrderStatus, { label: string; text: string; dot: string; bg: string }>;

export const QUICK_FILTERS: Array<{ key: QuickFilterKey; label: string; dot: string }> = [
  { key: 'all', label: 'All', dot: '' },
  { key: 'active', label: 'Active', dot: 'bg-blue-500' },
  { key: 'delivered', label: 'Delivered', dot: 'bg-emerald-500' },
  { key: 'failed', label: 'Failed', dot: 'bg-red-500' },
  // Unplaced drafts the customer saved from the wizard — kept out of the other
  // tabs (they aren't real orders yet) and surfaced only under their own tab.
  { key: 'drafts', label: 'Drafts', dot: 'bg-slate-400' },
];

export const PAYMENT_METHOD_LABELS: Record<CustomerOrder['paymentMethod'], string> = {
  cash: 'Cash on delivery',
  card: 'Credit / debit card',
  online: 'Online wallet',
  other: 'Other',
  wallet: 'Wallet',
};

export const PRIORITY_LABELS: Record<CustomerOrder['priority'], string> = {
  normal: 'Normal',
  high: 'High',
  urgent: 'Urgent',
};
