import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { merchantSearchShortcuts } from '../constants';
import { canAccessDashboardPath } from '../permissions';
import { fetchProducts, formatPriceRange, type ApiProduct } from '../../../../services/inventory';
import { useMerchantBrand } from '../../../../services/merchantBrand';

// The topbar search jumps to dashboard pages (navigation shortcuts) AND,
// since the inventory UX pass, to real products: typing a product name,
// SKU or barcode finds the catalog entry and lands on the inventory
// list with that product's editor open (the list's `?product=` deep
// link). Other record types (orders, customers, drivers) still live on
// their own pages — the old mock record search was removed because it
// fabricated data.

export const HeaderSearch: React.FC<{
  searchQuery: string;
  showSearchResults: boolean;
  searchRef: React.RefObject<HTMLDivElement | null>;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onSearchChange: (value: string) => void;
  onShowResults: (show: boolean) => void;
}> = ({ searchQuery, showSearchResults, searchRef, searchInputRef, onSearchChange, onShowResults }) => {
  const { currency } = useMerchantBrand();
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return { pages: [] };
    const q = searchQuery.toLowerCase();
    return {
      pages: merchantSearchShortcuts
        .filter((s) => s.label.toLowerCase().includes(q) || s.description.toLowerCase().includes(q) || s.keywords.includes(q))
        .slice(0, 6),
    };
  }, [searchQuery]);

  // Debounced product lookup — the server search covers name, SKU and
  // barcode, so a scanned/typed code works here too. Short queries are
  // skipped; navigation shortcuts already cover one-letter browsing.
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  // Only for members whose role opens Inventory: the results link there.
  const canSearchProducts = canAccessDashboardPath('/dashboard/inventory');
  useEffect(() => {
    const q = searchQuery.trim();
    if (!canSearchProducts || q.length < 2) {
      setProducts([]);
      setProductsLoading(false);
      return;
    }
    setProductsLoading(true);
    let cancelled = false;
    const timer = setTimeout(() => {
      fetchProducts({ search: q, per_page: 5 })
        .then(({ products: found }) => { if (!cancelled) setProducts(found); })
        .catch(() => { if (!cancelled) setProducts([]); })
        .finally(() => { if (!cancelled) setProductsLoading(false); });
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [searchQuery, canSearchProducts]);

  const hasResults = searchResults.pages.length > 0 || products.length > 0;
  const clearAndClose = () => { onShowResults(false); onSearchChange(''); };

  return (
    <div className="relative mx-auto hidden max-w-2xl flex-1 sm:block" ref={searchRef}>
      <svg className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <input
        ref={searchInputRef}
        type="text"
        placeholder="Search pages or products…"
        value={searchQuery}
        onChange={(e) => { onSearchChange(e.target.value); onShowResults(true); }}
        onFocus={() => { if (searchQuery.trim()) onShowResults(true); }}
        onKeyDown={(e) => { if (e.key === 'Escape') clearAndClose(); }}
        className="dashboard-search-input w-full rounded-xl border border-gray-200 bg-gray-100/70 py-2.5 pl-10 pr-9 text-[13px] text-gray-700 placeholder:text-gray-500 transition-colors focus:border-gray-300 focus:bg-white focus:outline-none focus:ring-1 focus:ring-gray-200"
      />
      {searchQuery && (
        <button onClick={clearAndClose} className="absolute right-3 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-200 transition-colors" aria-label="Clear search">
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      )}
      {showSearchResults && searchQuery.trim() && (
        <div className="absolute left-0 z-50 mt-1 w-[23rem] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl">
          {!hasResults && !productsLoading && (
            <div className="px-4 py-6 text-center">
              <p className="text-sm text-gray-500">No results for "{searchQuery}"</p>
              <p className="mt-1 text-xs text-gray-300">Try "orders", "drivers", "settings" — or a product name, SKU or barcode.</p>
            </div>
          )}
          {productsLoading && !hasResults && (
            <div className="px-4 py-6 text-center">
              <p className="text-sm text-gray-400">Searching…</p>
            </div>
          )}
          {searchResults.pages.length > 0 && (
            <div>
              <p className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Navigation</p>
              {searchResults.pages.map((page) => (
                <Link key={page.path} to={page.path} onClick={clearAndClose} className="flex items-center gap-3 px-4 py-2 transition-colors hover:bg-gray-50">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gray-100 text-gray-600">
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 7.5L14.25 12l-4.5 4.5" /></svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-700">{page.label}</p>
                    <p className="truncate text-xs text-gray-400">{page.description}</p>
                  </div>
                  <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] font-semibold text-gray-500">Open</span>
                </Link>
              ))}
            </div>
          )}
          {products.length > 0 && (
            <div>
              <p className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Products</p>
              {products.map((p) => (
                <Link
                  key={p.id}
                  to={`/dashboard/inventory?product=${p.id}`}
                  onClick={clearAndClose}
                  className="flex items-center gap-3 px-4 py-2 transition-colors hover:bg-gray-50"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-[#2548AB]">
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5m6 4.125l2.25 2.25m0 0l2.25 2.25M12 13.875l2.25-2.25M12 13.875l-2.25 2.25M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" /></svg>
                  </div>
                  <div className="min-w-0 flex-1" data-no-sentence-case="true">
                    <p className="truncate text-sm font-medium text-gray-700">{p.name}</p>
                    <p className="truncate text-xs text-gray-400">
                      {p.total_on_hand} in stock · {formatPriceRange(p.price_min, p.price_max, currency)}
                      {p.category?.name ? ` · ${p.category.name}` : ''}
                    </p>
                  </div>
                  <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-[#2548AB]">Edit</span>
                </Link>
              ))}
            </div>
          )}
          {hasResults && <div className="border-t border-gray-100 h-1" />}
        </div>
      )}
    </div>
  );
};
