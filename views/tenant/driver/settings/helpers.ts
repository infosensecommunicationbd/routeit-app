import type { SessionInfo } from '../../../../services/auth';
import { formatMerchantDate } from '../../../../utils/date';

/** Split a "first last" name into its parts; falls back gracefully when
 *  only one token is present. */
export const splitName = (full: string | undefined | null): { firstName: string; lastName: string } => {
  const parts = (full || '').trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
};

/** "iPhone 14 · Driver app · Mar 14 2:31pm" - formats the token's name +
 *  last activity into a single line for the row subtitle. */
export const formatSessionWhen = (s: SessionInfo): string => {
  if (!s.last_used_at) return 'Never used';
  const d = new Date(s.last_used_at);
  const diff = Date.now() - d.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Active just now';
  if (minutes < 60) return `Active ${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Active ${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `Active ${days}d ago`;
  return `Last active ${formatMerchantDate(d)}`;
};
