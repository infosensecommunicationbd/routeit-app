import React from 'react';
import {
  FilterButton,
  ClearAllButton,
} from '../../../../../components/common/FilterDropdown';
import { DateRangePicker } from '../../../../dashboard/orders/components/DateRangePicker';

interface OrdersToolbarProps {
  showFilters: boolean;
  setShowFilters: (fn: (v: boolean) => boolean) => void;
  activeFilterCount: number;
  clearAllFilters: () => void;
  dateFrom: string;
  dateTo: string;
  applyDateRange: (from: string, to: string) => void;
}

/**
 * Returns the two DataTable toolbar slot nodes (start / center) used
 * by both the table and the cards-view header. Mirrors the merchant
 * OrdersTable toolbar layout: FilterButton in `start`, DateRangePicker
 * + ClearAllButton in `center`, nothing on `right` (the view-mode
 * toggle now lives in the outer page header next to the Add-order
 * button, matching the merchant OrdersToolbar). Returning them as an
 * object keeps the JSX composition slim in the main view without
 * forking the slot layout per mode.
 */
export const useOrdersToolbar = ({
  showFilters,
  setShowFilters,
  activeFilterCount,
  clearAllFilters,
  dateFrom,
  dateTo,
  applyDateRange,
}: OrdersToolbarProps) => {
  const toolbarStart = (
    <FilterButton
      showFilters={showFilters}
      onToggle={() => setShowFilters((v) => !v)}
      activeCount={activeFilterCount}
    />
  );

  const toolbarCenter = (
    <>
      <DateRangePicker
        dateFrom={dateFrom}
        dateTo={dateTo}
        onApply={applyDateRange}
      />
      {showFilters && <ClearAllButton count={activeFilterCount} onClear={clearAllFilters} />}
    </>
  );

  return { toolbarStart, toolbarCenter };
};
