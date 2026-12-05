import { useMemo } from 'react';
import type { Delivery } from '../../../../../data/mockDashboardData';

interface UseFilteredDeliveriesParams {
  deliveries: Delivery[];
  selectedStatus: Delivery['status'] | 'all';
  dateStart: string;
  dateEnd: string;
  cardStatusFilter: Delivery['status'][];
  distanceRange: [number, number];
  searchQuery: string;
  /** Real customer name keyed by projected delivery id (`api-<id>`), so name
   *  search matches live API orders (the shared Delivery type has no name). */
  customerNamesById: Record<string, string>;
}

interface UseFilteredDeliveriesResult {
  statusCounts: {
    all: number; active: number; delivered: number; failed: number; cancelled: number;
    pending: number; assigned: number; picked_up: number; in_transit: number;
  };
  headerStats: { totalToday: number; inTransit: number; completed: number; failed: number };
  filteredDeliveries: Delivery[];
  cardDeliveries: Delivery[];
  isDistanceFiltered: boolean;
  activeFilterCount: number;
}

export const useFilteredDeliveries = ({
  deliveries,
  selectedStatus,
  dateStart,
  dateEnd,
  cardStatusFilter,
  distanceRange,
  searchQuery,
  customerNamesById,
}: UseFilteredDeliveriesParams): UseFilteredDeliveriesResult => {
  // Status counts for chips
  const statusCounts = useMemo(() => {
    const countOf = (status: string) => deliveries.filter(d => d.status === status).length;
    const all = deliveries.length;
    // The board loads the driver's full set, so "active" is a real subset of
    // it; the per-status buckets below mirror the merchant board's chips.
    const active = deliveries.filter(d => ['pending', 'assigned', 'picked_up', 'in_transit'].includes(d.status)).length;
    return {
      all,
      active,
      delivered: countOf('delivered'),
      failed: countOf('failed'),
      // Counted separately from `failed` — a cancelled run is not a failed one.
      cancelled: countOf('cancelled'),
      pending: countOf('pending'),
      assigned: countOf('assigned'),
      picked_up: countOf('picked_up'),
      in_transit: countOf('in_transit'),
    };
  }, [deliveries]);

  // Header stats - scoped to "today" so the row reflects the
  // driver's current shift, not lifetime totals. Computed off the
  // same `deliveries` state with the same useMemo style as
  // `statusCounts` above. "Today" uses the pickup time as the
  // anchor (same field the date filter uses), falling back to
  // include the row when no pickup time is present.
  const headerStats = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const todays = deliveries.filter(d => {
      const when = d.pickup?.time ? new Date(d.pickup.time) : null;
      if (!when) return true;
      return when >= start && when <= end;
    });
    const totalToday = todays.length;
    const inTransit = todays.filter(d => d.status === 'in_transit' || d.status === 'picked_up').length;
    const completed = todays.filter(d => d.status === 'delivered').length;
    const failed = todays.filter(d => d.status === 'failed').length;
    return { totalToday, inTransit, completed, failed };
  }, [deliveries]);

  // Apply top-level filters (date + status chip)
  const filteredDeliveries = useMemo(() => {
    let result = deliveries;
    if (dateStart || dateEnd) {
      const startDate = dateStart ? new Date(dateStart + 'T00:00:00') : null;
      const endDate = dateEnd ? new Date(dateEnd + 'T23:59:59') : null;
      result = result.filter(d => {
        const when = d.pickup?.time ? new Date(d.pickup.time) : null;
        if (!when) return true;
        if (startDate && when < startDate) return false;
        if (endDate && when > endDate) return false;
        return true;
      });
    }
    // 'all' already means "every live run" — the pane only ever loads active
    // work — so there is nothing to narrow.
    if (selectedStatus !== 'all') {
      result = result.filter(d => d.status === selectedStatus);
    }
    return result.slice().sort((a, b) => {
      const numA = parseInt(a.orderId.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.orderId.replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    });
  }, [deliveries, selectedStatus, dateStart, dateEnd]);

  const isDistanceFiltered = distanceRange[0] > 0 || distanceRange[1] < 15;
  const activeFilterCount = [isDistanceFiltered, cardStatusFilter.length > 0].filter(Boolean).length;

  // Secondary filters applied to card list
  const cardDeliveries = useMemo(() => {
    let result = filteredDeliveries;
    if (cardStatusFilter.length > 0) {
      const allowed = new Set(cardStatusFilter);
      result = result.filter(d => allowed.has(d.status));
    }
    if (isDistanceFiltered) {
      // Distance can be unknown (<= 0) while the shared route hook is still
      // resolving. Don't drop those rows the moment the min thumb leaves 0 —
      // only filter rows that carry a real distance (matches the merchant
      // board's guard).
      result = result.filter(d => d.distance <= 0 || (d.distance >= distanceRange[0] && d.distance <= distanceRange[1]));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(d => {
        const customerName = (customerNamesById[d.id] ?? '').toLowerCase();
        return (
          d.orderId.toLowerCase().includes(q) ||
          customerName.includes(q) ||
          d.pickup.address.toLowerCase().includes(q) ||
          d.dropoff.address.toLowerCase().includes(q)
        );
      });
    }
    return result;
  }, [filteredDeliveries, searchQuery, distanceRange, isDistanceFiltered, cardStatusFilter, customerNamesById]);

  return {
    statusCounts,
    headerStats,
    filteredDeliveries,
    cardDeliveries,
    isDistanceFiltered,
    activeFilterCount,
  };
};
