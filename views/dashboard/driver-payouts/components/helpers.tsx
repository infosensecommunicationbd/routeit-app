import type { MerchantPayoutRequest, MerchantPayoutStatus } from '../../../../services/driverPayouts';
import { formatCentsAsCurrency } from '../../../../utils/money';
import { formatMerchantDate, formatMerchantTime, parseServerDate } from '../../../../utils/date';

/* ----------------------------------------------------------------- */
/*  Shared formatting + status helpers                                */
/*  Single source for the view, columns, filters and bulk bar.        */
/* ----------------------------------------------------------------- */

export type { MerchantPayoutStatus };

export const money = (cents: number, currency = 'USD') =>
  formatCentsAsCurrency(cents, currency);

export const dateLabel = (iso?: string | null) => {
  return formatMerchantDate(parseServerDate(iso)) || '-';
};

export const timeLabel = (iso?: string | null) => formatMerchantTime(parseServerDate(iso));

export const destinationLabel = (req: MerchantPayoutRequest): string => {
  const d = req.destination;
  if (!d) return req.method ? req.method.charAt(0).toUpperCase() + req.method.slice(1) : '-';
  const typeLabel = d.type === 'bank' ? 'Bank' : d.type === 'paypal' ? 'PayPal' : d.type === 'wallet' ? 'Wallet' : 'Other';
  const parts = [d.label || typeLabel];
  if (d.masked) parts.push(d.masked);
  return parts.join(' · ');
};

export { PAYOUT_STATUS_STYLES as STATUS_STYLES, PayoutStatusBadge as StatusBadge } from '../../../../components/common/PayoutStatusBadge';

/** A payout is "settled" once it has reached a terminal state — these are the
 *  only rows that may be archived into trash. Pending/Processing must stay
 *  visible because they are still in-flight. */
export const SETTLED_STATUSES: MerchantPayoutStatus[] = ['Paid', 'Rejected', 'Cancelled'];

export const isSettled = (req: MerchantPayoutRequest): boolean =>
  SETTLED_STATUSES.includes(req.status);
