import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { type DataTableApi } from '../../../components/common/DataTable';
import { type Customer } from '../../../data/mockDashboardData';

import { useCustomerColumns, CUSTOMER_TYPE_META } from './components/CustomerColumns';
import { AddCustomerModal } from './dialogs/AddCustomerModal';
import { ImportCustomersModal } from './dialogs/ImportCustomersModal';
import { BulkActionsBar } from './filters/BulkActionsBar';

import {
  CUSTOMER_FILTERS_STORAGE_KEY,
  type CustomerFiltersSnapshot,
  readSavedCustomerFilters,
} from './main/helpers';
import { useCustomersData } from './main/useCustomersData';
import { useCustomerActions } from './main/useCustomerActions';
import { CustomerStatsCards } from './main/components/CustomerStatsCards';
import { CustomerActionsToolbar } from './main/components/CustomerActionsToolbar';
import TablePagination from '../../../components/common/TablePagination';
import { CustomerConfirmDialogs, type PendingInlineChange } from './main/components/CustomerConfirmDialogs';
import { CustomersDataTable } from './main/components/CustomersDataTable';
import { canDo, usePermissionsVersion } from '../layout/permissions';

const CustomersView: React.FC = () => {
  const navigate = useNavigate();
  // Re-render on a permissions refresh; write controls follow the role.
  usePermissionsVersion();
  const canEditCustomers = canDo('editCustomer');
  const canArchiveCustomers = canDo('archiveCustomer');

  /* ---------- state ---------- */
  // Hydrate filter slice once so initial state reflects what the merchant
  // had selected when they last visited this page. All subsequent writes
  // are debounced in the persistence effect below.
  const initialCustomerFilters = useMemo(() => readSavedCustomerFilters(), []);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<Customer['type'][]>(initialCustomerFilters.selectedType);
  const [selectedStatus, setSelectedStatus] = useState<Customer['status'][]>(initialCustomerFilters.selectedStatus);
  // Verification filter (issue #10) — server-side so 'Pending' isolates
  // unverified sign-ups across every page, not just the loaded one.
  const [verifiedFilter, setVerifiedFilter] = useState<'all' | 'verified' | 'pending'>('all');
  const [sortBy] = useState<'name' | 'orders' | 'spent' | 'recent' | 'joined'>('joined');
  const [sortDir] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = useState<'list' | 'card'>('list');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showAddModal, setShowAddModal] = useState(false);
  const [dateFrom, setDateFrom] = useState(initialCustomerFilters.dateFrom);
  const [dateTo, setDateTo] = useState(initialCustomerFilters.dateTo);
  // Trash view is driven by the URL (/dashboard/customers vs
  // /dashboard/customers/trash) so the topbar page title and the
  // browser back-button stay coherent. The kebab menu navigates rather
  // than toggling local state — sidebar nav stays highlighted on
  // "Customers" in both views because the merchant Sidebar uses a
  // prefix match for active items.
  const location = useLocation();
  const trashView: 'active' | 'only' = location.pathname.endsWith('/trash') ? 'only' : 'active';
  // `/dashboard/customers?action=add` (the setup guide) opens the Add customer
  // dialog; the parameter is dropped so a refresh does not reopen it.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('action') === 'add' && canDo('createCustomer')) {
      setShowAddModal(true);
      navigate('/dashboard/customers', { replace: true });
    }
  }, [location.search, navigate]);
  const [pageNumber, setPageNumber] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [showImportModal, setShowImportModal] = useState(false);
  const [listRefreshKey, setListRefreshKey] = useState(0);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tableApiRef = useRef<DataTableApi | null>(null);

  /* ---------- effective search (one search box drives both list & card) ---------- */
  const effectiveSearch = searchQuery.trim();

  /* ---------- data loading hook ---------- */
  const {
    allCustomers,
    setAllCustomers,
    isLoadingList,
    listError,
    paginationMeta,
    stats,
    loadStats,
    apiSortBy,
  } = useCustomersData({
    perPage,
    pageNumber,
    sortBy,
    sortDir,
    effectiveSearch,
    viewMode,
    selectedType,
    selectedStatus,
    verifiedFilter,
    trashView,
    listRefreshKey,
  });

  /* ---------- mutation handlers hook ---------- */
  const actions = useCustomerActions({
    loadStats,
    setAllCustomers,
    selectedIds,
    setSelectedIds,
    trashView,
  });

  /* ---------- inline pill confirmation ----------
   * Every list-pill edit — type, status and verification — parks in a confirm
   * step before handleInlineUpdate fires. Each one is recorded in the activity
   * log against the staff member who made it, so none of them should be
   * reachable by a single mis-click on a dense table. */
  const { handleInlineUpdate } = actions;
  const [pendingInlineChange, setPendingInlineChange] = useState<PendingInlineChange | null>(null);
  const requestInlineUpdate = useCallback(async (
    id: string,
    patch: { type?: Customer['type']; status?: Customer['status']; verified?: boolean },
  ): Promise<boolean> => {
    const row = allCustomers.find(c => c.id === id);
    if (row && patch.type !== undefined) {
      setPendingInlineChange({ kind: 'type', customer: row, type: patch.type });
      return true;
    }
    if (row && patch.status !== undefined) {
      setPendingInlineChange({ kind: 'status', customer: row, status: patch.status });
      return true;
    }
    if (row && patch.verified !== undefined) {
      setPendingInlineChange({ kind: 'verified', customer: row, verified: patch.verified });
      return true;
    }
    return handleInlineUpdate(id, patch);
  }, [allCustomers, handleInlineUpdate]);

  /* ---------- reset to page 1 when filters change ---------- */
  useEffect(() => {
    setPageNumber(1);
  }, [selectedType, selectedStatus, verifiedFilter, searchQuery, viewMode, trashView, perPage, apiSortBy, sortDir, dateFrom, dateTo]);

  /* ---------- persist filter selection (debounced ~500ms) ----------
   * Saves filter slice to localStorage so the merchant's choices stick
   * across navigation. Wrapped in try/catch — Safari Private mode and a
   * few enterprise browser lockdowns throw on setItem.
   */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const snapshot: CustomerFiltersSnapshot = { selectedType, selectedStatus, dateFrom, dateTo };
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(CUSTOMER_FILTERS_STORAGE_KEY, JSON.stringify(snapshot));
      } catch { /* ignore quota / private-mode errors */ }
    }, 500);
    return () => window.clearTimeout(id);
  }, [selectedType, selectedStatus, dateFrom, dateTo]);

  /* Customer edit lives on its own route (CustomerEditPage) and saves
   * directly through the API. CustomersView no longer needs a save handler
   * — the only mutation it owns is bulk delete + status toggles, which run
   * inline below. */

  /* Avatar / notification / note / address handlers used to live here as
   * shared callbacks for the inline detail modal. The detail and edit flows
   * now own their own state on dedicated routes (CustomerDetailPage /
   * CustomerEditPage), so they call the API directly. */

  /* ---------- derived data ----------
   * Server filters by single type/status/search. When the merchant selects
   * multiple type or status values the server param is dropped (see the
   * fetch above) and we narrow the loaded page client-side here, the same
   * way the orders table does. The joined-date range stays client-side
   * since the API doesn't expose it yet.
   */
  const filteredCustomers = useMemo(() => {
    return allCustomers.filter(c => {
      const matchesType = selectedType.length === 0 || selectedType.includes(c.type);
      const matchesStatus = selectedStatus.length === 0 || selectedStatus.includes(c.status);
      const matchesDateFrom = !dateFrom || c.joinedDate >= new Date(dateFrom + 'T00:00:00');
      const matchesDateTo = !dateTo || c.joinedDate <= new Date(dateTo + 'T23:59:59');
      return matchesType && matchesStatus && matchesDateFrom && matchesDateTo;
    });
  }, [allCustomers, selectedType, selectedStatus, dateFrom, dateTo]);

  /* A client-only narrowing filter is active when the server can't scope the
   * result set for us — multiple type/status values (the backend filters by a
   * single value, so those params are dropped) or a joined-date range (no API
   * param). In that case the server pagination total describes the unfiltered
   * page, not what's on screen, so we hide the pager and show a page-scoped
   * count note instead to avoid presenting the server total as the filtered
   * total. */
  const clientFilterActive =
    selectedType.length > 1 || selectedStatus.length > 1 || !!dateFrom || !!dateTo;

  /* ---------- handlers ---------- */
  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const clearSelection = useCallback(() => {
    tableApiRef.current?.deselectAll();
    setSelectedIds(new Set());
  }, []);

  const handlePlaceOrderFor = useCallback((customer: Customer) => {
    navigate('/dashboard/orders/create-advanced', {
      state: { customerId: customer.id, customerName: customer.name, customerEmail: customer.email, customerPhone: customer.phone },
    });
  }, [navigate]);

  /* ---------- stats (prefer server global, fallback to client page-level) ---------- */
  const pageTotal = allCustomers.length;
  const totalCustomers = stats?.total ?? pageTotal;
  const vipCount = stats?.vip ?? allCustomers.filter(c => c.type === 'vip').length;
  const regularCount = stats?.regular ?? allCustomers.filter(c => c.type === 'regular').length;
  const newCount = stats?.new ?? allCustomers.filter(c => c.type === 'new').length;
  const activeCount = stats?.active ?? allCustomers.filter(c => c.status === 'active').length;
  const inactiveCount = stats?.inactive ?? allCustomers.filter(c => c.status === 'inactive').length;
  const blockedCount = stats?.blocked ?? allCustomers.filter(c => c.status === 'blocked').length;
  const totalRevenue = stats?.total_revenue ?? allCustomers.reduce((s, c) => s + c.totalSpent, 0);
  // Reputation rating average — mirrors DriversView: prefer the server stat,
  // otherwise average the loaded customers' rating (each defaults to 5.0).
  // `customers.rating` defaults to 5.0 for a customer nobody has rated, so only
  // customers with at least one rating count — and "no ratings at all" is null
  // ("—"), never a flattering 5.0.
  const ratedCustomers = allCustomers.filter(c => c.ratingCount > 0);
  const clientRatingAvg = ratedCustomers.length
    ? ratedCustomers.reduce((s, c) => s + c.rating, 0) / ratedCustomers.length
    : null;
  const rosterComplete = allCustomers.length > 0 && allCustomers.length >= (stats?.total ?? 0);
  const overallRating: number | null = rosterComplete
    ? clientRatingAvg
    : ratedCustomers.length > 0 && stats?.avg_rating ? stats.avg_rating : clientRatingAvg;
  const newThisMonth = stats?.new_this_month ?? allCustomers.filter(c => {
    const now = new Date();
    return c.joinedDate.getMonth() === now.getMonth() && c.joinedDate.getFullYear() === now.getFullYear();
  }).length;

  const statusFilters = [
    { value: 'all', label: 'All', count: totalCustomers, dotColor: '' },
    { value: 'vip', label: CUSTOMER_TYPE_META.vip.label, count: vipCount, dotColor: CUSTOMER_TYPE_META.vip.dotColor },
    { value: 'regular', label: CUSTOMER_TYPE_META.regular.label, count: regularCount, dotColor: CUSTOMER_TYPE_META.regular.dotColor },
    { value: 'new', label: CUSTOMER_TYPE_META.new.label, count: newCount, dotColor: CUSTOMER_TYPE_META.new.dotColor },
  ];

  const columns = useCustomerColumns(canEditCustomers ? requestInlineUpdate : undefined);

  return (
    <div className="dashboard-page min-h-screen">
      <style>{`
        @keyframes slide-in { 0% { transform: translateX(100%); } 100% { transform: translateX(0); } }
        .animate-slide-in { animation: slide-in 0.3s ease-out forwards; }
      `}</style>

      {/* ===== Stats Cards ===== */}
      <CustomerStatsCards
        totalCustomers={totalCustomers}
        newThisMonth={newThisMonth}
        vipCount={vipCount}
        totalRevenue={totalRevenue}
        overallRating={overallRating}
        failed={!!listError}
      />

      {/* ===== Action Buttons & View Toggle ===== */}
      <CustomerActionsToolbar
        onAdd={canDo('createCustomer') ? () => setShowAddModal(true) : undefined}
        onImport={canDo('createCustomer') ? () => setShowImportModal(true) : undefined}
        viewMode={viewMode}
        setViewMode={setViewMode}
      />

      {/* ===== Bulk Actions Bar ===== */}
      <BulkActionsBar
        selectedCustomers={allCustomers.filter(c => selectedIds.has(c.id))}
        clearSelection={clearSelection}
        onDelete={canArchiveCustomers ? actions.handleBulkDelete : undefined}
        isDeleting={actions.isDeleting}
        deleteError={actions.bulkDeleteError}
        onClearDeleteError={actions.clearBulkDeleteError}
        onPlaceOrder={canDo('createOrder') ? handlePlaceOrderFor : undefined}
        onChangeType={canEditCustomers ? actions.handleBulkChangeType : undefined}
        trashView={trashView === 'only'}
      />

      {/* ===== List fetch error ===== */}
      {listError ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-10 text-center dark:border-red-500/30 dark:bg-red-500/10">
          <svg className="h-8 w-8 text-red-500" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <div>
            <p className="text-sm font-semibold text-red-700 dark:text-red-300">Couldn&apos;t load customers</p>
            <p className="mt-0.5 text-xs text-red-600/80 dark:text-red-300/70">{listError}</p>
          </div>
          <button
            type="button"
            onClick={() => setListRefreshKey(k => k + 1)}
            disabled={isLoadingList}
            className="rounded-lg border border-red-300 bg-white px-4 py-1.5 text-xs font-semibold text-red-700 shadow-sm transition-colors hover:bg-red-100 disabled:opacity-50 dark:border-red-500/40 dark:bg-transparent dark:text-red-200"
          >
            {isLoadingList ? 'Trying again…' : 'Try again'}
          </button>
        </div>
      ) : (
        <>
          {/* ===== Customer Table ===== */}
          {(viewMode === 'list' || viewMode === 'card') && (
            <CustomersDataTable
              filteredCustomers={filteredCustomers}
              columns={columns}
              isLoadingList={isLoadingList}
              selectedIds={selectedIds}
              setSelectedIds={setSelectedIds}
              tableApiRef={tableApiRef}
              searchDebounceRef={searchDebounceRef}
              setSearchQuery={setSearchQuery}
              showFilters={showFilters}
              setShowFilters={setShowFilters}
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
              dateFrom={dateFrom}
              dateTo={dateTo}
              setDateFrom={setDateFrom}
              setDateTo={setDateTo}
              trashView={trashView}
              viewMode={viewMode}
              toggleSelect={toggleSelect}
              handlePlaceOrderFor={handlePlaceOrderFor}
              setCustomerToDelete={actions.setCustomerToDelete}
              setCustomerToRestore={actions.setCustomerToRestore}
              setCustomerToForceDelete={actions.setCustomerToForceDelete}
            />
          )}

          {/* ===== Server pagination — hidden while a client-only filter is
                   active, since the server total no longer describes what's on
                   screen. A page-scoped count note stands in for it. Rendered
                   for BOTH view modes: card view shows the same server page as
                   the table, so without the strip anything past page 1 was
                   unreachable ("33 customers but only 25 show"). ===== */}
          {(
            clientFilterActive ? (
              <div className="mt-2 rounded-xl border border-gray-100 bg-white px-4 py-2.5 text-[11px] text-gray-500 shadow-sm">
                Showing <span className="font-semibold text-gray-900">{filteredCustomers.length}</span> of the loaded page. Multi-value type/status or date filters apply to the current page only.
              </div>
            ) : (
              // Shown even on a single page — the row count and the rows-per-page
              // control are useful regardless, and hiding the strip at
              // `last_page === 1` left small merchants with no way to raise the
              // page size before their list grew.
              paginationMeta && (
                <TablePagination
                  className="mt-2 rounded-xl border border-gray-100 bg-white shadow-sm"
                  currentPage={paginationMeta.current_page}
                  totalPages={paginationMeta.last_page}
                  pageSize={perPage}
                  totalRows={paginationMeta.total}
                  pageSizeLabel="Customers per page"
                  loading={isLoadingList}
                  onPageChange={setPageNumber}
                  onPageSizeChange={setPerPage}
                />
              )
            )
          )}
        </>
      )}

      {/* Customer detail / edit moved to dedicated routes:
          /dashboard/customers/:id and /dashboard/customers/:id/edit */}

      {/* ===== Add Customer Modal ===== */}
      <AddCustomerModal showAddModal={showAddModal} setShowAddModal={setShowAddModal} onCustomerCreated={actions.handleCustomerCreated} />

      {/* ===== Import CSV Modal ===== */}
      {showImportModal && (
        <ImportCustomersModal
          onClose={() => setShowImportModal(false)}
          onImported={(result) => {
            if (result.created > 0) {
              setPageNumber(1);
              setListRefreshKey(k => k + 1);
              loadStats();
            }
          }}
        />
      )}

      {/* ===== Confirm Dialogs ===== */}
      <CustomerConfirmDialogs
        customerToDelete={actions.customerToDelete}
        setCustomerToDelete={actions.setCustomerToDelete}
        isDeletingSingle={actions.isDeletingSingle}
        deleteSingleError={actions.deleteSingleError}
        onConfirmDeleteSingle={actions.handleConfirmDeleteSingle}
        customerToRestore={actions.customerToRestore}
        setCustomerToRestore={actions.setCustomerToRestore}
        isRestoring={actions.isRestoring}
        restoreError={actions.restoreError}
        onConfirmRestore={actions.handleConfirmRestore}
        customerToForceDelete={actions.customerToForceDelete}
        setCustomerToForceDelete={actions.setCustomerToForceDelete}
        isForceDeleting={actions.isForceDeleting}
        forceDeleteError={actions.forceDeleteError}
        onConfirmForceDelete={actions.handleConfirmForceDelete}
        pendingInlineChange={pendingInlineChange}
        onConfirmInlineChange={() => {
          if (pendingInlineChange) {
            const patch =
              pendingInlineChange.kind === 'type' ? { type: pendingInlineChange.type }
              : pendingInlineChange.kind === 'status' ? { status: pendingInlineChange.status }
              : { verified: pendingInlineChange.verified };
            void handleInlineUpdate(pendingInlineChange.customer.id, patch);
          }
          setPendingInlineChange(null);
        }}
        onCancelInlineChange={() => setPendingInlineChange(null)}
      />
    </div>
  );
};

export default CustomersView;
