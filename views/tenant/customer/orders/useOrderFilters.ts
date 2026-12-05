import { useCallback, useMemo, useState } from 'react';
import type { CustomerOrder } from '../orderData';
import type { QuickFilterKey } from './types';
import { isPendingAddress } from './constants';
import { readDismissedDestinations, writeDismissedDestinations } from './dismissedDestinations';
import { customerOrderTotal } from './orderTotal';

interface UseOrderFiltersArgs {
  orders: CustomerOrder[];
  quickFilter: QuickFilterKey;
  cardSearch: string;
}

export function useOrderFilters({ orders, quickFilter, cardSearch }: UseOrderFiltersArgs) {
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [driverFilter, setDriverFilter] = useState<string[]>([]);
  const [addressFilter, setAddressFilter] = useState<string[]>([]);
  const [deliveryTypeFilter, setDeliveryTypeFilter] = useState<string[]>([]);
  const [paymentFilter, setPaymentFilter] = useState<string[]>([]);
  const [priorityFilter, setPriorityFilter] = useState<string[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    orders.forEach((o) => { counts[o.status] = (counts[o.status] || 0) + 1; });
    return counts;
  }, [orders]);

  const driverOptions = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => { if (o.driver) set.add(o.driver); });
    return Array.from(set).map((d) => ({ value: d, label: d }));
  }, [orders]);

  // Per-facet counts for the filter dropdowns — same "count over the whole
  // loaded set" convention as statusCounts, so every facet shows how many
  // orders it would match (mirrors the merchant Orders filters).
  const facetCounts = useMemo(() => {
    const tally = (pick: (o: (typeof orders)[number]) => string | null | undefined) => {
      const counts: Record<string, number> = {};
      for (const o of orders) {
        const key = pick(o);
        if (!key) continue;
        counts[key] = (counts[key] || 0) + 1;
      }
      return counts;
    };
    return {
      deliveryType: tally((o) => o.deliveryType),
      paymentMethod: tally((o) => o.paymentMethod),
      priority: tally((o) => o.priority),
      driver: tally((o) => o.driver),
      address: tally((o) => o.address),
    };
  }, [orders]);

  const addressOptions = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => { set.add(o.address); });
    return Array.from(set).map((a) => ({ value: a, label: a }));
  }, [orders]);

  const quickFilterCounts = useMemo(() => {
    // Drafts are counted only under their own tab — they're unplaced orders, so
    // `all` and every status bucket exclude them (they'd otherwise inflate
    // "Active" and the "All" total with orders that were never placed).
    const counts = { all: 0, active: 0, delivered: 0, failed: 0, drafts: 0 };
    orders.forEach((o) => {
      if (o.status === 'draft') { counts.drafts += 1; return; }
      counts.all += 1;
      if (o.status === 'delivered') counts.delivered += 1;
      else if (o.status === 'cancelled' || o.status === 'failed') counts.failed += 1;
      else counts.active += 1; // pending / assigned / picked_up / in_transit
    });
    return counts;
  }, [orders]);

  // Header-row stats. Mirrors the merchant Drivers page's 6-card row
  // (white card, label, icon-tile, value). Customer-side surfaces fewer
  // figures because the data model is simpler: Total orders, Active,
  // Completed, Total spent (cancelled rows are excluded from spend so
  // the customer doesn't see refunded amounts counted twice).
  const headerStats = useMemo(() => {
    // Drafts are unplaced — exclude them from both the order count and spend so
    // the summary reflects real orders only. Each order counts for the amount
    // its own row shows (tip included), so the tile adds up to the list.
    const totalSpent = orders
      .filter((o) => o.status !== 'cancelled' && o.status !== 'failed' && o.status !== 'draft')
      .reduce((sum, o) => sum + customerOrderTotal(o), 0);
    return {
      total: quickFilterCounts.all,
      active: quickFilterCounts.active,
      completed: quickFilterCounts.delivered,
      spent: totalSpent,
    };
  }, [orders, quickFilterCounts.all, quickFilterCounts.active, quickFilterCounts.delivered]);

  // Addresses the customer chose to hide from the Recent chips. Persisted per
  // user; the chips are derived from order history, so hiding one must never
  // touch the underlying orders.
  const [dismissedDestinations, setDismissedDestinations] = useState<string[]>(
    () => readDismissedDestinations(),
  );

  // Every distinct past destination, newest first (pre-dismissal).
  const allRecentDestinations = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    [...orders]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .forEach((o) => {
        // "Pending address" is what a draft saved without one carries, not
        // somewhere to deliver to — never offer it as a destination.
        if (o.address && !isPendingAddress(o.address) && !seen.has(o.address)) {
          seen.add(o.address);
          out.push(o.address);
        }
      });
    return out;
  }, [orders]);

  // Slice AFTER filtering so hiding one chip promotes the next one in.
  const recentDestinations = useMemo(() => {
    const hidden = new Set(dismissedDestinations);
    return allRecentDestinations.filter((a) => !hidden.has(a)).slice(0, 5);
  }, [allRecentDestinations, dismissedDestinations]);

  const dismissRecentDestination = useCallback((address: string) => {
    setDismissedDestinations((prev) => {
      const next = [...new Set([...prev, address])];
      writeDismissedDestinations(next);
      return next;
    });
  }, []);

  // "Clear all" hides every destination currently derivable from history —
  // not just the five on screen — so none of them pop back in afterwards.
  const clearRecentDestinations = useCallback(() => {
    setDismissedDestinations((prev) => {
      const next = [...new Set([...prev, ...allRecentDestinations])];
      writeDismissedDestinations(next);
      return next;
    });
  }, [allRecentDestinations]);

  const visible = useMemo(() => {
    return orders.filter((o) => {
      // Drafts live under their own tab only — every other quick filter hides
      // them so unplaced drafts never mix into the real order history.
      if (quickFilter === 'drafts') {
        if (o.status !== 'draft') return false;
      } else if (o.status === 'draft') {
        return false;
      }

      // Quick filter
      if (quickFilter === 'active' && (o.status === 'delivered' || o.status === 'cancelled' || o.status === 'failed')) return false;
      if (quickFilter === 'delivered' && o.status !== 'delivered') return false;
      if (quickFilter === 'failed' && o.status !== 'cancelled' && o.status !== 'failed') return false;

      // Advanced filters
      if (statusFilter.length > 0 && !statusFilter.includes(o.status)) return false;
      if (driverFilter.length > 0 && (!o.driver || !driverFilter.includes(o.driver))) return false;
      if (addressFilter.length > 0 && !addressFilter.includes(o.address)) return false;
      if (deliveryTypeFilter.length > 0 && !deliveryTypeFilter.includes(o.deliveryType)) return false;
      if (paymentFilter.length > 0 && !paymentFilter.includes(o.paymentMethod)) return false;
      if (priorityFilter.length > 0 && !priorityFilter.includes(o.priority)) return false;

      // Date range
      if (dateFrom) {
        const orderDate = o.date.split(' ')[0];
        if (orderDate < dateFrom) return false;
      }
      if (dateTo) {
        const orderDate = o.date.split(' ')[0];
        if (orderDate > dateTo) return false;
      }

      return true;
    });
  }, [orders, quickFilter, statusFilter, driverFilter, addressFilter, deliveryTypeFilter, paymentFilter, priorityFilter, dateFrom, dateTo]);

  const cardFilteredOrders = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    if (!q) return visible;
    return visible.filter((o) =>
      o.orderNumber.toLowerCase().includes(q) ||
      o.address.toLowerCase().includes(q) ||
      (o.driver ? o.driver.toLowerCase().includes(q) : false),
    );
  }, [visible, cardSearch]);

  const activeFilterCount =
    (statusFilter.length > 0 ? 1 : 0) +
    (driverFilter.length > 0 ? 1 : 0) +
    (addressFilter.length > 0 ? 1 : 0) +
    (deliveryTypeFilter.length > 0 ? 1 : 0) +
    (paymentFilter.length > 0 ? 1 : 0) +
    (priorityFilter.length > 0 ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0);

  const clearAllFilters = () => {
    setStatusFilter([]);
    setDriverFilter([]);
    setAddressFilter([]);
    setDeliveryTypeFilter([]);
    setPaymentFilter([]);
    setPriorityFilter([]);
    setDateFrom('');
    setDateTo('');
  };

  return {
    statusFilter, setStatusFilter,
    driverFilter, setDriverFilter,
    addressFilter, setAddressFilter,
    deliveryTypeFilter, setDeliveryTypeFilter,
    paymentFilter, setPaymentFilter,
    priorityFilter, setPriorityFilter,
    dateFrom, setDateFrom,
    dateTo, setDateTo,
    statusCounts,
    facetCounts,
    driverOptions,
    addressOptions,
    quickFilterCounts,
    headerStats,
    recentDestinations,
    dismissRecentDestination,
    clearRecentDestinations,
    visible,
    cardFilteredOrders,
    activeFilterCount,
    clearAllFilters,
  };
}
