import { useEffect, useMemo, useState } from 'react';
import type { Delivery } from '../../../../data/mockDashboardData';
import type { SelectedStatus, SortBy } from './types';

/**
 * Distance filter ceiling (km). Sized well past the longest real combined
 * driver → pickup → customer route in the data (which runs to ~1900 km on the
 * far test orders), so the slider's upper thumb and the typable Max field can
 * actually reach any delivery — the old 15 km cap hid every long-haul row. A
 * range spanning the full [0, DISTANCE_FILTER_MAX] means "no distance filter",
 * so a default at this value is treated as unfiltered.
 */
export const DISTANCE_FILTER_MAX = 2000;

/**
 * Compare two numeric sort keys, always sinking unknown (non-finite) keys to
 * the END regardless of direction. Rows with no resolved route carry an
 * `Infinity` key so an unmeasured ETA/distance can never jump to the top of a
 * descending sort, and two unknowns compare as equal instead of producing a
 * `NaN` (Infinity - Infinity) that would leave the sort order undefined.
 */
const compareKnownFirst = (ka: number, kb: number, dir: 'asc' | 'desc'): number => {
  const aKnown = Number.isFinite(ka);
  const bKnown = Number.isFinite(kb);
  if (!aKnown && !bKnown) return 0;
  if (!aKnown) return 1; // a unknown → after b
  if (!bKnown) return -1; // b unknown → after a
  return dir === 'asc' ? ka - kb : kb - ka;
};

interface UseDeliveryFiltersArgs {
  enrichedDeliveries: Delivery[];
  initialFilter: SelectedStatus;
}

export function useDeliveryFilters({ enrichedDeliveries, initialFilter }: UseDeliveryFiltersArgs) {
  const [selectedStatus, setSelectedStatus] = useState<SelectedStatus>(initialFilter);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [distanceRange, setDistanceRange] = useState<[number, number]>([0, DISTANCE_FILTER_MAX]);
  const [driverFilter, setDriverFilter] = useState<string[]>([]);
  const [cardStatusFilter, setCardStatusFilter] = useState<Delivery['status'][]>([]);
  const [sortBy, setSortBy] = useState<SortBy>('none');

  // Date range filter — default UNFILTERED (same cure the driver pane applied).
  // The previous "last 30 days" default was computed with toISOString(), i.e.
  // the UTC day: past UTC midnight the end bound was *yesterday* in local
  // terms, so a just-created order silently vanished from the card list while
  // the count chips (fed the unfiltered array) still counted it — reading as a
  // status desync against the Orders page. The fetch already caps the board at
  // the newest 100 orders, so an open default stays manageable; dispatchers
  // can still pick a range deliberately.
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');

  const handleDateStartChange = (date: string) => {
    setDateStart(date);
    // If end is before new start, snap end to start
    if (date > dateEnd) setDateEnd(date);
  };

  const handleDateEndChange = (date: string) => {
    setDateEnd(date);
    // If start is after new end, snap start to end
    if (date < dateStart) setDateStart(date);
  };

  // Date-window-only view of the board. Feeds the status count chips so
  // "All / Active / …" always describe the set the card list can actually
  // show — counting the raw array let a picked range hide rows the chips
  // still counted.
  const dateFilteredDeliveries = useMemo(() => {
    if (!dateStart && !dateEnd) return enrichedDeliveries;
    const startDate = dateStart ? new Date(dateStart + 'T00:00:00') : null;
    const endDate = dateEnd ? new Date(dateEnd + 'T23:59:59') : null;
    return enrichedDeliveries.filter(d => {
      const deliveryDate = d.pickup?.time ? new Date(d.pickup.time) : null;
      if (!deliveryDate) return true;
      if (startDate && deliveryDate < startDate) return false;
      if (endDate && deliveryDate > endDate) return false;
      return true;
    });
  }, [enrichedDeliveries, dateStart, dateEnd]);

  const filteredDeliveries = useMemo(() => {
    let result = dateFilteredDeliveries;

    if (selectedStatus === 'all') { /* no filter */ }
    else if (selectedStatus === 'active') {
      // Pending counts as active too — the order exists, it just hasn't been
      // picked up by a driver yet. Hiding it here would orphan the dispatch
      // workflow.
      result = result.filter(d => ['pending', 'assigned', 'picked_up', 'in_transit'].includes(d.status));
    } else if (selectedStatus === 'delivered') {
      result = result.filter(d => d.status === 'delivered');
    } else if (selectedStatus === 'failed') {
      result = result.filter(d => d.status === 'failed');
    } else {
      result = result.filter(d => d.status === selectedStatus);
    }
    // Slice before sorting — when no status/date filter narrowed the set,
    // `result` is still the memoized `enrichedDeliveries` reference and an
    // in-place `.sort()` would mutate the source array (matching the
    // defensive `.slice()` the cardDeliveries sort path already does).
    result = result.slice().sort((a, b) => {
      const numA = parseInt(a.orderId.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.orderId.replace(/\D/g, ''), 10) || 0;
      return numB - numA;
    });
    return result;
  }, [dateFilteredDeliveries, selectedStatus]);

  // Unique drivers for the filter — skip unassigned deliveries.
  //
  // Keyed by driver id, not name: two drivers can share a name, and keying by
  // name collapsed them into one option that selected both at once (the same
  // defect the Orders driver facet had). A name shared by more than one driver
  // carries a distinguishing suffix so the merchant can tell them apart.
  const uniqueDrivers = useMemo(() => {
    const byId = new Map<string, { id: string; name: string; phone: string; vehicle: string }>();
    enrichedDeliveries.forEach(d => {
      if (d.driver?.id && !byId.has(d.driver.id)) {
        byId.set(d.driver.id, {
          id: d.driver.id,
          name: d.driver.name,
          phone: d.driver.phone,
          vehicle: d.driver.vehicle,
        });
      }
    });
    const nameOccurrences = new Map<string, number>();
    for (const d of byId.values()) {
      const key = d.name.trim().toLowerCase();
      nameOccurrences.set(key, (nameOccurrences.get(key) ?? 0) + 1);
    }
    return Array.from(byId.values())
      .map(d => {
        const isAmbiguous = (nameOccurrences.get(d.name.trim().toLowerCase()) ?? 0) > 1;
        const distinguisher = d.phone?.trim() || d.vehicle?.trim();
        return {
          value: d.id,
          label: isAmbiguous && distinguisher ? `${d.name} · ${distinguisher}` : d.name,
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [enrichedDeliveries]);

  const isDistanceFiltered = distanceRange[0] > 0 || distanceRange[1] < DISTANCE_FILTER_MAX;
  // The date range now lives inside the Filters panel too, so a picked range
  // counts toward the Filters badge / Clear-all like the other three.
  const isDateFiltered = Boolean(dateStart || dateEnd);
  const activeFilterCount = [isDistanceFiltered, isDateFiltered, driverFilter.length > 0, cardStatusFilter.length > 0].filter(Boolean).length;

  // Cards list — apply search + filters
  const cardDeliveries = useMemo(() => {
    let result = filteredDeliveries;
    if (cardStatusFilter.length > 0) {
      const allowed = new Set(cardStatusFilter);
      result = result.filter(d => allowed.has(d.status));
    }
    if (isDistanceFiltered) {
      // Distance can be unknown (<= 0) when the backend hasn't computed it yet.
      // Don't let an unknown distance silently drop every row the moment the
      // min thumb leaves 0 — only filter rows that have a real distance.
      result = result.filter(d => d.distance <= 0 || (d.distance >= distanceRange[0] && d.distance <= distanceRange[1]));
    }
    if (driverFilter.length > 0) {
      result = result.filter(d => d.driver?.id !== undefined && driverFilter.includes(d.driver.id));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(d =>
        d.orderId.toLowerCase().includes(q) ||
        (d.driver?.name.toLowerCase().includes(q) ?? false) ||
        d.pickup.address.toLowerCase().includes(q) ||
        d.dropoff.address.toLowerCase().includes(q)
      );
    }
    if (sortBy !== 'none') {
      // Slice to preserve the upstream `result` reference identity for
      // the !sort path, and to avoid mutating filteredDeliveries.
      result = result.slice().sort((a, b) => {
        switch (sortBy) {
          // ETA sort key: only an order with a resolved route (duration > 0)
          // has a real ETA — everything else (failed, or an active order whose
          // route hasn't been measured) has `estimatedTime` == creation time,
          // so treat it as unknown (Infinity) and sink it to the end in both
          // directions instead of sorting it by when it was created.
          case 'eta_asc':
          case 'eta_desc': {
            const ka = a.duration > 0 ? a.dropoff.estimatedTime.getTime() : Infinity;
            const kb = b.duration > 0 ? b.dropoff.estimatedTime.getTime() : Infinity;
            return compareKnownFirst(ka, kb, sortBy === 'eta_asc' ? 'asc' : 'desc');
          }
          // Distance sort key: an unresolved distance (<= 0) is unknown, so it
          // sinks to the end in both directions rather than reading as the
          // nearest (0 km) row.
          case 'distance_asc':
          case 'distance_desc': {
            const ka = a.distance > 0 ? a.distance : Infinity;
            const kb = b.distance > 0 ? b.distance : Infinity;
            return compareKnownFirst(ka, kb, sortBy === 'distance_asc' ? 'asc' : 'desc');
          }
          default:
            return 0;
        }
      });
    }
    return result;
  }, [filteredDeliveries, searchQuery, distanceRange, driverFilter, isDistanceFiltered, cardStatusFilter, sortBy]);

  // ── Card list paging ────────────────────────────────────────────────
  // The board fetches one page of the newest orders and keeps the whole set in
  // memory on purpose — the map, the status chips and every filter read from
  // it. What was heavy is MOUNTING all of them: 70+ expandable delivery cards
  // (each with avatars, route summary and quick actions) in one scroll pane.
  // So the list itself is paged client-side; nothing else about the board
  // changes.
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  // Any change to the filter/search/sort inputs reshapes the result set, so
  // send the operator back to the first page instead of stranding them on a
  // page that no longer exists.
  useEffect(() => {
    setPage(1);
  }, [selectedStatus, searchQuery, distanceRange, driverFilter, cardStatusFilter, sortBy, dateStart, dateEnd, perPage]);

  const totalPages = Math.max(1, Math.ceil(cardDeliveries.length / perPage));
  // Clamp rather than write state back — a poll that shrinks the set below the
  // current page must not trigger a render loop.
  const currentPage = Math.min(page, totalPages);
  const pagedDeliveries = useMemo(
    () => cardDeliveries.slice((currentPage - 1) * perPage, currentPage * perPage),
    [cardDeliveries, currentPage, perPage],
  );

  return {
    // state
    selectedStatus, setSelectedStatus,
    searchQuery, setSearchQuery,
    showFilters, setShowFilters,
    distanceRange, setDistanceRange,
    driverFilter, setDriverFilter,
    cardStatusFilter, setCardStatusFilter,
    sortBy, setSortBy,
    dateStart, dateEnd,
    handleDateStartChange, handleDateEndChange,
    // paging
    currentPage, setPage,
    perPage, setPerPage,
    totalPages,
    pagedDeliveries,
    // derived
    dateFilteredDeliveries,
    filteredDeliveries,
    cardDeliveries,
    uniqueDrivers,
    activeFilterCount,
  };
}
