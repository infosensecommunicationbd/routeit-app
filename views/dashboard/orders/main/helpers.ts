import { getAuthSession } from '../../../../services/auth';
import type { FilterState } from '../types';
import { EMPTY_FILTERS } from '../constants';

/**
 * Tenant order prefix used for client-side CSV-import draft order numbers.
 * Matches the backend's #PREFIX-NNNN convention so imported drafts visually
 * align with server-issued numbers; the real number is re-issued by the
 * backend when the merchant confirms the import.
 */
export const csvOrderPrefix = (): string => {
  const name = getAuthSession()?.tenant?.name ?? '';
  const letters = name.replace(/[^A-Za-z]/g, '');
  let prefix = letters.slice(0, 3).toLowerCase();
  while (prefix.length < 3) prefix += 'x';
  return prefix === 'xxx' ? 'ord' : prefix;
};

/**
 * localStorage key for persisting the merchant's Orders filter selection
 * across page navigation. Versioned suffix so we can break the schema without
 * poisoning saved state.
 *
 * Bumped to `_v2` when the driver facet moved from storing driver NAMES to
 * driver IDS. A `_v1` payload's driver entries are names, which now match no
 * driver at all — the merchant would have landed on Orders with an empty list
 * and a filter chip they never set this session. The bump discards those
 * silently instead.
 */
export const ORDERS_FILTERS_STORAGE_KEY = 'routeit_orders_filters_v2';

/**
 * Read the saved filters from localStorage, returning EMPTY_FILTERS when
 * the slot is empty / unparseable / from an old schema. Wrapped in a
 * try/catch because Safari Private mode (and a few enterprise browser
 * lockdowns) throw on getItem.
 */
export const readSavedOrderFilters = (): FilterState => {
  if (typeof window === 'undefined') return EMPTY_FILTERS;
  try {
    const raw = window.localStorage.getItem(ORDERS_FILTERS_STORAGE_KEY);
    if (!raw) return EMPTY_FILTERS;
    const parsed = JSON.parse(raw) as Partial<FilterState> | null;
    if (!parsed || typeof parsed !== 'object') return EMPTY_FILTERS;
    // Merge over EMPTY_FILTERS so new fields added in future versions
    // pick up sensible defaults instead of going `undefined`.
    return {
      ...EMPTY_FILTERS,
      ...parsed,
      status: Array.isArray(parsed.status) ? parsed.status.filter((s): s is string => typeof s === 'string') : EMPTY_FILTERS.status,
      deliveryType: Array.isArray(parsed.deliveryType) ? parsed.deliveryType.filter((s): s is string => typeof s === 'string') : EMPTY_FILTERS.deliveryType,
      paymentMethod: Array.isArray(parsed.paymentMethod) ? parsed.paymentMethod.filter((s): s is string => typeof s === 'string') : EMPTY_FILTERS.paymentMethod,
      priority: Array.isArray(parsed.priority) ? parsed.priority.filter((s): s is string => typeof s === 'string') : EMPTY_FILTERS.priority,
      driver: Array.isArray(parsed.driver) ? parsed.driver.filter((s): s is string => typeof s === 'string') : EMPTY_FILTERS.driver,
      source: Array.isArray(parsed.source) ? parsed.source.filter((s): s is string => typeof s === 'string') : EMPTY_FILTERS.source,
      tag: Array.isArray(parsed.tag) ? parsed.tag.filter((s): s is string => typeof s === 'string') : EMPTY_FILTERS.tag,
      sla: Array.isArray(parsed.sla) ? parsed.sla.filter((s): s is string => typeof s === 'string') : EMPTY_FILTERS.sla,
      dateFrom: typeof parsed.dateFrom === 'string' ? parsed.dateFrom : '',
      dateTo: typeof parsed.dateTo === 'string' ? parsed.dateTo : '',
    };
  } catch {
    return EMPTY_FILTERS;
  }
};

export const batchStatusStyles: Record<string, { text: string; dot: string; label: string }> = {
  completed: { text: 'text-emerald-700 bg-emerald-50 border-emerald-200', dot: 'bg-emerald-500', label: 'Completed' },
  processing: { text: 'text-amber-700 bg-amber-50 border-amber-200', dot: 'bg-amber-500', label: 'Processing' },
  in_review: { text: 'text-blue-700 bg-blue-50 border-blue-200', dot: 'bg-blue-500', label: 'In review' },
  failed: { text: 'text-red-700 bg-red-50 border-red-200', dot: 'bg-red-500', label: 'Failed' },
};
