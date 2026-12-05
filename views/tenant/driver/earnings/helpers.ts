import type { Payout } from '../../../../services/driverApp';
import { formatInMerchantTz } from '../../../../utils/date';

export const centsToMajor = (cents: number) => (Number.isFinite(cents) ? cents / 100 : 0);

export const parseDate = (iso: string | null | undefined): Date | null => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const formatDate = (iso: string | null | undefined) => {
  const d = parseDate(iso);
  return d ? formatInMerchantTz(d, { month: 'short', day: 'numeric', year: 'numeric' }) : '-';
};

export const formatShortDate = (iso: string | null | undefined) => {
  const d = parseDate(iso);
  return d ? formatInMerchantTz(d, { month: 'short', day: 'numeric' }) : '-';
};

export const formatPeriod = (start: string, end: string) => {
  const s = parseDate(start);
  const e = parseDate(end);
  if (!s || !e) return '-';
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  return `${formatInMerchantTz(s, opts)} - ${formatInMerchantTz(e, opts)}`;
};

export const formatSource = (source: Payout['source']) =>
  source === 'auto_weekly' ? 'Auto weekly' : 'Manual request';

/** Human label for a payout-request method. Covers every DriverPayoutMethod
 *  value so PayPal / card / other aren't all collapsed to "Wallet". Shared by
 *  the Requests table column and the CSV export so they always agree. */
export const payoutMethodLabel = (method: string | null | undefined): string => {
  switch (method) {
    case 'bank': return 'Bank transfer';
    case 'paypal': return 'PayPal';
    case 'card': return 'Card';
    case 'digital_wallet':
    case 'wallet': return 'Wallet';
    default: return 'Other';
  }
};

export const maskBankAccount = (last4: string) => `••••${last4}`;
