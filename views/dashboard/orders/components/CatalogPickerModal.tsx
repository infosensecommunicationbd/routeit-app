import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchCategories,
  fetchProducts,
  resolveImageUrl,
  type ApiProduct,
  type ApiProductCategory,
  type ApiProductVariant,
  type InventoryPagination,
  type ProductsListParams,
  type ProductsListResponse,
} from '../../../../services/inventory';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import { formatMoney } from '../../../../utils/money';

export interface CatalogPick {
  product: ApiProduct;
  variant: ApiProductVariant;
}

interface PanelProps {
  /** Fired for each click on a SKU row. */
  onPick: (pick: CatalogPick) => void;
  /** Outer container classes — lets the caller size the panel (inline
   *  card vs. full-height modal). */
  className?: string;
  autoFocusSearch?: boolean;
  /** Optional CTA shown in the truly-empty state (no catalog yet) so the
   *  merchant has a way forward without leaving the order — e.g. the
   *  inline items card passes "Add a custom item". */
  emptyAction?: { label: string; onClick: () => void };
  /** Data-source overrides. Default to the MERCHANT inventory endpoints; the
   *  customer create-order wizard injects the customer-token variants
   *  (`fetchCustomerCatalogProducts` / `fetchCustomerCatalogCategories`) that
   *  hit `/customer/catalog/*`. Keeps this one picker shared across both. */
  fetchProductsFn?: (params?: ProductsListParams) => Promise<ProductsListResponse>;
  fetchCategoriesFn?: () => Promise<{ categories: ApiProductCategory[] }>;
  /** Copy for the truly-empty state (no catalog). Customers can't add custom
   *  lines, so their message differs from the merchant's. */
  emptyTitle?: string;
  emptyHint?: string;
  /** Bump to force a clean reload of page 1 — e.g. after creating a
   *  product from the wizard so the new row shows up immediately. */
  refreshKey?: number;
}

/**
 * Inventory-catalog browser used by the order-create surfaces.
 *
 * Renders one row per VARIANT (not per product) so a multi-variant
 * product surfaces every SKU as a clickable line. Simple products
 * collapse to a single row because they own exactly one unnamed
 * variant. Filtering (search + category) and pagination happen
 * server-side; the list loads 20 products at a time and "Show more"
 * appends the next page so a large catalog stays fast.
 *
 * This is layout-agnostic: it fills its parent as a flex column with a
 * scrollable list, so it can be dropped inline inside the items card or
 * inside the modal wrapper below.
 */
export const CatalogPickerPanel: React.FC<PanelProps> = ({
  onPick,
  className = '',
  autoFocusSearch = false,
  emptyAction,
  fetchProductsFn = fetchProducts,
  fetchCategoriesFn = fetchCategories,
  emptyTitle,
  emptyHint,
  refreshKey,
}) => {
  const { currency } = useMerchantBrand();
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [categories, setCategories] = useState<ApiProductCategory[]>([]);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'none' | number>('all');
  // Server-side pagination — `page` grows via "Show more" (pages append)
  // and snaps back to 1 whenever the search / category filter changes or
  // the parent bumps refreshKey (each of those replaces the list).
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<InventoryPagination | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const searchDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (searchDebounce.current) clearTimeout(searchDebounce.current);
    searchDebounce.current = setTimeout(() => {
      setSearch(prev => {
        if (prev !== searchInput) setPage(1);
        return searchInput;
      });
    }, 250);
    return () => { if (searchDebounce.current) clearTimeout(searchDebounce.current); };
  }, [searchInput]);

  useEffect(() => {
    fetchCategoriesFn()
      .then(({ categories }) => setCategories(categories.filter(c => c.is_active && !c.archived_at)))
      .catch(err => console.warn('Catalog picker — failed to load categories', err));
  }, [fetchCategoriesFn]);

  // A refresh bump reloads from page 1; the fetch effect below re-runs on
  // the refreshKey change and again after the page snaps back, and its
  // page-1 pass replaces the whole list, so no stale rows survive.
  useEffect(() => {
    if (refreshKey !== undefined) setPage(1);
  }, [refreshKey]);

  useEffect(() => {
    let cancelled = false;
    const isFirstPage = page === 1;
    if (isFirstPage) setIsLoading(true); else setIsLoadingMore(true);
    setError(null);
    fetchProductsFn({
      search: search.trim() || undefined,
      category_id: categoryFilter === 'all' ? undefined : categoryFilter,
      // Inactive products + archived ones don't belong in the picker:
      // a merchant building an order shouldn't be able to attach a
      // discontinued SKU to a fresh order.
      is_active: true,
      trash: 'active',
      per_page: 20,
      page,
      sort_by: 'name',
      sort_dir: 'asc',
    })
      .then((res) => {
        if (cancelled) return;
        setPagination(res.pagination ?? null);
        setProducts(prev => (isFirstPage ? res.products : [...prev, ...res.products]));
      })
      .catch(err => { if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load products'); })
      .finally(() => { if (!cancelled) { setIsLoading(false); setIsLoadingMore(false); } });
    return () => { cancelled = true; };
  }, [search, categoryFilter, page, refreshKey, fetchProductsFn]);

  // Flatten products → rows of (product, variant). Only ACTIVE,
  // sellable lines belong in the order picker, so we drop inactive
  // products entirely and, for multi-variant products, drop the
  // individual inactive variants. This is a client-side guard on top of
  // the `is_active: true` request param so a discontinued SKU can never
  // be attached to a new order even if a stale/partial API response
  // slips an inactive row through.
  const rows = useMemo(() => {
    const flat: { product: ApiProduct; variant: ApiProductVariant }[] = [];
    // A search that identifies ONE variant (its SKU or barcode) should return
    // that variant, not every variant of its product. The API matches at the
    // product level — any variant hit returns the whole product — so "wh-001"
    // used to list red/white/black alike. Narrow it back down here.
    const needle = search.trim().toLowerCase();
    const matchesVariantCode = (v: ApiProductVariant) =>
      !!needle && (
        (v.sku ?? '').toLowerCase().includes(needle) ||
        (v.barcode ?? '').toLowerCase().includes(needle)
      );
    for (const p of products) {
      if (!p.is_active) continue;
      const sellable = p.variants.filter((v) => !(p.variants.length > 1 && !v.is_active));
      // Single-variant (simple) products: the variant's own is_active
      // is an unreliable artifact, so the product's status governs.
      // Multi-variant products: honor each variant's own status.
      const codeHits = sellable.filter(matchesVariantCode);
      // Only narrow when the term hit a code on SOME but not all variants —
      // a name/description match still lists the full product.
      const shown = codeHits.length > 0 && codeHits.length < sellable.length ? codeHits : sellable;
      for (const v of shown) flat.push({ product: p, variant: v });
    }
    return flat;
  }, [products, search]);

  /* A search can come back empty simply because the product it names is
   * inactive or archived — the picker deliberately excludes those. Saying
   * only "no products match" then reads as a broken search, so we re-run the
   * same term without the status filter and, when that finds something, name
   * it and say what to do about it. */
  const [excludedHint, setExcludedHint] = useState<string | null>(null);
  useEffect(() => {
    const term = search.trim();
    if (term === '' || isLoading || rows.length > 0) { setExcludedHint(null); return; }
    let cancelled = false;
    fetchProductsFn({ search: term, is_active: 'all', trash: 'with', per_page: 5, page: 1 })
      .then((res) => {
        if (cancelled) return;
        const hit = res.products?.[0];
        if (!hit) { setExcludedHint(null); return; }
        setExcludedHint(
          hit.archived_at
            ? `“${term}” belongs to ${hit.name}, which is in the inventory trash. Restore it to order it.`
            : `“${term}” belongs to ${hit.name}, which is inactive. Turn it back on in Inventory to add it to an order.`,
        );
      })
      .catch(() => { if (!cancelled) setExcludedHint(null); });
    return () => { cancelled = true; };
  }, [search, rows.length, isLoading, fetchProductsFn]);

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-900/40">
        <div className="relative min-w-55 flex-1">
          <input
            type="search"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            placeholder="Search by name, SKU, or barcode"
            autoFocus={autoFocusSearch}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#2548AB] focus:outline-none focus:ring-1 focus:ring-[#2548AB] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
        <select
          value={categoryFilter === 'all' ? 'all' : categoryFilter === 'none' ? 'none' : String(categoryFilter)}
          onChange={e => {
            const v = e.target.value;
            setCategoryFilter(v === 'all' ? 'all' : v === 'none' ? 'none' : Number(v));
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#2548AB] focus:outline-none focus:ring-1 focus:ring-[#2548AB] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="all">All categories</option>
          <option value="none">Uncategorized</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-300">{error}</div>
        )}
        {isLoading ? (
          <p className="py-10 text-center text-sm text-slate-400">Loading catalog…</p>
        ) : rows.length === 0 ? (
          (() => {
            const isFiltered = search.trim() !== '' || categoryFilter !== 'all';
            return (
              <div className="flex flex-col items-center justify-center gap-3 px-4 py-9 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                  <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                  </svg>
                </div>
                {isFiltered ? (
                  <>
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">No products match these filters</p>
                    {excludedHint && (
                      <p className="max-w-xs text-xs text-amber-700 dark:text-amber-300">{excludedHint}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => { setSearchInput(''); setSearch(''); setCategoryFilter('all'); }}
                      className="text-[13px] font-semibold text-[#2548AB] hover:text-[#1e3d8f] dark:text-blue-300 dark:hover:text-blue-200"
                    >
                      Clear filters
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">{emptyTitle ?? 'No products in your catalog yet'}</p>
                    <p className="max-w-xs text-xs text-slate-500 dark:text-slate-400">
                      {emptyHint ?? 'Add a one-off custom line to this order, or build your catalog on the inventory page to reuse products later.'}
                    </p>
                    {emptyAction && (
                      <button
                        type="button"
                        onClick={emptyAction.onClick}
                        className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3.5 py-2 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1e3d8f]"
                      >
                        <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        {emptyAction.label}
                      </button>
                    )}
                  </>
                )}
              </div>
            );
          })()
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-700">
            {rows.map(({ product, variant }) => {
              // Variant-specific image wins; falls back to the product's
              // primary image.
              const rawImage = variant.image_url ?? product.image_url;
              const imageSrc = rawImage ? (resolveImageUrl(rawImage) ?? rawImage) : null;
              const variantSuffix = variant.name?.trim() ? ` · ${variant.name}` : '';
              const outOfStock = variant.is_out_of_stock;
              return (
                <li key={variant.id} className="flex items-center gap-3 py-3">
                  {imageSrc ? (
                    <img src={imageSrc} alt={product.name} className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-slate-800">
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100" data-no-sentence-case="true">
                      {product.name}{variantSuffix}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{variant.sku}</span>
                      {product.category && <> · {product.category.name}</>}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{formatMoney(variant.price, currency)}</p>
                    <p className={`text-xs ${outOfStock ? 'text-rose-600' : variant.is_low_stock ? 'text-amber-600' : 'text-slate-500 dark:text-slate-400'}`}>
                      {outOfStock ? 'Out of stock' : variant.is_low_stock ? `Low · ${variant.on_hand_quantity} left` : `${variant.on_hand_quantity} in stock`}
                    </p>
                  </div>
                  {/* Out-of-stock variants can NOT be added (merchant
                      decision 2026-07-19 — replaces the earlier
                      back-order affordance). The red "Out of stock"
                      label above plus the disabled button keep it
                      visible but unpickable until it's restocked. */}
                  <button
                    type="button"
                    onClick={() => onPick({ product, variant })}
                    disabled={outOfStock}
                    title={outOfStock ? 'Out of stock — restock this product to add it' : undefined}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${outOfStock
                      ? 'cursor-not-allowed bg-slate-200 text-slate-400 dark:bg-slate-700 dark:text-slate-500'
                      : 'bg-[#2548AB] text-white hover:bg-[#1e3d8f]'}`}
                  >
                    {outOfStock ? 'Out of stock' : 'Add'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {/* Paged footer — only when the server says more pages exist.
            "Show more" appends the next 20 products; the count keeps the
            merchant oriented inside a large catalog. */}
        {!isLoading && pagination && pagination.current_page < pagination.last_page && (
          <div className="flex flex-col items-center gap-1 border-t border-slate-100 py-3 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setPage(p => p + 1)}
              disabled={isLoadingMore}
              className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {isLoadingMore ? 'Loading…' : 'Show more'}
            </button>
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Showing {products.length} of {pagination.total} products
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

interface ModalProps {
  onClose: () => void;
  onPick: (pick: CatalogPick) => void;
}

/** Full-screen wrapper around CatalogPickerPanel. */
export const CatalogPickerModal: React.FC<ModalProps> = ({ onClose, onPick }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
    <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-slate-800">
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-700">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Add from catalog</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Pick a product to add it to this order</p>
        </div>
        <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:text-slate-500 dark:hover:bg-slate-700" aria-label="Close">
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <CatalogPickerPanel onPick={onPick} className="flex-1" autoFocusSearch />

      <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50 px-6 py-3 dark:border-slate-700 dark:bg-slate-900/40">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900"
        >
          Done
        </button>
      </div>
    </div>
  </div>
);
