import { useCallback, useEffect, useMemo, useState } from 'react';
import { type Customer } from '../../../../data/mockDashboardData';
import {
  fetchCustomers,
  fetchCustomerStats,
  type ApiCustomerStats,
} from '../../../../services/customers';
import { apiToLocal } from './helpers';

interface UseCustomersDataParams {
  perPage: number;
  pageNumber: number;
  sortBy: 'name' | 'orders' | 'spent' | 'recent' | 'joined';
  sortDir: 'asc' | 'desc';
  effectiveSearch: string;
  viewMode: 'list' | 'card';
  selectedType: Customer['type'][];
  selectedStatus: Customer['status'][];
  /** Verification filter — server-side so it scopes across all pages. */
  verifiedFilter: 'all' | 'verified' | 'pending';
  trashView: 'active' | 'only';
  listRefreshKey: number;
}

export function useCustomersData(params: UseCustomersDataParams) {
  const {
    perPage,
    pageNumber,
    sortBy,
    sortDir,
    effectiveSearch,
    viewMode,
    selectedType,
    selectedStatus,
    verifiedFilter,
    trashView,
    listRefreshKey,
  } = params;

  const [allCustomers, setAllCustomers] = useState<Customer[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [paginationMeta, setPaginationMeta] = useState<{ current_page: number; last_page: number; per_page: number; total: number } | null>(null);
  const [stats, setStats] = useState<ApiCustomerStats | null>(null);
  // Last list-fetch error. Previously the .catch only cleared the rows, so a
  // failed request was indistinguishable from an empty result ("No customers
  // found"). CustomersView reads this to show a distinct error banner + Retry.
  const [listError, setListError] = useState<string | null>(null);

  /* ---------- map UI sortBy → API sort_by ---------- */
  const apiSortBy = useMemo(() => {
    switch (sortBy) {
      case 'orders': return 'total_orders';
      case 'spent': return 'total_spent';
      case 'recent': return 'last_order_date';
      case 'joined': return 'created_at';
      case 'name': return 'name';
      default: return 'created_at';
    }
  }, [sortBy]);

  /* ---------- load customers from API (server-side) ---------- */
  useEffect(() => {
    let cancelled = false;
    setIsLoadingList(true);
    // Backend currently filters by a single value for `type` / `status` (uses
    // `where(...)`, not `whereIn(...)`). When the merchant picks exactly one
    // value we still send it so the server can scope the result set; when
    // multiple are selected we omit the param and rely on the client-side
    // filter in `filteredCustomers` below — matching the orders pattern where
    // all status filtering happens client-side over the loaded page.
    fetchCustomers({
      per_page: perPage,
      page: pageNumber,
      sort_by: apiSortBy,
      sort_dir: sortDir,
      search: effectiveSearch || undefined,
      type: selectedType.length === 1 ? selectedType[0] : undefined,
      status: selectedStatus.length === 1 ? selectedStatus[0] : undefined,
      verified: verifiedFilter === 'all' ? undefined : verifiedFilter,
      trash: trashView,
    })
      .then(({ customers, pagination }) => {
        if (cancelled) return;
        setAllCustomers(customers.map(apiToLocal));
        setPaginationMeta(pagination);
        setListError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setAllCustomers([]);
        setListError(err instanceof Error ? err.message : 'Could not load customers. Please try again.');
      })
      .finally(() => { if (!cancelled) setIsLoadingList(false); });
    return () => { cancelled = true; };
  }, [perPage, pageNumber, apiSortBy, sortDir, selectedType, selectedStatus, verifiedFilter, effectiveSearch, viewMode, trashView, listRefreshKey]);

  /* ---------- global stats (independent of pagination/filters) ---------- */
  const loadStats = useCallback(() => {
    fetchCustomerStats()
      .then(({ stats }) => setStats(stats))
      .catch((err) => {
        console.error('Failed to load customer stats', err);
        setStats(null);
      });
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return {
    allCustomers,
    setAllCustomers,
    isLoadingList,
    listError,
    paginationMeta,
    stats,
    loadStats,
    apiSortBy,
  };
}
