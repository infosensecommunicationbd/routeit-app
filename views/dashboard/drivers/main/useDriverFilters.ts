import { useEffect } from 'react';
import { type Driver } from '../../../../data/mockDashboardData';
import { DRIVER_FILTERS_STORAGE_KEY, type DriverFiltersSnapshot, type DriverInactivityValue, type DriverTicketValue } from './helpers';

interface UseDriverFiltersPersistenceArgs {
  selectedStatus: Driver['status'][];
  ratingFilter: ('4.5+' | '4+' | 'below4')[];
  activeOrdersFilter: ('has_orders' | 'no_orders')[];
  ticketFilter: DriverTicketValue[];
  inactiveFilter: DriverInactivityValue[];
  dateFrom: string;
  dateTo: string;
}

/**
 * Persist filter selection across navigation. Debounced ~500ms so rapid
 * toggling (e.g. flipping between status pills) doesn't thrash
 * localStorage. Wrapped in try/catch - Safari Private mode + a few
 * enterprise browser lockdowns throw on setItem.
 */
export function useDriverFiltersPersistence(args: UseDriverFiltersPersistenceArgs) {
  const { selectedStatus, ratingFilter, activeOrdersFilter, ticketFilter, inactiveFilter, dateFrom, dateTo } = args;
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const snapshot: DriverFiltersSnapshot = {
      selectedStatus, ratingFilter, activeOrdersFilter, ticketFilter, inactiveFilter, dateFrom, dateTo,
    };
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(DRIVER_FILTERS_STORAGE_KEY, JSON.stringify(snapshot));
      } catch { /* ignore quota / private-mode errors */ }
    }, 500);
    return () => window.clearTimeout(id);
  }, [selectedStatus, ratingFilter, activeOrdersFilter, ticketFilter, inactiveFilter, dateFrom, dateTo]);
}
