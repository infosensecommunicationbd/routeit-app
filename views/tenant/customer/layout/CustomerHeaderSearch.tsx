import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { customerSearchShortcuts } from './constants';

export const CustomerHeaderSearch: React.FC<{
  searchQuery: string;
  showSearchResults: boolean;
  searchRef: React.RefObject<HTMLDivElement | null>;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onSearchChange: (value: string) => void;
  onShowResults: (show: boolean) => void;
  /** When false, the Points shortcut is dropped — the merchant hasn't turned
   *  on the loyalty program, so it isn't a reachable page. */
  pointsEnabled?: boolean;
}> = ({ searchQuery, showSearchResults, searchRef, searchInputRef, onSearchChange, onShowResults, pointsEnabled = false }) => {
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return { pages: [] };
    const q = searchQuery.toLowerCase();
    const shortcuts = pointsEnabled
      ? customerSearchShortcuts
      : customerSearchShortcuts.filter((s) => s.path !== '/customer/dashboard/rewards');
    return {
      pages: shortcuts
        .filter((s) => s.label.toLowerCase().includes(q) || s.description.toLowerCase().includes(q) || s.keywords.includes(q))
        .slice(0, 6),
    };
  }, [searchQuery, pointsEnabled]);

  const hasResults = searchResults.pages.length > 0;
  const clearAndClose = () => { onShowResults(false); onSearchChange(''); };

  return (
    <div className="relative mx-auto hidden max-w-2xl flex-1 sm:block" ref={searchRef}>
      <svg className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <input
        ref={searchInputRef}
        type="text"
        placeholder="Search…"
        value={searchQuery}
        onChange={(e) => { onSearchChange(e.target.value); onShowResults(true); }}
        onFocus={() => { if (searchQuery.trim()) onShowResults(true); }}
        onKeyDown={(e) => { if (e.key === 'Escape') clearAndClose(); }}
        className="dashboard-search-input w-full rounded-xl border border-gray-200 bg-gray-100/70 py-2.5 pl-10 pr-9 text-[13px] text-gray-700 placeholder:text-gray-500 transition-colors focus:border-gray-300 focus:bg-white focus:outline-none focus:ring-1 focus:ring-gray-200"
      />
      {searchQuery && (
        <button
          onClick={clearAndClose}
          className="absolute right-3 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-200 transition-colors"
          aria-label="Clear search"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
      {showSearchResults && searchQuery.trim() && (
        <div className="absolute left-0 z-50 mt-1 w-[23rem] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl">
          {!hasResults && (
            <div className="px-4 py-6 text-center">
              <p className="text-sm text-gray-500">No results for "{searchQuery}"</p>
              <p className="mt-1 text-xs text-gray-300">Try "orders", "addresses", or "wallet".</p>
            </div>
          )}
          {searchResults.pages.length > 0 && (
            <div>
              <p className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Navigation</p>
              {searchResults.pages.map((page) => (
                <Link key={page.path} to={page.path} onClick={clearAndClose} className="flex items-center gap-3 px-4 py-2 transition-colors hover:bg-gray-50">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gray-100 text-gray-600">
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.25 7.5L9.75 12l4.5 4.5" />
                    </svg>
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
          {hasResults && <div className="border-t border-gray-100 h-1" />}
        </div>
      )}
    </div>
  );
};
