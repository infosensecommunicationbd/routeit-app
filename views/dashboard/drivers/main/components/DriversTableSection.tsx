import React from 'react';
import { type Driver } from '../../../../../data/mockDashboardData';
import DataTable, { type DataTableApi } from '../../../../../components/common/DataTable';
import { ClearAllButton, FilterButton } from '../../../../../components/common/FilterDropdown';
import { DriverAdvancedFilters } from '../../filters/AdvancedFilters';
import { DriverCardGrid } from '../../components/DriverCardGrid';
import { DateRangePicker } from '../../../orders/components/DateRangePicker';
import type { DriverInactivityValue, DriverTicketValue } from '../helpers';
import { canDo } from '../../../layout/permissions';

interface DriversTableSectionProps {
  filteredDrivers: Driver[];
  driverColumns: any;
  driverStatuses: Record<string, Driver['status']>;
  selectedDriverIds: string[];
  setSelectedDriverIds: (ids: string[]) => void;
  driverTableApiRef: React.MutableRefObject<DataTableApi | null>;
  isLoading: boolean;
  onSearchChange?: (value: string) => void;
  viewMode: 'table' | 'cards';
  trashView: 'active' | 'only';
  trashTotal: number;
  showFilters: boolean;
  setShowFilters: React.Dispatch<React.SetStateAction<boolean>>;
  activeFilterCount: number;
  selectedStatus: Driver['status'][];
  ratingFilter: ('4.5+' | '4+' | 'below4')[];
  activeOrdersFilter: ('has_orders' | 'no_orders')[];
  ticketFilter: DriverTicketValue[];
  inactiveFilter: DriverInactivityValue[];
  statusFilters: { value: string; label: string; count: number; dotColor: string }[];
  onStatusChange: React.Dispatch<React.SetStateAction<Driver['status'][]>>;
  onRatingChange: React.Dispatch<React.SetStateAction<('4.5+' | '4+' | 'below4')[]>>;
  onActiveOrdersChange: React.Dispatch<React.SetStateAction<('has_orders' | 'no_orders')[]>>;
  onTicketChange: React.Dispatch<React.SetStateAction<DriverTicketValue[]>>;
  onInactiveChange: React.Dispatch<React.SetStateAction<DriverInactivityValue[]>>;
  dateFrom: string;
  dateTo: string;
  setDateFrom: (v: string) => void;
  setDateTo: (v: string) => void;
  clearDriverFilters: () => void;
  clearDriverSelection: () => void;
  navigate: (path: string, opts?: any) => void;
  hiddenCardFields: Set<string>;
  toggleDriverSelection: (id: string) => void;
  performDriverAction: (action: 'assign' | 'message' | 'block' | 'unblock' | 'call', ids: string[]) => void;
  /** Queues the confirm-gated "move to trash" for a single driver (row kebab
   *  + card kebab Delete). The owner shows the dialog and runs the mutation. */
  requestDeleteDriver: (d: Driver) => void;
  setDriverToRestore: (d: Driver) => void;
  setDriverToForceDelete: (d: Driver) => void;
}

export const DriversTableSection: React.FC<DriversTableSectionProps> = (props) => {
  const {
    filteredDrivers, driverColumns, driverStatuses, setSelectedDriverIds, driverTableApiRef,
    isLoading, viewMode, trashView, trashTotal, showFilters, setShowFilters, activeFilterCount,
    selectedStatus, ratingFilter, activeOrdersFilter, ticketFilter, inactiveFilter, statusFilters,
    onStatusChange, onRatingChange, onActiveOrdersChange, onTicketChange, onInactiveChange,
    dateFrom, dateTo, setDateFrom, setDateTo, clearDriverFilters, clearDriverSelection, navigate,
    hiddenCardFields, toggleDriverSelection, performDriverAction, requestDeleteDriver,
    setDriverToRestore, setDriverToForceDelete, selectedDriverIds,
  } = props;

  return (
    <DataTable<Driver>
      rows={filteredDrivers} columns={driverColumns} rowIdField="id" density="comfortable" pagination paginationPageSize={10} paginationPageSizeOptions={[10, 25, 50, 100]}
      rowSelection="multiple" selectedRowIds={selectedDriverIds} onSelectionChanged={(rows) => setSelectedDriverIds(rows.map(r => r.id))}
      onGridReady={(api) => { driverTableApiRef.current = api; }}
      onSearchChange={props.onSearchChange}
      loading={isLoading}
      searchPlaceholder="Search…" showColumnToggle enableCsvExport csvFileName="drivers-export" noRowsMessage="No drivers found"
      filterPanel={showFilters ? <DriverAdvancedFilters selectedStatus={selectedStatus} ratingFilter={ratingFilter} activeOrdersFilter={activeOrdersFilter} ticketFilter={ticketFilter} inactiveFilter={inactiveFilter} statusFilters={statusFilters} onStatusChange={onStatusChange} onRatingChange={onRatingChange} onActiveOrdersChange={onActiveOrdersChange} onTicketChange={onTicketChange} onInactiveChange={onInactiveChange} /> : undefined}
      toolbarCenter={
        <div className="flex items-center gap-2">
          <DateRangePicker
            dateFrom={dateFrom}
            dateTo={dateTo}
            onApply={(from, to) => { setDateFrom(from); setDateTo(to); }}
          />
          {showFilters && (
            <ClearAllButton
              count={activeFilterCount}
              onClear={clearDriverFilters}
            />
          )}
        </div>
      }
      toolbarStart={
        trashView === 'only' ? (
          <div className="inline-flex items-center gap-2">
            <span className="text-[14px] font-semibold text-gray-900">Trash</span>
            <button
              type="button"
              onClick={() => navigate('/dashboard/drivers')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:text-gray-900"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Back to active
            </button>
          </div>
        ) : (
          <FilterButton showFilters={showFilters} onToggle={() => setShowFilters(v => !v)} activeCount={activeFilterCount} />
        )
      }
      kebabItems={[{
        label: trashView === 'only' ? 'Back to active' : 'Trash',
        count: trashTotal,
        icon: <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" /></svg>,
        onClick: () => { clearDriverSelection(); navigate(trashView === 'only' ? '/dashboard/drivers' : '/dashboard/drivers/trash'); },
      }]}
      bodyReplacement={viewMode === 'cards' ? (
        <DriverCardGrid
          drivers={filteredDrivers}
          driverStatuses={driverStatuses}
          selectedDriverIds={selectedDriverIds}
          hiddenFields={hiddenCardFields}
          onSelectDriver={(d) => navigate(`/dashboard/drivers/${d.id}`)}
          onToggleSelection={toggleDriverSelection}
          onAction={performDriverAction}
          onViewDetails={(d) => navigate(`/dashboard/drivers/${d.id}`)}
          onEdit={canDo('editDriver') ? (d) => navigate(`/dashboard/drivers/${d.id}/edit`) : undefined}
          onDelete={canDo('archiveDriver') ? requestDeleteDriver : undefined}
        />
      ) : undefined}
      actions={trashView === 'only' ? (!canDo('archiveDriver') ? [] : [
        { label: 'Restore', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>, onClick: (d) => setDriverToRestore(d) },
        { label: 'Delete forever', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" /></svg>, variant: 'danger', onClick: (d) => setDriverToForceDelete(d) },
      ]) : [
        { label: 'View details', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>, onClick: (d) => navigate(`/dashboard/drivers/${d.id}`) },
        { label: 'Edit', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>, onClick: (d) => navigate(`/dashboard/drivers/${d.id}/edit`), hidden: () => !canDo('editDriver') },
        { label: 'Assign order', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>, onClick: (d) => performDriverAction('assign', [d.id]), hidden: () => !canDo('dispatchOrder') },
        { label: 'Delete', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" /></svg>, variant: 'danger', onClick: (d) => requestDeleteDriver(d), hidden: () => !canDo('archiveDriver') },
      ]}
    />
  );
};
