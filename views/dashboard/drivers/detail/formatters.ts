import type { ApiDriver } from '../../../../services/drivers';
import { formatMerchantDate, formatMerchantDateTime } from '../../../../utils/date';

export const fullName = (d: ApiDriver): string => {
  const parts = [d.first_name, d.last_name].filter(Boolean) as string[];
  return parts.join(' ') || d.name || 'Driver';
};

/** "Dec 3, 2026" in the merchant timezone (never the browser's). */
export const formatDate = (d: Date) => formatMerchantDate(d);

/** "Dec 3, 2026, 2:06 pm" in the merchant timezone. */
export const formatDateTime = (d: Date) => formatMerchantDateTime(d);

export const formatRelative = (d: Date) => {
  const diff = Date.now() - d.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 30) return formatDate(d);
  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (minutes > 0) return `${minutes}m ago`;
  return 'just now';
};
