import React from 'react';
import DataTable, { type DataTableApi } from '../../../../../components/common/DataTable';
import { FilterButton } from '../../../../../components/common/FilterDropdown';
import { DateRangePicker } from '../../../../dashboard/orders/components/DateRangePicker';
import type { PayoutRequest } from '../../../../../services/driverApp';
import type { RequestFilterState } from '../types';
import { EMPTY_REQUEST_FILTERS } from '../constants';
import RequestAdvancedFilters from './RequestAdvancedFilters';
import { buildRequestColumns } from './requestColumns';

const RequestsTable: React.FC<{
  rows: PayoutRequest[];
  filters: RequestFilterState;
  onFiltersChange: (f: RequestFilterState) => void;
  showFilters: boolean;
  onToggleFilters: () => void;
  activeFilterCount: number;
  onCancelRequest: (row: PayoutRequest) => void;
  selectedIds: number[];
  onSelectionChange: (rows: PayoutRequest[]) => void;
  onGridReady: (api: DataTableApi) => void;
}> = ({
  rows,
  filters,
  onFiltersChange,
  showFilters,
  onToggleFilters,
  activeFilterCount,
  onCancelRequest,
  selectedIds,
  onSelectionChange,
  onGridReady,
}) => {
  const columns = buildRequestColumns();
  return (
    <DataTable<PayoutRequest>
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
      csvFileName="my-payout-requests"
      searchPlaceholder="Search…"
      showColumnToggle
      noRowsMessage="No payout requests yet."
      filterPanel={
        showFilters ? (
          <RequestAdvancedFilters
            filters={filters}
            onChange={onFiltersChange}
            onClear={() => onFiltersChange(EMPTY_REQUEST_FILTERS)}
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
          label: 'Cancel',
          variant: 'danger',
          icon: (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          ),
          onClick: (row) => onCancelRequest(row),
          hidden: (row) => row.status !== 'Pending',
        },
      ]}
    />
  );
};

export default RequestsTable;
