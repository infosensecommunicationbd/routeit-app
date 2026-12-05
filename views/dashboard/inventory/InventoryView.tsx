import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useInventoryData } from './main/useInventoryData';
import { useInventoryActions } from './main/useInventoryActions';
import { ProductFormDialog } from './dialogs/ProductFormDialog';
import { StockAdjustDialog } from './dialogs/StockAdjustDialog';
import { StockTransferDialog } from './dialogs/StockTransferDialog';
import { StockMovementsDrawer } from './dialogs/StockMovementsDrawer';
import type {
  ApiProduct,
  ApiProductCategory,
  ApiProductVariant,
} from '../../../services/inventory';
import {
  buildDuplicatePayload,
  createProduct,
  downloadInventoryExport,
  fetchCategories,
  fetchProduct,
  formatPriceRange,
  resolveImageUrl,
  updateProduct,
} from '../../../services/inventory';
import { ImportProductsDialog } from './dialogs/ImportProductsDialog';
import type { SortingState } from '@tanstack/react-table';
import { useActiveBranch } from '../../../components/common/ActiveBranchProvider';
import { useMerchantBrand } from '../../../services/merchantBrand';
import { formatMoney } from '../../../utils/money';
import DataTable, { type ColDef, type DataTableAction, type DataTableApi } from '../../../components/common/DataTable';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import { canDo, usePermissionsVersion } from '../layout/permissions';
import TablePagination from '../../../components/common/TablePagination';
import {
  FilterButton,
  ClearAllButton,
  MultiSelectDropdown,
  FILTER_STYLES,
  type MultiSelectOption,
} from '../../../components/common/FilterDropdown';
import { InventoryBulkBar } from './main/components/InventoryBulkBar';
import InventoryTabs from './main/components/InventoryTabs';
import { QuickStockCell } from './main/components/QuickStockCell';
import { useInventoryBulkActions } from './main/useInventoryBulkActions';

const STORAGE_KEY = 'routeit_inventory_filters';

interface SavedFilters {
  /** Multi-select: empty = no filter · `'none'` = uncategorized · numbers = category ids */
  categoryFilter: Array<number | 'none'>;
  stockStates: Array<'low' | 'out'>;
  activeFilter: Array<'active' | 'inactive'>;
  perPage: number;
}

const DEFAULT_FILTERS: SavedFilters = {
  categoryFilter: [],
  stockStates: [],
  activeFilter: [],
  perPage: 20,
};

function readSavedFilters(): SavedFilters {
  if (typeof window === 'undefined') return DEFAULT_FILTERS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_FILTERS;
    const parsed = JSON.parse(raw) as Partial<SavedFilters>;
    // Pre-multi-select saves stored scalars ('all' / 'low' / one id) —
    // treat anything that isn't an array as unset instead of migrating.
    return {
      categoryFilter: Array.isArray(parsed.categoryFilter) ? parsed.categoryFilter : DEFAULT_FILTERS.categoryFilter,
      stockStates: Array.isArray(parsed.stockStates) ? parsed.stockStates : DEFAULT_FILTERS.stockStates,
      activeFilter: Array.isArray(parsed.activeFilter) ? parsed.activeFilter : DEFAULT_FILTERS.activeFilter,
      perPage: typeof parsed.perPage === 'number' ? parsed.perPage : DEFAULT_FILTERS.perPage,
    };
  } catch {
    return DEFAULT_FILTERS;
  }
}

const InventoryView: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  // Re-render on a permissions refresh; write controls follow the role.
  usePermissionsVersion();
  const canManageInventory = canDo('manageInventory');
  const canAdjustStock = canDo('adjustStock');
  // Trash scope is URL-driven (the /dashboard/inventory/trash route renders
  // this same component); kept even though no in-page affordance navigates
  // there, so a direct link still scopes the list server-side.
  const trash = location.pathname.endsWith('/trash') ? 'only' : 'active';

  const saved = useMemo(() => readSavedFilters(), []);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<Array<number | 'none'>>(saved.categoryFilter);
  const [stockStates, setStockStates] = useState<Array<'low' | 'out'>>(saved.stockStates);
  const [activeFilter, setActiveFilter] = useState<Array<'active' | 'inactive'>>(saved.activeFilter);
  const [perPage, setPerPage] = useState(saved.perPage);
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showFilters, setShowFilters] = useState(false);

  const triggerReload = useCallback(() => setRefreshKey((k) => k + 1), []);

  // Categories list for the filter dropdown — separate request from
  // the product list so the dropdown stays populated even when the
  // filtered page returns zero products.
  const [categories, setCategories] = useState<ApiProductCategory[]>([]);
  useEffect(() => {
    fetchCategories()
      .then(({ categories }) => setCategories(categories.filter((c) => c.is_active && !c.archived_at)))
      .catch((err) => console.warn('Failed to load categories', err));
  }, [refreshKey]);

  // Debounce the search box (owned by DataTable's toolbar) so we don't fire a
  // request on every keystroke. 300ms matches the other dashboard list pages.
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleSearchChange = useCallback((value: string) => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      setSearch(value.trim());
      setPage(1);
    }, 300);
  }, []);
  useEffect(() => () => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ categoryFilter, stockStates, activeFilter, perPage } satisfies SavedFilters),
      );
    } catch { /* ignore quota / private-mode errors */ }
  }, [categoryFilter, stockStates, activeFilter, perPage]);

  const { activeLocationId, activeLocation, locations } = useActiveBranch();
  const { currency } = useMerchantBrand();

  // Server-side sorting (API Phase 2): the table runs in manualSorting
  // mode, so a header click refetches the WHOLE catalog in that order
  // instead of shuffling the loaded page. Only the columns the API can
  // order by (Product, In stock, Price) are sortable; the default view
  // is recently-updated first, which has no column and shows no arrow.
  const [sortBy, setSortBy] = useState<'name' | 'price' | 'stock' | 'updated_at'>('updated_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const tableSorting = useMemo<SortingState>(
    () => (sortBy === 'updated_at' ? [] : [{ id: sortBy, desc: sortDir === 'desc' }]),
    [sortBy, sortDir],
  );
  const handleSortChanged = useCallback((sorting: SortingState) => {
    const first = sorting[0];
    if (!first || !['name', 'price', 'stock'].includes(first.id)) {
      setSortBy('updated_at');
      setSortDir('desc');
    } else {
      setSortBy(first.id as 'name' | 'price' | 'stock');
      setSortDir(first.desc ? 'desc' : 'asc');
    }
    setPage(1);
  }, []);

  const { products, pagination, stats, isLoading, loadError, reloadStats } = useInventoryData({
    search,
    categoryFilter,
    stockStates,
    activeFilter,
    trash,
    perPage,
    page,
    sortBy,
    sortDir,
    refreshKey,
  });

  // On-hand to show for a product: the active branch's quantity (sum of
  // its ACTIVE variants' rows at that branch) when a branch is selected,
  // otherwise the tenant-wide total across all branches. The aggregate
  // `total_on_hand` is computed active-only server-side, so the branch
  // sum filters to active variants too to keep the two views footing.
  const productOnHand = useCallback((product: ApiProduct): number =>
    activeLocationId == null
      ? product.total_on_hand
      : product.variants
          .filter((v) => v.is_active)
          .reduce(
            (sum, v) => sum + (v.stock_by_location?.find((s) => s.location_id === activeLocationId)?.on_hand_quantity ?? 0),
            0,
          ),
  [activeLocationId]);

  // Branch-aware stock health for a single variant. In the all-branches
  // aggregate we trust the tenant-wide rollup flags; with a branch active
  // we recompute from that branch's stock row (a missing row = 0 on-hand,
  // effective threshold = branch override else the variant's global one).
  const variantIsOut = useCallback((v: ApiProductVariant): boolean => {
    if (activeLocationId == null) return v.is_out_of_stock;
    const row = v.stock_by_location?.find((s) => s.location_id === activeLocationId);
    return (row?.on_hand_quantity ?? 0) <= 0;
  }, [activeLocationId]);
  const variantIsLow = useCallback((v: ApiProductVariant): boolean => {
    if (activeLocationId == null) return v.is_low_stock;
    const row = v.stock_by_location?.find((s) => s.location_id === activeLocationId);
    const qty = row?.on_hand_quantity ?? 0;
    const effectiveThreshold = row?.low_stock_threshold ?? v.low_stock_threshold;
    return effectiveThreshold > 0 && qty <= effectiveThreshold;
  }, [activeLocationId]);

  // Destructure the stable callbacks so the rowActions memo (and therefore
  // DataTable's column model) doesn't rebuild every render — useInventoryActions
  // returns a fresh object literal each call, but archive/restore are stable.
  const { pendingId, actionError, clearError, archive, restore } = useInventoryActions();

  // Modal state — the dialogs are mounted lazily based on these.
  const [editingProduct, setEditingProduct] = useState<ApiProduct | null>(null);
  const [creating, setCreating] = useState(false);
  // `explicit` marks opens from the product list's row actions: the
  // list carries no variant context, so the dialog must make the
  // merchant pick the variant instead of acting on variants[0].
  // Opens that name a variant (the edit form's hand-off) omit it.
  const [adjustVariant, setAdjustVariant] = useState<{ product: ApiProduct; variant: ApiProductVariant; explicit?: boolean } | null>(null);
  const [transferVariant, setTransferVariant] = useState<{ product: ApiProduct; variant: ApiProductVariant; explicit?: boolean } | null>(null);
  const [movementsVariant, setMovementsVariant] = useState<{ product: ApiProduct; variant: ApiProductVariant; explicit?: boolean } | null>(null);

  // Deep link: /dashboard/inventory?product=<id> opens that product's editor
  // straight away. The order-detail Items rows link here so a merchant can jump
  // from an order line to its inventory entry. The product may not be on the
  // current page, so we fetch it by id, open the dialog, then strip the param
  // (replace) — a refresh or closing the dialog then lands on the clean list,
  // and clicking the same product again re-fires (the ref resets on empty).
  const handledProductParam = useRef<string | null>(null);
  useEffect(() => {
    const target = new URLSearchParams(location.search).get('product');
    if (!target) { handledProductParam.current = null; return; }
    if (handledProductParam.current === target) return;
    handledProductParam.current = target;
    const id = Number(target);
    if (!Number.isFinite(id)) { navigate('/dashboard/inventory', { replace: true }); return; }
    let cancelled = false;
    (async () => {
      try {
        const { product } = await fetchProduct(id);
        if (!cancelled) setEditingProduct(product);
      } catch {
        // Product missing / archived / not permitted — just land on the list.
      } finally {
        if (!cancelled) navigate('/dashboard/inventory', { replace: true });
      }
    })();
    return () => { cancelled = true; };
  }, [location.search, navigate]);

  // One-click product status toggle straight from the table (Active <-> Inactive)
  // without opening the edit dialog. Sends only is_active — the service guards
  // variant processing on the presence of a `variants` key, so this never
  // touches variants.
  const [statusBusyId, setStatusBusyId] = useState<number | null>(null);
  // Row-level archive / restore / status toggles queue here and only fire
  // after the merchant confirms in the shared dialog — a stray click must
  // not archive a product or pull it from the catalog.
  const [pendingRowAction, setPendingRowAction] = useState<
    | { kind: 'archive'; product: ApiProduct }
    | { kind: 'restore'; product: ApiProduct }
    | { kind: 'set-active'; product: ApiProduct; active: boolean }
    | null
  >(null);
  const requestToggleActive = useCallback((product: ApiProduct) => {
    setPendingRowAction({ kind: 'set-active', product, active: !product.is_active });
  }, []);
  const toggleProductActive = useCallback(async (product: ApiProduct) => {
    setStatusBusyId(product.id);
    try {
      await updateProduct(product.id, { is_active: !product.is_active });
      triggerReload();
      reloadStats();
    } catch (err) {
      console.warn('Failed to change product status', err);
    } finally {
      setStatusBusyId(null);
    }
  }, [triggerReload, reloadStats]);

  /* ---------- filters wiring ---------- */
  const categoryOptions: MultiSelectOption[] = useMemo(() => [
    { value: 'none', label: 'Uncategorized' },
    ...categories.map((c) => ({ value: String(c.id), label: c.name })),
  ], [categories]);
  const categoryValues = useMemo(() => categoryFilter.map(String), [categoryFilter]);

  const activeFilterCount =
    (categoryFilter.length > 0 ? 1 : 0) + (stockStates.length > 0 ? 1 : 0) + (activeFilter.length > 0 ? 1 : 0);

  const clearFilters = useCallback(() => {
    setCategoryFilter([]);
    setStockStates([]);
    setActiveFilter([]);
    setPage(1);
  }, []);

  /* ---------- table columns ---------- */
  const columns = useMemo<ColDef<ApiProduct>[]>(() => [
    {
      field: 'name',
      headerName: 'Product',
      sortable: true,
      minWidth: 240,
      flex: 2,
      valueGetter: ({ data }) => data.name ?? '',
      cellRenderer: ({ data }) => (
        <div className="flex items-center gap-3">
          {data.image_url ? (
            <img
              src={resolveImageUrl(data.image_url) ?? data.image_url}
              alt={data.name}
              className="h-10 w-10 rounded-lg object-cover"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100 text-gray-400">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
          )}
          {/* Merchant-typed copy — exempt from the global sentence-case pass,
              which would otherwise lowercase every word after the first
              ("Lambo Die Cast" -> "Lambo die cast"). */}
          <div className="min-w-0" data-no-sentence-case="true">
            <p className="font-medium text-gray-900 truncate">{data.name}</p>
            {data.description && (
              <p className="line-clamp-1 max-w-md text-xs text-gray-500">{data.description}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      field: 'category',
      headerName: 'Category',
      // Not server-sortable (the API orders by product fields only) —
      // the header no longer pretends otherwise.
      sortable: false,
      minWidth: 120,
      valueGetter: ({ data }) => data.category?.name ?? '',
      cellRenderer: ({ data }) => <span className="text-gray-600">{data.category?.name ?? '-'}</span>,
    },
    {
      field: 'variants',
      headerName: 'Variants',
      sortable: false,
      minWidth: 130,
      valueGetter: ({ data }) => data.variants.length,
      cellRenderer: ({ data }) => {
        const totalVariants = data.variants.length;
        // Stock-health badges reflect active, sellable variants only (the
        // server rollups exclude inactive/soft-deleted rows) and are scoped
        // to the active branch when one is selected.
        const activeVariants = data.variants.filter((v) => v.is_active);
        const lowVariants = activeVariants.filter(variantIsLow).length;
        const outVariants = activeVariants.filter(variantIsOut).length;
        // Simple product = exactly one variant with no explicit name. Mirrors
        // the detection in ProductFormDialog so the table doesn't surface
        // variant terminology for single-SKU products.
        const isSimple = totalVariants === 1 && !(data.variants[0]?.name?.trim());
        if (isSimple) {
          const only = data.variants[0];
          return only && variantIsOut(only) ? (
            <span className="inline-flex rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">Out of stock</span>
          ) : only && variantIsLow(only) ? (
            <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">Low stock</span>
          ) : (
            <span className="text-gray-400">-</span>
          );
        }
        return (
          <div className="flex flex-col">
            <span className="text-gray-900">{totalVariants} {totalVariants === 1 ? 'variant' : 'variants'}</span>
            {(lowVariants > 0 || outVariants > 0) && (
              <span className="text-xs text-gray-500">
                {outVariants > 0 && <span className="text-rose-600">{outVariants} out</span>}
                {outVariants > 0 && lowVariants > 0 && ' · '}
                {lowVariants > 0 && <span className="text-amber-600">{lowVariants} low</span>}
              </span>
            )}
          </div>
        );
      },
    },
    {
      field: 'stock',
      headerName: 'In stock',
      sortable: true,
      width: 110,
      valueGetter: ({ data }) => productOnHand(data),
      // Simple (single-variant) products get the inline quick fix —
      // click the number, type the counted quantity, save. Multi-variant
      // products keep the plain total: their per-variant counts belong
      // in the adjust dialog, which now asks which variant explicitly.
      cellRenderer: ({ data }) => data.variants.length === 1 && data.variants[0] ? (
        <QuickStockCell
          variant={data.variants[0]}
          disabled={!!data.archived_at || !canAdjustStock}
          onSaved={() => { triggerReload(); reloadStats(); }}
        />
      ) : (
        <span className="font-medium text-gray-900">{productOnHand(data)}</span>
      ),
    },
    {
      field: 'price',
      headerName: 'Price',
      sortable: true,
      width: 130,
      valueGetter: ({ data }) => data.price_min ?? 0,
      cellRenderer: ({ data }) => <span className="text-gray-700">{formatPriceRange(data.price_min, data.price_max, currency)}</span>,
    },
    {
      field: 'status',
      headerName: 'Status',
      sortable: false,
      width: 120,
      valueGetter: ({ data }) => (data.archived_at ? 'Archived' : data.is_active ? 'Active' : 'Inactive'),
      cellRenderer: ({ data }) =>
        data.archived_at ? (
          <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-500">Archived</span>
        ) : !canManageInventory ? (
          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${data.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>
            {data.is_active ? 'Active' : 'Inactive'}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => requestToggleActive(data)}
            disabled={statusBusyId === data.id}
            aria-label={data.is_active ? `Set ${data.name} inactive` : `Set ${data.name} active`}
            title={data.is_active ? 'Click to set inactive' : 'Click to set active'}
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${
              data.is_active
                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {data.is_active ? 'Active' : 'Inactive'}
          </button>
        ),
    },
  ], [productOnHand, variantIsOut, variantIsLow, currency, statusBusyId, requestToggleActive, canManageInventory, canAdjustStock, triggerReload, reloadStats]);

  /* ---------- import / export / duplicate feedback ---------- */
  const [showImport, setShowImport] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const handleExport = useCallback(async () => {
    setFeedback(null);
    try {
      await downloadInventoryExport(activeLocationId);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Export failed' });
    }
  }, [activeLocationId]);

  // Duplicate a product with fresh SKUs (-COPY, then -COPY-2, -COPY-3…)
  // and zero stock. Everything else — prices, costs, thresholds,
  // dimensions, images, category, attributes — carries over.
  const handleDuplicate = useCallback(async (product: ApiProduct) => {
    setFeedback(null);
    let lastError: unknown = null;
    for (const suffix of ['-COPY', '-COPY-2', '-COPY-3']) {
      try {
        const skus = product.variants.map((v) => `${v.sku}${suffix}`);
        await createProduct(buildDuplicatePayload(product, skus));
        setFeedback({
          kind: 'success',
          text: `Duplicated as "${product.name} (copy)" — the copy starts with zero stock.`,
        });
        triggerReload();
        reloadStats();
        return;
      } catch (err) {
        lastError = err;
      }
    }
    setFeedback({
      kind: 'error',
      text: lastError instanceof Error ? lastError.message : 'Could not duplicate the product',
    });
  }, [triggerReload, reloadStats]);

  /* ---------- row actions ---------- */
  const rowActions = useMemo<DataTableAction<ApiProduct>[]>(() => [
    {
      label: 'Edit product',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>,
      onClick: (row) => setEditingProduct(row),
      // In the trash view every row is archived; trash is restore-only.
      hidden: (row) => !canManageInventory || !!row.archived_at,
    },
    {
      label: 'Duplicate product',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h6a2 2 0 012 2v6a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" /></svg>,
      onClick: (row) => { void handleDuplicate(row); },
      hidden: (row) => !canManageInventory || !!row.archived_at || row.variants.length === 0,
    },
    {
      label: 'Adjust stock',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M3 14h18M7 6h10M7 18h10" /></svg>,
      onClick: (row) => setAdjustVariant({ product: row, variant: row.variants[0], explicit: true }),
      hidden: (row) => !canAdjustStock || row.variants.length === 0 || !!row.archived_at,
    },
    {
      label: 'Transfer stock between branches',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4M16 17H4m0 0l4 4m-4-4l4-4" /></svg>,
      onClick: (row) => setTransferVariant({ product: row, variant: row.variants[0], explicit: true }),
      hidden: (row) => !canAdjustStock || row.variants.length === 0 || !!row.archived_at || locations.length < 2,
    },
    {
      label: 'Stock history',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
      onClick: (row) => setMovementsVariant({ product: row, variant: row.variants[0], explicit: true }),
      hidden: (row) => row.variants.length === 0 || !!row.archived_at,
    },
    {
      label: 'Restore product',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>,
      variant: 'success',
      onClick: (row) => setPendingRowAction({ kind: 'restore', product: row }),
      hidden: (row) => !canManageInventory || !row.archived_at,
      disabled: (row) => pendingId === row.id,
    },
    {
      label: 'Archive product',
      // Archive box, not a trash can: archiving is reversible (Restore), and a
      // red bin read as "delete forever". Same glyph as the orders table.
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8M10 12h4" /></svg>,
      onClick: (row) => setPendingRowAction({ kind: 'archive', product: row }),
      hidden: (row) => !canManageInventory || !!row.archived_at,
      disabled: (row) => pendingId === row.id,
    },
  ], [locations.length, pendingId, canManageInventory, canAdjustStock, handleDuplicate]);

  /* ---------- row selection + bulk actions ---------- */
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const tableApiRef = useRef<DataTableApi | null>(null);
  const clearSelection = useCallback(() => {
    setSelectedIds([]);
    tableApiRef.current?.deselectAll();
  }, []);
  // Any change to the visible row scope invalidates checked ids — clear so a
  // bulk action never hits rows the merchant can no longer see.
  useEffect(() => { clearSelection(); }, [page, perPage, search, categoryFilter, stockStates, activeFilter, trash, clearSelection]);
  const selectedProducts = useMemo(
    () => products.filter((p) => selectedIds.includes(String(p.id))),
    [products, selectedIds],
  );

  const {
    isBulkBusy, bulkError, clearBulkError,
    bulkSetActive, bulkChangeCategory, bulkArchive, bulkRestore, bulkAdjustPrice,
  } = useInventoryBulkActions();
  // Reload even after a partial failure — some rows may have changed.
  const reloadAfterBulk = useCallback((ok: boolean) => { triggerReload(); reloadStats(); return ok; }, [triggerReload, reloadStats]);
  const handleBulkSetActive = useCallback(
    (items: ApiProduct[], active: boolean) => bulkSetActive(items, active).then(reloadAfterBulk),
    [bulkSetActive, reloadAfterBulk]);
  const handleBulkChangeCategory = useCallback(
    (items: ApiProduct[], categoryId: number | null) => bulkChangeCategory(items, categoryId).then(reloadAfterBulk),
    [bulkChangeCategory, reloadAfterBulk]);
  const handleBulkArchive = useCallback(
    (items: ApiProduct[]) => bulkArchive(items).then(reloadAfterBulk),
    [bulkArchive, reloadAfterBulk]);
  const handleBulkRestore = useCallback(
    (items: ApiProduct[]) => bulkRestore(items).then(reloadAfterBulk),
    [bulkRestore, reloadAfterBulk]);
  const handleBulkAdjustPrice = useCallback(
    (items: ApiProduct[], mode: 'percent' | 'fixed', value: number) => bulkAdjustPrice(items, mode, value).then(reloadAfterBulk),
    [bulkAdjustPrice, reloadAfterBulk]);

  /* ---------- confirm-gated row actions ---------- */
  // Confirm closes the dialog first, then the original handler runs unchanged.
  const runPendingRowAction = useCallback(() => {
    if (!pendingRowAction) return;
    const action = pendingRowAction;
    setPendingRowAction(null);
    switch (action.kind) {
      case 'archive': void archive(action.product, () => { triggerReload(); reloadStats(); }); break;
      case 'restore': void restore(action.product, () => { triggerReload(); reloadStats(); }); break;
      case 'set-active': void toggleProductActive(action.product); break;
    }
  }, [pendingRowAction, archive, restore, toggleProductActive, triggerReload, reloadStats]);

  // Copy derived from whichever row action is queued. Archive + deactivate
  // are the destructive directions; restore + activate use primary.
  const pendingRowCopy = (() => {
    if (!pendingRowAction) return null;
    const name = pendingRowAction.product.name;
    switch (pendingRowAction.kind) {
      case 'archive':
        return {
          title: `Archive "${name}"?`,
          message: 'The product moves to the trash and stops showing in the catalog. You can restore it anytime.',
          confirmLabel: 'Archive',
          variant: 'danger' as const,
        };
      case 'restore':
        return {
          title: `Restore "${name}"?`,
          message: 'The product moves out of the trash and back to your catalog.',
          confirmLabel: 'Restore',
          variant: 'primary' as const,
        };
      case 'set-active':
        return pendingRowAction.active
          ? {
              title: `Set "${name}" active?`,
              message: 'The product shows in the catalog again and customers can order it.',
              confirmLabel: 'Set active',
              variant: 'primary' as const,
            }
          : {
              title: `Set "${name}" inactive?`,
              message: "Customers can't order inactive products — the product stays hidden from the catalog until you set it active again.",
              confirmLabel: 'Set inactive',
              variant: 'danger' as const,
            };
    }
  })();

  const hasActiveQuery = search.trim() !== '' || activeFilterCount > 0;
  // Empty-state copy — message + optional hint. Only the default
  // (non-trash, unfiltered) case nudges the user toward creating their first
  // product; trash/filtered empties keep neutral copy.
  const emptyMessage = trash === 'only'
    ? 'Trash is empty.'
    : hasActiveQuery
      ? 'No products found. Try adjusting your filters.'
      : 'No products yet.';
  const emptyHint = trash === 'only' || hasActiveQuery
    ? undefined
    : "Click 'Add product' to create your first one.";

  const outOfStockProducts = (stats as { out_of_stock_products?: number } | null)?.out_of_stock_products ?? null;

  const statsCards = [
    {
      label: 'Total products',
      value: String(stats?.total_products ?? '-'),
      iconCls: 'bg-blue-50 text-blue-500',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>,
    },
    {
      label: 'Active',
      value: String(stats?.active_products ?? '-'),
      iconCls: 'bg-emerald-50 text-emerald-500',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
    },
    {
      label: 'Low stock',
      value: String(stats?.low_stock_variants ?? '-'),
      iconCls: 'bg-amber-50 text-amber-500',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01M5.07 19h13.86a2 2 0 001.74-2.99l-6.93-12a2 2 0 00-3.48 0l-6.93 12A2 2 0 005.07 19z" /></svg>,
      // The card IS the filter shortcut — clicking applies exactly the
      // Low stock filter below (clicking again clears just that state).
      onClick: () => { setStockStates((prev) => (prev.includes('low') ? prev.filter((s) => s !== 'low') : [...prev, 'low'])); setPage(1); },
      isActive: stockStates.includes('low'),
    },
    {
      // A product is out of stock only when EVERY variant is. The API rolls up
      // per variant (out_of_stock_variants); use the per-product figure when it
      // is provided, otherwise say plainly that the number counts variants.
      label: outOfStockProducts != null ? 'Out of stock' : 'Variants out of stock',
      value: String(outOfStockProducts ?? stats?.out_of_stock_variants ?? '-'),
      iconCls: 'bg-rose-50 text-rose-500',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 9l6 6m0-6l-6 6m9-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
      onClick: () => { setStockStates((prev) => (prev.includes('out') ? prev.filter((s) => s !== 'out') : [...prev, 'out'])); setPage(1); },
      isActive: stockStates.includes('out'),
    },
    {
      // Prefer the at-cost figure (what the stock cost the merchant). When the
      // API does not send it, fall back to total_stock_value, which prices
      // on-hand units at the SELLING price — so that one is labelled as the
      // retail figure it is, not as what the stock cost.
      label: stats?.total_stock_cost_value != null ? 'Stock value at cost' : 'Retail value',
      value: stats ? formatMoney(stats.total_stock_cost_value ?? stats.total_stock_value, currency) : '-',
      iconCls: 'bg-purple-50 text-purple-500',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
    },
  ];

  return (
    <div className="dashboard-page min-h-screen">
      <InventoryTabs />

      {/* Scope hint — which branch the stock figures below reflect. */}
      <div className="mb-3 flex items-center gap-2 text-[12px] text-gray-500">
        <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        <span>
          Stock shown for{' '}
          <span className="font-semibold text-gray-700">{activeLocation ? activeLocation.name : 'all branches'}</span>
          {activeLocation ? '' : ' (combined)'}
        </span>
      </div>

      {/* Stats cards — Low/Out double as filter shortcuts. */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5 mb-1.5">
        {statsCards.map((card) => {
          const inner = (
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${card.iconCls}`}>
                <div className="scale-125">{card.icon}</div>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-gray-500 tracking-wider truncate">{card.label}</p>
                <p className="text-lg font-bold text-gray-900 leading-tight truncate">{card.value}</p>
              </div>
            </div>
          );
          const cls = `bg-white rounded-xl border shadow-sm p-3 ${'isActive' in card && card.isActive ? 'border-[#2548AB] ring-1 ring-[#2548AB]/30' : 'border-gray-100'}`;
          return 'onClick' in card && card.onClick ? (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              title={`Filter by ${card.label.toLowerCase()}`}
              className={`${cls} text-left transition hover:border-gray-200`}
            >
              {inner}
            </button>
          ) : (
            <div key={card.label} className={cls}>{inner}</div>
          );
        })}
      </div>

      {/* Needs attention — the two stats that demand action, pulled out
          of the card row into one strip with the fix one click away
          (the click applies the matching stock filter). Hidden when
          everything is healthy, and in the trash view where the counts
          don't describe sellable stock. */}
      {stats && trash !== 'only' && ((stats.out_of_stock_variants ?? 0) > 0 || (stats.low_stock_variants ?? 0) > 0) && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <svg className="h-4 w-4 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 9v2m0 4h.01M5.07 19h13.86a2 2 0 001.74-2.99l-6.93-12a2 2 0 00-3.48 0l-6.93 12A2 2 0 005.07 19z" /></svg>
            Needs attention:
          </span>
          {(stats.out_of_stock_variants ?? 0) > 0 && (
            <span>{stats.out_of_stock_variants} out of stock</span>
          )}
          {(stats.low_stock_variants ?? 0) > 0 && (
            <span>{stats.low_stock_variants} running low</span>
          )}
          <span className="ml-auto flex gap-2">
            {(stats.out_of_stock_variants ?? 0) > 0 && (
              <button
                type="button"
                onClick={() => { setStockStates(['out']); setPage(1); }}
                className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-amber-800 shadow-sm ring-1 ring-amber-200 transition hover:bg-amber-100"
              >
                View out of stock
              </button>
            )}
            {(stats.low_stock_variants ?? 0) > 0 && (
              <button
                type="button"
                onClick={() => { setStockStates(['low']); setPage(1); }}
                className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-amber-800 shadow-sm ring-1 ring-amber-200 transition hover:bg-amber-100"
              >
                View low stock
              </button>
            )}
          </span>
        </div>
      )}

      {loadError && (
        <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {loadError}
        </div>
      )}
      {actionError && (
        <div className="mt-2 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{actionError}</span>
          <button className="text-rose-600 underline" onClick={clearError}>Dismiss</button>
        </div>
      )}

      {/* Action toolbar — adding to the catalogue. Moving between the inventory
          pages is the tab bar's job, at the top of the page. */}
      {canManageInventory && (
      <div className="mt-2 mb-3 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3.5 py-1.5 text-[11px] font-medium text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Add product
        </button>
        <button
          onClick={() => setShowImport(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3.5 py-1.5 text-[11px] font-medium text-gray-600 transition-all hover:bg-gray-50 hover:text-gray-700"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
          Import CSV
        </button>
      </div>
      )}

      {/* Import / export / duplicate feedback */}
      {feedback && (
        <div className={`mb-3 flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${feedback.kind === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>
          <span>{feedback.text}</span>
          <button className="underline" onClick={() => setFeedback(null)}>Dismiss</button>
        </div>
      )}

      {/* Bulk error + selection action bar */}
      {bulkError && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{bulkError}</span>
          <button className="text-rose-600 underline" onClick={clearBulkError}>Dismiss</button>
        </div>
      )}
      {canManageInventory && (
      <InventoryBulkBar
        selectedProducts={selectedProducts}
        trashView={trash === 'only'}
        categories={categories}
        isBusy={isBulkBusy}
        onSetActive={handleBulkSetActive}
        onChangeCategory={handleBulkChangeCategory}
        onAdjustPrice={handleBulkAdjustPrice}
        onArchive={handleBulkArchive}
        onRestore={handleBulkRestore}
        onClearSelection={clearSelection}
      />
      )}

      {/* Product table — shared DataTable so the chrome, filters, search,
          column toggle and row actions match the other dashboard list
          pages. (CSV export moved to the toolbar button above: it now
          downloads the full catalog from the API, not this page.) */}
      <DataTable<ApiProduct>
        rows={products}
        columns={columns}
        actions={rowActions}
        rowIdField="id"
        density="comfortable"
        compactActions
        pagination={false}
        rowSelection="multiple"
        selectedRowIds={selectedIds}
        onSelectionChanged={(rows) => setSelectedIds(rows.map((r) => String(r.id)))}
        onGridReady={(api) => { tableApiRef.current = api; }}
        loading={isLoading}
        searchPlaceholder="Search by name, SKU, or barcode"
        onSearchChange={handleSearchChange}
        showColumnToggle
        manualSorting
        sorting={tableSorting}
        onSortChanged={handleSortChanged}
        csvFileName="inventory-export"
        // Richer empty state via the body-replacement slot (the slot already
        // shows the loader while loading && rows.length === 0, so we only
        // hand it the EmptyState once a fetch has resolved to zero products).
        // A FAILED load is not an empty catalog: show the error + Try again.
        bodyReplacement={!isLoading && products.length === 0 ? (
          loadError ? (
            <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
              <p className="text-sm font-semibold text-rose-700">Couldn't load products</p>
              <button
                type="button"
                onClick={triggerReload}
                className="rounded-lg bg-[#2548AB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1e3d8f]"
              >
                Try again
              </button>
            </div>
          ) : (
            <EmptyState message={emptyMessage} hint={emptyHint} />
          )
        ) : undefined}
        filterPanel={showFilters && trash !== 'only' ? (
          <div className={FILTER_STYLES.panel}>
            <div className={`${FILTER_STYLES.grid} sm:grid-cols-3`}>
              <MultiSelectDropdown
                label="Category"
                selected={categoryValues}
                options={categoryOptions}
                onChange={(v) => {
                  setCategoryFilter(v.map((t) => (t === 'none' ? ('none' as const) : Number(t))));
                  setPage(1);
                }}
                placeholder="All categories"
                allLabel="All categories"
                searchable
              />
              <MultiSelectDropdown
                label="Stock"
                selected={stockStates}
                options={[
                  { value: 'low', label: 'Low stock', dotColor: 'bg-amber-500' },
                  { value: 'out', label: 'Out of stock', dotColor: 'bg-rose-500' },
                ]}
                onChange={(v) => { setStockStates(v as Array<'low' | 'out'>); setPage(1); }}
                placeholder="All stock"
                allLabel="Low + out of stock"
              />
              <MultiSelectDropdown
                label="Status"
                selected={activeFilter}
                options={[
                  { value: 'active', label: 'Active', dotColor: 'bg-emerald-500' },
                  { value: 'inactive', label: 'Inactive', dotColor: 'bg-gray-400' },
                ]}
                onChange={(v) => { setActiveFilter(v as Array<'active' | 'inactive'>); setPage(1); }}
                placeholder="All statuses"
                allLabel="All statuses"
              />
            </div>
          </div>
        ) : undefined}
        toolbarStart={
          trash === 'only' ? (
            // In the trash view the Filters button is replaced by a label +
            // an always-visible "Back to active" affordance (matches the
            // Customers/Orders trash toolbar).
            <div className="inline-flex items-center gap-2">
              <span className="text-[14px] font-semibold text-gray-900">Trash</span>
              <button
                type="button"
                onClick={() => navigate('/dashboard/inventory')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:text-gray-900"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Back to active
              </button>
            </div>
          ) : (
            <FilterButton showFilters={showFilters} onToggle={() => setShowFilters((v) => !v)} activeCount={activeFilterCount} />
          )
        }
        toolbarCenter={showFilters && trash !== 'only' ? <ClearAllButton count={activeFilterCount} onClear={clearFilters} /> : undefined}
        kebabItems={[{
          // Own export: the WHOLE catalogue from the API, one row per variant
          // with SKU, barcode, price, cost and stock for the branch in view
          // (the table's built-in export only writes the visible columns of
          // the page that is loaded).
          label: 'Export CSV',
          icon: <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V4" /></svg>,
          onClick: () => { void handleExport(); },
        }, {
          label: trash === 'only' ? 'Back to active' : 'Trash',
          icon: <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" /></svg>,
          onClick: () => navigate(trash === 'only' ? '/dashboard/inventory' : '/dashboard/inventory/trash'),
        }]}
      />

      {/* Server pagination — shown for any non-empty result, not just multi-page
          ones, so the row count and the rows-per-page control are always there. */}
      {pagination && (
        <TablePagination
          className="mt-2 rounded-xl border border-gray-100 bg-white shadow-sm"
          currentPage={pagination.current_page}
          totalPages={pagination.last_page}
          pageSize={perPage}
          totalRows={pagination.total}
          pageSizeLabel="Products per page"
          loading={isLoading}
          onPageChange={setPage}
          onPageSizeChange={(n) => { setPerPage(n); setPage(1); }}
        />
      )}

      {/* Confirm for row-level archive / restore / status toggle. */}
      <ConfirmDialog
        open={pendingRowAction !== null}
        variant={pendingRowCopy?.variant}
        title={pendingRowCopy?.title ?? ''}
        message={pendingRowCopy?.message}
        confirmLabel={pendingRowCopy?.confirmLabel}
        onConfirm={runPendingRowAction}
        onCancel={() => setPendingRowAction(null)}
      />

      {/* Dialogs (lazy-mounted) */}
      {creating && (
        <ProductFormDialog
          mode="create"
          onClose={() => setCreating(false)}
          onSaved={() => { setCreating(false); triggerReload(); reloadStats(); }}
        />
      )}
      {editingProduct && (
        <ProductFormDialog
          mode="edit"
          product={editingProduct}
          onClose={() => setEditingProduct(null)}
          onSaved={() => { setEditingProduct(null); triggerReload(); reloadStats(); }}
          onRequestAdjustStock={(variant) => {
            // Hand off from the edit form to the stock-adjust dialog.
            // We don't return to the edit form afterwards — the
            // adjust dialog refreshes the list on save and the
            // merchant can re-open Edit if they need to touch
            // metadata. Cleaner than nesting modals.
            const target = editingProduct;
            setEditingProduct(null);
            setAdjustVariant({ product: target, variant });
          }}
        />
      )}
      {adjustVariant && (
        <StockAdjustDialog
          product={adjustVariant.product}
          initialVariant={adjustVariant.variant}
          requireExplicitVariantChoice={adjustVariant.explicit === true}
          onClose={() => setAdjustVariant(null)}
          onSaved={() => { setAdjustVariant(null); triggerReload(); reloadStats(); }}
        />
      )}
      {transferVariant && (
        <StockTransferDialog
          product={transferVariant.product}
          initialVariant={transferVariant.variant}
          requireExplicitVariantChoice={transferVariant.explicit === true}
          onClose={() => setTransferVariant(null)}
          onSaved={() => { setTransferVariant(null); triggerReload(); reloadStats(); }}
        />
      )}
      {movementsVariant && (
        <StockMovementsDrawer
          product={movementsVariant.product}
          initialVariant={movementsVariant.variant}
          requireExplicitVariantChoice={movementsVariant.explicit === true}
          onReversed={() => { triggerReload(); reloadStats(); }}
          onClose={() => setMovementsVariant(null)}
        />
      )}
      {showImport && (
        <ImportProductsDialog
          onClose={() => setShowImport(false)}
          onImported={() => { triggerReload(); reloadStats(); }}
        />
      )}
    </div>
  );
};

export default InventoryView;
