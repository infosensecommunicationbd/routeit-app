import { getAuthSession } from '../../../../services/auth';

/**
 * Dismissed "Recent" destinations for the customer create-order wizard.
 *
 * The Recent chips are DERIVED from the addresses on the customer's past
 * orders (see `useOrderFilters`), so there is no server-side list to delete
 * from — hiding a chip must never touch order history. Instead we persist the
 * set of addresses the customer chose to hide and filter the derived list
 * against it.
 *
 * Scoped per user (same convention as the customer dark-mode preference) so a
 * shared browser doesn't leak one customer's hidden addresses to another.
 * Storage failures (private mode, quota) degrade to "nothing dismissed" rather
 * than breaking the wizard.
 */

const storageKey = (): string => {
  const userId = getAuthSession()?.user?.id ?? 'anon';
  return `routeit.customer.dismissedDestinations.${userId}`;
};

export const readDismissedDestinations = (): string[] => {
  try {
    const raw = localStorage.getItem(storageKey());
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
};

export const writeDismissedDestinations = (list: string[]): void => {
  try {
    localStorage.setItem(storageKey(), JSON.stringify([...new Set(list)]));
  } catch {
    /* storage unavailable — the in-memory state still hides them this session */
  }
};
