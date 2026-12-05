import React from 'react';
import { useNavigate } from 'react-router-dom';
import DataTable, { type DataTableApi } from '../../../../../components/common/DataTable';
import { ClearAllButton } from '../../../../../components/common/FilterDropdown';
import { type Customer } from '../../../../../data/mockDashboardData';
import { AdvancedFilterPanel, FilterButton, type VerifiedFilter } from '../../filters/AdvancedFilters';
import { CustomerCardGrid } from '../../components/CustomerCardGrid';
import { DateRangePicker } from '../../../orders/components/DateRangePicker';
import { CUSTOMER_FILTERS_STORAGE_KEY } from '../helpers';
import { canDo } from '../../../layout/permissions';

interface CustomersDataTableProps {
  filteredCustomers: Customer[];
  columns: any;
  isLoadingList: boolean;
  selectedIds: Set<string>;
  setSelectedIds: (ids: Set<string>) => void;
  tableApiRef: React.MutableRefObject<DataTableApi | null>;
  searchDebounceRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  setSearchQuery: (v: string) => void;
  showFilters: boolean;
  setShowFilters: (v: boolean) => void;
  selectedType: Customer['type'][];
  setSelectedType: (v: Customer['type'][]) => void;
  selectedStatus: Customer['status'][];
  setSelectedStatus: (v: Customer['status'][]) => void;
  verifiedFilter: VerifiedFilter;
  setVerifiedFilter: (v: VerifiedFilter) => void;
  statusFilters: { value: string; label: string; count: number; dotColor: string }[];
  totalCustomers: number;
  activeCount: number;
  inactiveCount: number;
  blockedCount: number;
  dateFrom: string;
  dateTo: string;
  setDateFrom: (v: string) => void;
  setDateTo: (v: string) => void;
  trashView: 'active' | 'only';
  viewMode: 'list' | 'card';
  toggleSelect: (id: string) => void;
  handlePlaceOrderFor: (c: Customer) => void;
  setCustomerToDelete: (c: Customer | null) => void;
  setCustomerToRestore: (c: Customer | null) => void;
  setCustomerToForceDelete: (c: Customer | null) => void;
}

export const CustomersDataTable: React.FC<CustomersDataTableProps> = (props) => {
  const navigate = useNavigate();
  const {
    filteredCustomers, columns, isLoadingList, setSelectedIds, tableApiRef,
    searchDebounceRef, setSearchQuery,
    showFilters, setShowFilters,
    selectedType, setSelectedType,
    selectedStatus, setSelectedStatus,
    verifiedFilter, setVerifiedFilter,
    statusFilters, totalCustomers, activeCount, inactiveCount, blockedCount,
    dateFrom, dateTo, setDateFrom, setDateTo,
    trashView, viewMode,
    selectedIds, toggleSelect, handlePlaceOrderFor,
    setCustomerToDelete, setCustomerToRestore, setCustomerToForceDelete,
  } = props;

  return (
    <DataTable<Customer>
      rows={filteredCustomers}
      columns={columns}
      rowIdField="id"
      density="comfortable"
      // No built-in pager: the list is server-paginated and the page/per-page
      // controls live in the external <TablePagination> strip below the
      // table. DataTable defaults `pagination` to true, so we MUST turn it off
      // explicitly — leaving it on renders a second pager (10/page over the
      // already-server-paginated rows), which read as "33 total but only 25
      // shown" with two stacked, independently-driven pagination controls.
      pagination={false}
      rowSelection="multiple"
      selectedRowIds={Array.from(selectedIds)}
      onSelectionChanged={(rows) => setSelectedIds(new Set(rows.map(r => r.id)))}
      onGridReady={(api) => { tableApiRef.current = api; }}
      loading={isLoadingList}
      searchPlaceholder="Search…"
      onSearchChange={(value) => {
        // debounce server-side search
        if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
        searchDebounceRef.current = setTimeout(() => setSearchQuery(value), 300);
      }}
      showColumnToggle
      enableCsvExport
      csvFileName="customers-export"
      noRowsMessage="No customers found"
      noVisibleColumnsMessage="No columns selected"
      filterPanel={showFilters ? (
        <AdvancedFilterPanel
          selectedType={selectedType}
          setSelectedType={setSelectedType}
          selectedStatus={selectedStatus}
          setSelectedStatus={setSelectedStatus}
          verifiedFilter={verifiedFilter}
          setVerifiedFilter={setVerifiedFilter}
          statusFilters={statusFilters}
          totalCustomers={totalCustomers}
          activeCount={activeCount}
          inactiveCount={inactiveCount}
          blockedCount={blockedCount}
        />
      ) : undefined}
      toolbarCenter={
        <div className="flex items-center gap-2">
          <DateRangePicker
            dateFrom={dateFrom}
            dateTo={dateTo}
            onApply={(from, to) => { setDateFrom(from); setDateTo(to); }}
          />
          {showFilters && (
            <ClearAllButton
              count={[selectedType.length > 0, selectedStatus.length > 0, verifiedFilter !== 'all', !!dateFrom, !!dateTo].filter(Boolean).length}
              onClear={() => {
                setSelectedType([]);
                setSelectedStatus([]);
                setVerifiedFilter('all');
                setDateFrom('');
                setDateTo('');
                try { window.localStorage.removeItem(CUSTOMER_FILTERS_STORAGE_KEY); } catch { /* ignore */ }
              }}
            />
          )}
        </div>
      }
      toolbarStart={
        trashView === 'only' ? (
          // Always-visible "Back to active" button while inside the
          // Trash view — the kebab still has the same item but the
          // primary affordance for getting out of Trash should not be
          // hidden behind a menu.
          <div className="inline-flex items-center gap-2">
            <span className="text-[14px] font-semibold text-gray-900">Trash</span>
            <button
              type="button"
              onClick={() => navigate('/dashboard/customers')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:text-gray-900"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Back to active
            </button>
          </div>
        ) : (
          <FilterButton
            showFilters={showFilters}
            setShowFilters={setShowFilters}
            selectedType={selectedType}
            selectedStatus={selectedStatus}
          />
        )
      }
      kebabItems={[{
        label: trashView === 'only' ? 'Back to active' : 'Trash',
        icon: <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" /></svg>,
        onClick: () => navigate(trashView === 'only' ? '/dashboard/customers' : '/dashboard/customers/trash'),
      }]}
      bodyReplacement={viewMode === 'card' ? (
        <CustomerCardGrid
          filteredCustomers={filteredCustomers}
          selectedIds={selectedIds}
          toggleSelect={toggleSelect}
          onView={(customer) => navigate(`/dashboard/customers/${customer.id}`)}
          onPlaceOrder={handlePlaceOrderFor}
          onEdit={canDo('editCustomer') ? (customer) => navigate(`/dashboard/customers/${customer.id}/edit`) : undefined}
          onDelete={canDo('archiveCustomer') ? (customer) => setCustomerToDelete(customer) : undefined}
        />
      ) : undefined}
      actions={trashView === 'only' ? (!canDo('archiveCustomer') ? [] : [
        { label: 'Restore', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>, onClick: (c) => setCustomerToRestore(c) },
        { label: 'Delete forever', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" /></svg>, variant: 'danger', onClick: (c) => setCustomerToForceDelete(c) },
      ]) : [
        { label: 'View details', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>, onClick: (c) => navigate(`/dashboard/customers/${c.id}`) },
        { label: 'Edit', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>, onClick: (c) => navigate(`/dashboard/customers/${c.id}/edit`), hidden: () => !canDo('editCustomer') },
        { label: 'Delete', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" /></svg>, variant: 'danger', onClick: (c) => setCustomerToDelete(c), hidden: () => !canDo('archiveCustomer') },
      ]}
    />
  );
};
