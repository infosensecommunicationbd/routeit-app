import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchProducts,
  fetchInventoryStats,
  type ApiProduct,
  type InventoryPagination,
  type InventoryStats,
  type ProductsListParams,
  type TrashScope,
} from '../../../../services/inventory';
import { useActiveBranch } from '../../../../components/common/ActiveBranchProvider';

export interface UseInventoryDataParams {
  search: string;
  /** Multi-select: empty = no filter · `'none'` = uncategorized · numbers = category ids */
  categoryFilter: Array<number | 'none'>;
  /** Multi-select: empty = no filter · states OR together */
  stockStates: Array<'low' | 'out'>;
  /** Multi-select: empty or both = no filter */
  activeFilter: Array<'active' | 'inactive'>;
  trash: TrashScope;
  perPage: number;
  page: number;
  sortBy: 'name' | 'created_at' | 'updated_at' | 'price' | 'stock';
  sortDir: 'asc' | 'desc';
  refreshKey: number;
}

export interface UseInventoryDataResult {
  products: ApiProduct[];
  pagination: InventoryPagination | null;
  stats: InventoryStats | null;
  isLoading: boolean;
  loadError: string | null;
  reloadStats: () => void;
}

export function useInventoryData(params: UseInventoryDataParams): UseInventoryDataResult {
  const {
    search, categoryFilter, stockStates, activeFilter, trash,
    perPage, page, sortBy, sortDir, refreshKey,
  } = params;

  // Active branch (null = all-branches aggregate). Stats + the low/out
  // stock filter are scoped to it; the catalog still lists in full.
  const { activeLocationId } = useActiveBranch();

  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [pagination, setPagination] = useState<InventoryPagination | null>(null);
  const [stats, setStats] = useState<InventoryStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Latest-wins guard: switching branches (or a rapid reload) fires
  // overlapping stats requests, and a slow earlier response must not
  // clobber a newer one. Only the most recent request applies its result.
  const statsReqRef = useRef(0);
  const reloadStats = useCallback(() => {
    const reqId = ++statsReqRef.current;
    fetchInventoryStats(activeLocationId)
      .then((result) => { if (reqId === statsReqRef.current) setStats(result); })
      .catch((err) => console.warn('Inventory stats failed', err));
  }, [activeLocationId]);

  useEffect(() => {
    reloadStats();
  }, [reloadStats, refreshKey]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);

    const apiParams: ProductsListParams = {
      search: search.trim() || undefined,
      category_id: categoryFilter.length > 0 ? categoryFilter : undefined,
      stock_state: stockStates.length > 0 ? stockStates : undefined,
      // Exactly one status checked narrows the list; none or both = all.
      is_active: activeFilter.length === 1 ? activeFilter[0] === 'active' : 'all',
      trash,
      per_page: perPage,
      page,
      sort_by: sortBy,
      sort_dir: sortDir,
      location_id: activeLocationId,
    };

    fetchProducts(apiParams)
      .then((result) => {
        if (cancelled) return;
        setProducts(result.products);
        setPagination(result.pagination);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setProducts([]);
        setPagination(null);
        setLoadError(err instanceof Error ? err.message : 'Failed to load products');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => { cancelled = true; };
  }, [search, categoryFilter, stockStates, activeFilter, trash, perPage, page, sortBy, sortDir, refreshKey, activeLocationId]);

  return { products, pagination, stats, isLoading, loadError, reloadStats };
}
