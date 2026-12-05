import { useMemo } from 'react';
import type { DummyOrder, FilterState } from '../types';
import { isStorePickupOrder } from '../fulfillment';

/** The status the LIST displays for an order — store-pickup pending rows are
 *  badged "Preparing", so the filter + counts must speak the same vocabulary
 *  or those rows get silently counted (and filtered) as Pending. */
const displayStatusOf = (o: DummyOrder): string =>
  o.status === 'pending' && isStorePickupOrder(o) ? 'preparing' : o.status;

/**
 * Pure derived-data hook for the Orders list. Takes the raw order set
 * plus the merchant's filter state / card search string and returns
 * every memoized slice the main view renders against.
 */
export function useFilteredOrders(
  allOrders: DummyOrder[],
  filters: FilterState,
  cardSearch: string,
) {
  const filteredOrders = useMemo(() => {
    // The backend now scopes the list by `?trash=` so the loaded set is
    // already correct for the current view — no client-side trash flag
    // filtering needed here.
    let data = allOrders;
    if (filters.status.length > 0) data = data.filter(o => filters.status.includes(displayStatusOf(o)));
    if (filters.dateFrom) { const from = new Date(filters.dateFrom + 'T00:00:00'); data = data.filter(o => o.createdAt >= from); }
    if (filters.dateTo) { const to = new Date(filters.dateTo + 'T23:59:59'); data = data.filter(o => o.createdAt <= to); }
    if (filters.deliveryType.length > 0) data = data.filter(o => filters.deliveryType.includes(o.deliveryType));
    if (filters.paymentMethod.length > 0) data = data.filter(o => filters.paymentMethod.includes(o.paymentMethod));
    if (filters.priority.length > 0) data = data.filter(o => filters.priority.includes(o.priority));
    // Matched on driver id. This used to be a case-insensitive SUBSTRING match
    // on the driver's NAME, which conflated every driver sharing a name (and
    // would also have matched "Leo" against "Leonard").
    if (filters.driver.length > 0) data = data.filter(o => (o.driver ? filters.driver.includes(o.driver.id) : false));
    if (filters.source.length > 0) data = data.filter(o => filters.source.includes(o.source));
    if (filters.tag.length > 0) data = data.filter(o => o.tags.some(t => filters.tag.includes(t)));
    if (filters.sla.length > 0) {
      data = data.filter(o => {
        if (filters.sla.includes('on_track') && !o.slaBreached && ['pending', 'assigned', 'in_transit'].includes(o.status)) return true;
        if (filters.sla.includes('breached') && o.slaBreached) return true;
        return false;
      });
    }
    return data;
  }, [allOrders, filters]);

  const activeFilterCount = useMemo(() => (
    [
      filters.status.length > 0,
      filters.deliveryType.length > 0,
      filters.paymentMethod.length > 0,
      filters.priority.length > 0,
      filters.driver.length > 0,
      filters.source.length > 0,
      filters.tag.length > 0,
      filters.sla.length > 0,
      Boolean(filters.dateFrom),
      Boolean(filters.dateTo),
    ].filter(Boolean).length
  ), [filters]);

  const cardFilteredOrders = useMemo(() => {
    const query = cardSearch.trim().toLowerCase();
    if (!query) return filteredOrders;

    return filteredOrders.filter((order) => (
      order.orderNumber.toLowerCase().includes(query)
      || order.customer.name.toLowerCase().includes(query)
      || order.customer.email.toLowerCase().includes(query)
      || order.customer.phone.toLowerCase().includes(query)
      || order.customer.address.toLowerCase().includes(query)
      || order.status.toLowerCase().includes(query)
      || order.deliveryType.toLowerCase().includes(query)
      || order.paymentMethod.toLowerCase().includes(query)
      || order.priority.toLowerCase().includes(query)
      || (order.driver?.name.toLowerCase().includes(query) ?? false)
      || order.items.some((item) => item.name.toLowerCase().includes(query))
      || order.tags.some((tag) => tag.toLowerCase().includes(query))
    ));
  }, [filteredOrders, cardSearch]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allOrders.length };
    for (const o of allOrders) {
      const s = displayStatusOf(o);
      counts[s] = (counts[s] || 0) + 1;
    }
    return counts;
  }, [allOrders]);

  // Per-facet counts for the other filter dropdowns — same "count over the
  // whole loaded set" convention the Status dropdown already uses, so every
  // facet chip can show how many orders it would match.
  const facetCounts = useMemo(() => {
    const tally = (pick: (o: DummyOrder) => string | null | undefined) => {
      const counts: Record<string, number> = {};
      for (const o of allOrders) {
        const key = pick(o);
        if (!key) continue;
        counts[key] = (counts[key] || 0) + 1;
      }
      return counts;
    };
    const tags: Record<string, number> = {};
    for (const o of allOrders) for (const t of o.tags) tags[t] = (tags[t] || 0) + 1;
    return {
      deliveryType: tally(o => o.deliveryType),
      paymentMethod: tally(o => o.paymentMethod),
      priority: tally(o => o.priority),
      source: tally(o => o.source),
      // Tallied by id so two drivers with the same name get their own counts
      // instead of both reporting the sum.
      driver: tally(o => o.driver?.id),
      tag: tags,
      sla: {
        on_track: allOrders.filter(o => !o.slaBreached && ['pending', 'assigned', 'in_transit'].includes(o.status)).length,
        breached: allOrders.filter(o => o.slaBreached).length,
      } as Record<string, number>,
    };
  }, [allOrders]);

  const driverOrderCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    allOrders.forEach(o => { if (o.driver?.id && ['assigned', 'picked_up', 'in_transit'].includes(o.status)) counts[o.driver.id] = (counts[o.driver.id] || 0) + 1; });
    return counts;
  }, [allOrders]);

  return { filteredOrders, activeFilterCount, cardFilteredOrders, statusCounts, facetCounts, driverOrderCounts };
}
