import React, { useMemo } from 'react';
import DataTable from '../../../../components/common/DataTable';
import type { DataTableApi, DataTableAction } from '../../../../components/common/DataTable';
import type { MerchantPayoutRequest } from '../../../../services/driverPayouts';
import { getPayoutColumns } from './PayoutColumns';
import { PayoutFilters, type PayoutFilterState } from './PayoutFilters';
import { DateRangePicker } from '../../orders/components/DateRangePicker';
import { FilterButton, ClearAllButton } from '../../../../components/common/FilterDropdown';
import { isSettled } from './helpers';

interface PayoutsTableProps {
  rows: MerchantPayoutRequest[];
  loading: boolean;
  // Selection (controlled, lifted to the view)
  selectedRowIds: string[];
  onSelectionChanged: (rows: MerchantPayoutRequest[]) => void;
  setGridApi: (api: DataTableApi | null) => void;
  // Filters
  filters: PayoutFilterState;
  setFilters: React.Dispatch<React.SetStateAction<PayoutFilterState>>;
  showFilters: boolean;
  setShowFilters: React.Dispatch<React.SetStateAction<boolean>>;
  activeFilterCount: number;
  statusCounts: Record<string, number>;
  driverNames: string[];
  // Trash
  trashView: 'active' | 'only';
  archivedCount: number;
  onNavigateTrashToggle: () => void;
  // Row actions
  onApprove: (row: MerchantPayoutRequest) => void;
  onReject: (row: MerchantPayoutRequest) => void;
  onMarkPaid: (row: MerchantPayoutRequest) => void;
  onArchive: (row: MerchantPayoutRequest) => void;
  onRestore: (row: MerchantPayoutRequest) => void;
  onDeleteForever: (row: MerchantPayoutRequest) => void;
}

export const PayoutsTable: React.FC<PayoutsTableProps> = (props) => {
  const {
    rows,
    loading,
    selectedRowIds,
    onSelectionChanged,
    setGridApi,
    filters,
    setFilters,
    showFilters,
    setShowFilters,
    activeFilterCount,
    statusCounts,
    driverNames,
    trashView,
    archivedCount,
    onNavigateTrashToggle,
    onApprove,
    onReject,
    onMarkPaid,
    onArchive,
    onRestore,
    onDeleteForever,
  } = props;

  const columns = useMemo(() => getPayoutColumns({ trashView }), [trashView]);

  const actions: DataTableAction<MerchantPayoutRequest>[] = trashView === 'only'
    ? [
        { label: 'Restore', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>, onClick: onRestore },
        { label: 'Delete forever', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" /></svg>, variant: 'danger', onClick: onDeleteForever },
      ]
    : [
        { label: 'Approve', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>, variant: 'success', onClick: onApprove, hidden: (row) => row.status !== 'Pending' },
        { label: 'Reject', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>, variant: 'danger', onClick: onReject, hidden: (row) => row.status !== 'Pending' },
        { label: 'Mark paid', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>, variant: 'success', onClick: onMarkPaid, hidden: (row) => row.status !== 'Processing' },
        { label: 'Archive', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8M10 12h4" /></svg>, onClick: onArchive, hidden: (row) => !isSettled(row) },
      ];

  return (
    <DataTable<MerchantPayoutRequest>
      rows={rows}
      columns={columns}
      rowIdField="id"
      density="compact"
      compactActions
      pagination
      paginationPageSize={10}
      paginationPageSizeOptions={[10, 25, 50, 100]}
      rowSelection="multiple"
      selectedRowIds={selectedRowIds}
      onSelectionChanged={onSelectionChanged}
      onGridReady={setGridApi}
      loading={loading}
      showColumnToggle
      enableCsvExport
      csvFileName="driver-payouts-export"
      searchPlaceholder="Search payouts…"
      noRowsMessage={
        trashView === 'only'
          ? 'No archived payout requests.'
          : activeFilterCount > 0
            ? 'No payout requests found. Try adjusting your filters.'
            : 'When a driver requests a payout it shows up here for review.'
      }
      filterPanel={showFilters && trashView === 'active'
        ? <PayoutFilters filters={filters} statusCounts={statusCounts} driverNames={driverNames} onChange={setFilters} />
        : undefined}
      toolbarStart={
        trashView === 'active'
          ? <FilterButton showFilters={showFilters} onToggle={() => setShowFilters((v) => !v)} activeCount={activeFilterCount} />
          : undefined
      }
      kebabItems={[{
        label: trashView === 'only' ? 'Back to active' : 'Trash',
        count: archivedCount,
        icon: <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" /></svg>,
        onClick: onNavigateTrashToggle,
      }]}
      toolbarCenter={
        trashView === 'active' ? (
          <>
            <DateRangePicker
              dateFrom={filters.dateFrom}
              dateTo={filters.dateTo}
              onApply={(from, to) => setFilters((prev) => ({ ...prev, dateFrom: from, dateTo: to }))}
            />
            {showFilters && (
              <ClearAllButton
                count={activeFilterCount}
                onClear={() => setFilters({ status: [], driver: [], dateFrom: '', dateTo: '' })}
              />
            )}
          </>
        ) : undefined
      }
      actions={actions}
    />
  );
};
