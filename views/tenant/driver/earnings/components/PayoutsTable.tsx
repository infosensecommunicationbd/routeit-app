import React from 'react';
import DataTable, { type DataTableApi } from '../../../../../components/common/DataTable';
import { FilterButton } from '../../../../../components/common/FilterDropdown';
import { DateRangePicker } from '../../../../dashboard/orders/components/DateRangePicker';
import type { Payout } from '../../../../../services/driverApp';
import type { PayoutFilterState } from '../types';
import { EMPTY_PAYOUT_FILTERS } from '../constants';
import PayoutAdvancedFilters from './PayoutAdvancedFilters';
import { buildPayoutColumns } from './payoutColumns';

const PayoutsTable: React.FC<{
  rows: Payout[];
  filters: PayoutFilterState;
  onFiltersChange: (f: PayoutFilterState) => void;
  showFilters: boolean;
  onToggleFilters: () => void;
  activeFilterCount: number;
  onViewDetails: (row: Payout) => void;
  selectedIds: number[];
  onSelectionChange: (rows: Payout[]) => void;
  onGridReady: (api: DataTableApi) => void;
}> = ({
  rows,
  filters,
  onFiltersChange,
  showFilters,
  onToggleFilters,
  activeFilterCount,
  onViewDetails,
  selectedIds,
  onSelectionChange,
  onGridReady,
}) => {
  const columns = buildPayoutColumns();
  return (
    <DataTable<Payout>
      rows={rows}
      columns={columns}
      rowIdField="id"
      density="comfortable"
      pagination
      paginationPageSize={10}
      paginationPageSizeOptions={[10, 25, 50, 100]}
      rowSelection="multiple"
      selectedRowIds={selectedIds.map(String)}
      onSelectionChanged={onSelectionChange}
      onGridReady={onGridReady}
      enableCsvExport
      csvFileName="my-payouts"
      searchPlaceholder="Search…"
      showColumnToggle
      noRowsMessage="No payouts found. Try adjusting your filters."
      filterPanel={
        showFilters ? (
          <PayoutAdvancedFilters
            filters={filters}
            onChange={onFiltersChange}
            onClear={() => onFiltersChange(EMPTY_PAYOUT_FILTERS)}
          />
        ) : undefined
      }
      toolbarStart={
        <FilterButton
          showFilters={showFilters}
          onToggle={onToggleFilters}
          activeCount={activeFilterCount}
        />
      }
      toolbarCenter={
        <DateRangePicker
          dateFrom={filters.dateFrom}
          dateTo={filters.dateTo}
          onApply={(from, to) => onFiltersChange({ ...filters, dateFrom: from, dateTo: to })}
        />
      }
      actions={[
        {
          label: 'View details',
          icon: (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          ),
          onClick: (row) => onViewDetails(row),
        },
      ]}
    />
  );
};

export default PayoutsTable;
