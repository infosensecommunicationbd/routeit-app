import React from 'react';
import { FilterButton as SharedFilterButton } from '../../../../../components/common/FilterDropdown';
import type { SortBy } from '../types';

interface DeliveryCardListToolbarProps {
  showFilters: boolean;
  onToggleFilters: () => void;
  activeFilterCount: number;
  searchQuery: string;
  onSearchChange: (v: string) => void;
  sortBy: SortBy;
  onSortChange: (v: SortBy) => void;
}

const DeliveryCardListToolbar: React.FC<DeliveryCardListToolbarProps> = ({
  showFilters,
  onToggleFilters,
  activeFilterCount,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
}) => (
  <div className="flex items-center gap-2">
    <SharedFilterButton
      showFilters={showFilters}
      onToggle={onToggleFilters}
      activeCount={activeFilterCount}
    />
    <div className="relative flex-1">
      <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
      </svg>
      <input
        type="text"
        placeholder="Search…"
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all placeholder:text-gray-400"
      />
    </div>
    {/* Sort — a compact button face (sort icon + "Sort") with the native
     *  <select> overlaid transparently on top, so dispatchers still get a real
     *  dropdown (accessible, zero custom state) while the toolbar stays
     *  button-like. Turns blue once a sort is applied. */}
    <div className="relative shrink-0">
      <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-lg border bg-white transition-colors ${sortBy === 'none' ? 'border-gray-200 text-gray-700' : 'border-[#2548AB]/40 text-[#2548AB]'}`}>
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l4-4 4 4M8 15l4 4 4-4" />
        </svg>
        Sort
      </div>
      <select
        value={sortBy}
        onChange={(e) => onSortChange(e.target.value as SortBy)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        title="Sort deliveries"
        aria-label="Sort deliveries"
      >
        <option value="none">Sort by…</option>
        <option value="eta_asc">ETA - early</option>
        <option value="eta_desc">ETA - late</option>
        <option value="distance_asc">Distance - nearest</option>
        <option value="distance_desc">Distance - furthest</option>
      </select>
    </div>
  </div>
);

export default DeliveryCardListToolbar;
