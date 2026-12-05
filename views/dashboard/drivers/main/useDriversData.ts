import React, { useCallback, useEffect, useRef, useState } from 'react';
import { type Driver } from '../../../../data/mockDashboardData';
import {
  fetchDrivers,
  fetchDriverStats,
  type ApiDriverStats,
} from '../../../../services/drivers';
import { apiToLocal } from './helpers';

interface UseDriversDataOptions {
  apiSortBy: string;
  sortDir: 'asc' | 'desc';
  selectedStatus: Driver['status'][];
  effectiveSearch: string;
  viewMode: 'table' | 'cards';
  trashView: 'active' | 'only';
  listRefreshKey: number;
  /** Active branch - filters the list to that branch's drivers (null = all). */
  locationId?: number | null;
}

interface UseDriversDataResult {
  drivers: Driver[];
  setDrivers: React.Dispatch<React.SetStateAction<Driver[]>>;
  stats: ApiDriverStats | null;
  trashTotal: number;
  isLoading: boolean;
  /** Set when the roster fetch itself failed, so the page can show a distinct
   *  "couldn't load" state with a retry instead of a misleading empty roster. */
  loadError: string | null;
  loadStats: () => void;
}

/**
 * Loads drivers, global stats, and trash total. The drivers list is exposed
 * via its setter so other handlers (block/unblock, status change) can patch
 * rows optimistically. Blocked state is real server state (`is_suspended`),
 * so there's no client-side sticky bookkeeping to maintain here.
 */
export function useDriversData(options: UseDriversDataOptions): UseDriversDataResult {
  // viewMode is accepted on the options (callers pass it) but intentionally
  // not read here — it must not drive the list fetch (see effect deps below).
  const { apiSortBy, sortDir, selectedStatus, effectiveSearch, trashView, listRefreshKey, locationId } = options;

  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [stats, setStats] = useState<ApiDriverStats | null>(null);
  const [trashTotal, setTrashTotal] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);
    fetchDrivers({
      per_page: 100,
      sort_by: apiSortBy,
      sort_dir: sortDir,
      search: effectiveSearch || undefined,
      status: selectedStatus.length === 0 ? undefined : selectedStatus.join(','),
      trash: trashView,
      location_id: locationId,
    })
      .then(({ drivers: apiDrivers }) => {
        if (cancelled) return;
        setDrivers(apiDrivers.map(apiToLocal));
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Failed to load drivers', err);
        // A fetch failure and an empty roster are NOT the same thing — record
        // the error so the page can show a distinct retryable state instead of
        // "no drivers found".
        setDrivers([]);
        setLoadError(err instanceof Error ? err.message : 'Failed to load drivers');
      })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
    // NB: viewMode is intentionally NOT a dependency — toggling table/cards
    // must not refetch the list. The card/table search difference is already
    // folded into `effectiveSearch` upstream, which IS a dependency.
  }, [apiSortBy, sortDir, selectedStatus, effectiveSearch, trashView, listRefreshKey, locationId]);

  /* ---------- stats (branch-aware, independent of pagination/filters) ----------
   * Scoped to the active branch so the stat cards + status-filter counts match
   * the branch-filtered roster. Refetches on branch switch via the locationId
   * dependency below. */
  const loadStats = useCallback(() => {
    fetchDriverStats({ location_id: locationId })
      .then(({ stats }) => setStats(stats))
      .catch((err) => console.error('Failed to load driver stats', err));
  }, [locationId]);

  useEffect(() => { loadStats(); }, [loadStats]);

  /* ---------- live presence poll ----------
   * The backend now flips driver status automatically — busy on assignment,
   * available on completion, idle after 15m free, offline after 10m with no
   * heartbeat. Silently re-poll the roster + stats so those transitions surface
   * without a manual reload. "Silent" = never toggles the loading spinner and
   * never clears the roster on a transient error (keeps the last good data).
   * Skipped while the tab is hidden. Reads the latest query params via a ref so
   * the interval isn't torn down on every filter change. */
  const queryRef = useRef({ apiSortBy, sortDir, selectedStatus, effectiveSearch, trashView, locationId });
  useEffect(() => {
    queryRef.current = { apiSortBy, sortDir, selectedStatus, effectiveSearch, trashView, locationId };
  }, [apiSortBy, sortDir, selectedStatus, effectiveSearch, trashView, locationId]);

  useEffect(() => {
    const POLL_MS = 25000;
    let inFlight = false;
    const tick = async () => {
      if (inFlight || (typeof document !== 'undefined' && document.hidden)) return;
      inFlight = true;
      const q = queryRef.current;
      try {
        const [{ drivers: apiDrivers }, { stats: freshStats }] = await Promise.all([
          fetchDrivers({
            per_page: 100,
            sort_by: q.apiSortBy,
            sort_dir: q.sortDir,
            search: q.effectiveSearch || undefined,
            status: q.selectedStatus.length === 0 ? undefined : q.selectedStatus.join(','),
            trash: q.trashView,
            location_id: q.locationId,
          }),
          fetchDriverStats({ location_id: q.locationId }),
        ]);
        setDrivers(apiDrivers.map(apiToLocal));
        setStats(freshStats);
      } catch {
        // Transient poll failure — keep the last good roster/stats on screen.
      } finally {
        inFlight = false;
      }
    };
    const id = window.setInterval(tick, POLL_MS);
    return () => window.clearInterval(id);
  }, []);

  /* ---------- trash total (for kebab badge) ---------- */
  useEffect(() => {
    let cancelled = false;
    fetchDrivers({ per_page: 1, trash: 'only', location_id: locationId })
      .then(({ pagination }) => { if (!cancelled) setTrashTotal(pagination.total); })
      .catch(() => { if (!cancelled) setTrashTotal(0); });
    return () => { cancelled = true; };
  }, [listRefreshKey, locationId]);

  return {
    drivers,
    setDrivers,
    stats,
    trashTotal,
    isLoading,
    loadError,
    loadStats,
  };
}
