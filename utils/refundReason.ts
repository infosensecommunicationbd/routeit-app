import type { CustomerRefundReason } from '../services/orders';

/** Refund reason → display label. Order mirrors the backend enum. */
export const REFUND_REASON_LABELS: Record<CustomerRefundReason, string> = {
  wrong_item: 'Wrong item',
  damaged: 'Damaged on arrival',
  missing_item: 'Missing item',
  late_delivery: 'Late delivery',
  quality_issue: 'Quality issue',
  other: 'Other',
};

/**
 * Human label for a stored refund reason. Known enum values use the label map;
 * a raw enum-looking value ("Wrong_item", "late-delivery") is humanised to
 * sentence case; free text a person typed is shown untouched.
 *
 * Shared by the customer order page, the public tracking page and the merchant
 * refund panel so one reason reads the same everywhere.
 */
export const refundReasonLabel = (raw: string | null | undefined): string => {
  const value = (raw ?? '').trim();
  if (!value) return '';
  const key = value.toLowerCase().replace(/[\s-]+/g, '_');
  const known = (REFUND_REASON_LABELS as Record<string, string>)[key];
  if (known) return known;
  if (/^[A-Za-z]+([_-][A-Za-z]+)+$/.test(value)) {
    const words = value.toLowerCase().replace(/[_-]+/g, ' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
  }
  return value;
};
