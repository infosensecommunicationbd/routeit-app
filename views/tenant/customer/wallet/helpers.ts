import { formatInMerchantTz } from '../../../../utils/date';
import { formatMoney } from '../../../../utils/money';

/**
 * @deprecated Prefer `formatMoney` (utils/money.ts) directly — the wallet
 * surfaces now do. Kept only as a thin delegate for the rewards views that
 * still import it; it defers to `formatMoney` so there's no duplicated,
 * en-US-pinned, non-ISO-crash-prone Intl call left in this module.
 */
export const formatCurrency = (n: number, currency: string = 'USD') => formatMoney(n, currency);

export const formatRelative = (iso: string | null | undefined): string => {
  if (!iso) return '-';
  const date = new Date(iso);
  const diff = Date.now() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days <= 0) {
    const hrs = Math.floor(diff / (1000 * 60 * 60));
    if (hrs <= 0) return 'Just now';
    return `${hrs}h ago`;
  }
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export const formatDate = (iso: string | null): string =>
  iso ? formatInMerchantTz(iso, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
