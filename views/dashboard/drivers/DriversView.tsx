import { canDo, usePermissionsVersion } from '../layout/permissions';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { type Driver } from '../../../data/mockDashboardData';
import { type DataTableApi } from '../../../components/common/DataTable';
import {
  clampDriverSharePercent,
  DEFAULT_DRIVER_SHARE_PERCENT,
  fetchDispatchSettings,
  updateDispatchSettings,
} from '../../../services/drivers';

import { getStatusColor, getVehicleIcon } from './components/DriverHelpers';
import { isDriverOnline } from '../../../services/driverStatus';
import { formatMoney } from '../../../utils/money';
import { useMerchantBrand } from '../../../services/merchantBrand';
import { getDriverColumns } from './components/DriverColumns';
import { AddDriverModal } from './dialogs/AddDriverModal';
import { AssignmentRulesModal } from './dialogs/AssignmentRulesModal';
import { DriverBulkActionsBar } from './filters/BulkActionsBar';
import { readSavedDriverFilters, DRIVER_FILTERS_STORAGE_KEY, type DriverInactivityValue, type DriverTicketValue } from './main/helpers';
import { useDriversData } from './main/useDriversData';
import { useActiveBranch } from '../../../components/common/ActiveBranchProvider';
import { useDriverFiltersPersistence } from './main/useDriverFilters';
import { useDriverActions } from './main/useDriverActions';
import { DriversStatsCards } from './main/components/DriversStatsCards';
import { DriversActionBar } from './main/components/DriversActionBar';
import { DriversTableSection } from './main/components/DriversTableSection';
import { DriversConfirmDialogs, type PendingDriverAction } from './main/components/DriversConfirmDialogs';
import { DriversToast } from './main/components/DriversToast';

const DRIVER_CARD_VIEW_STORAGE_KEY = 'routeit-driver-card-view';

const DriversView: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  // Re-render on a permissions refresh; write controls follow the role.
  usePermissionsVersion();
  const canManageAutoDispatch = canDo('manageAutoDispatch');
  const [listRefreshKey, setListRefreshKey] = useState(0);
  const [driverToRestore, setDriverToRestore] = useState<Driver | null>(null);
  const [driverToForceDelete, setDriverToForceDelete] = useState<Driver | null>(null);
  // Destructive / status-changing actions queue here and fire only after the
  // merchant confirms in the shared dialog (DriversConfirmDialogs).
  const [pendingAction, setPendingAction] = useState<PendingDriverAction | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isForceDeleting, setIsForceDeleting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  // Hydrate filter slice once so initial state reflects what the merchant
  // had selected when they last visited this page. All subsequent writes
  // are debounced in the persistence effect below.
  const initialDriverFilters = useMemo(() => readSavedDriverFilters(), []);
  const [selectedStatus, setSelectedStatus] = useState<Driver['status'][]>(initialDriverFilters.selectedStatus);
  const [showAssignmentRules, setShowAssignmentRules] = useState(false);
  const [showAddDriver, setShowAddDriver] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  // Default the list to newest-first so a just-added driver always lands at the
  // top and survives any refetch (branch switch, filter change, reload). The
  // optimistic prepend on create then matches the server order instead of the
  // driver dropping back into its alphabetical slot ("newly created driver not
  // showing, I have to find it"). The backend whitelists `created_at`.
  const [sortBy] = useState<'newest' | 'name' | 'rating' | 'deliveries' | 'earnings'>('newest');
  const [sortDir] = useState<'asc' | 'desc'>('desc');
  const [assignmentRules, setAssignmentRules] = useState({ autoAssignNearest: true, prioritizeHighestRated: false, roundRobin: false, respectZoneRestrictions: true, requireDeliveryCode: false });
  // The driver's cut of the delivery fee lives in the same dispatch_settings
  // bucket, but is held apart from the four booleans above so the boolean-only
  // shape `useDriverActions` types its setter against stays intact.
  const [driverSharePercent, setDriverSharePercent] = useState(DEFAULT_DRIVER_SHARE_PERCENT);
  const [ratingFilter, setRatingFilter] = useState<('4.5+' | '4+' | 'below4')[]>(initialDriverFilters.ratingFilter);
  const [activeOrdersFilter, setActiveOrdersFilter] = useState<('has_orders' | 'no_orders')[]>(initialDriverFilters.activeOrdersFilter);
  const [ticketFilter, setTicketFilter] = useState<DriverTicketValue[]>(initialDriverFilters.ticketFilter);
  const [inactiveFilter, setInactiveFilter] = useState<DriverInactivityValue[]>(initialDriverFilters.inactiveFilter);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedDriverIds, setSelectedDriverIds] = useState<string[]>([]);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  // Trash view is driven by the URL (/dashboard/drivers vs
  // /dashboard/drivers/trash) so the topbar page title and the
  // browser back-button stay coherent. The kebab menu navigates rather
  // than toggling local state - sidebar nav stays highlighted on
  // "Drivers" in both views because the merchant Sidebar uses a
  // prefix match for active items.
  const trashView: 'active' | 'only' = location.pathname.endsWith('/trash') ? 'only' : 'active';
  const [cardSearch, setCardSearch] = useState('');
  const [showCardCustomize, setShowCardCustomize] = useState(false);
  const [hiddenCardFields] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set();
    try {
      const raw = window.localStorage.getItem(`${DRIVER_CARD_VIEW_STORAGE_KEY}:${window.location.pathname}`);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return new Set(Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []);
    } catch {
      return new Set();
    }
  });
  const [dateFrom, setDateFrom] = useState(initialDriverFilters.dateFrom);
  const [dateTo, setDateTo] = useState(initialDriverFilters.dateTo);
  const [isSubmittingDriver, setIsSubmittingDriver] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const cardCustomizeRef = React.useRef<HTMLDivElement>(null);
  const driverTableApiRef = React.useRef<DataTableApi | null>(null);

  /* ---------- map UI sortBy → API sort_by ---------- */
  const apiSortBy = useMemo(() => {
    switch (sortBy) {
      case 'newest': return 'created_at';
      case 'rating': return 'rating';
      case 'deliveries': return 'completed_deliveries';
      case 'earnings': return 'earnings_today';
      default: return 'name';
    }
  }, [sortBy]);

  const effectiveSearch = (viewMode === 'cards' ? cardSearch : searchQuery).trim();

  // Active branch - the topbar switcher filters the driver list to that branch.
  const { activeLocationId } = useActiveBranch();

  const {
    drivers,
    setDrivers,
    stats,
    trashTotal,
    isLoading,
    loadError,
    loadStats,
  } = useDriversData({ apiSortBy, sortDir, selectedStatus, effectiveSearch, viewMode, trashView, listRefreshKey, locationId: activeLocationId });

  /* ---------- load dispatch settings ---------- */
  useEffect(() => {
    fetchDispatchSettings()
      .then(({ dispatch_settings }) => {
        setAssignmentRules({
          autoAssignNearest: dispatch_settings.auto_assign_nearest,
          prioritizeHighestRated: dispatch_settings.prioritize_highest_rated,
          roundRobin: dispatch_settings.round_robin,
          respectZoneRestrictions: dispatch_settings.respect_zone_restrictions,
          requireDeliveryCode: Boolean(dispatch_settings.require_delivery_code),
        });
        // Older API builds omit the share — keep the platform default rather
        // than telling the merchant their drivers are paid 0%.
        setDriverSharePercent(clampDriverSharePercent(dispatch_settings.driver_share_percent ?? DEFAULT_DRIVER_SHARE_PERCENT));
      })
      .catch((err) => console.error('Failed to load dispatch settings', err));
  }, []);

  /* ---------- Derived data ----------
   * Server filters by status/search/trash. We keep client-side rating,
   * active-orders, tickets, inactivity, and date-range filters since the
   * API doesn't support those yet.
   */
  const filteredDrivers = useMemo(() => {
    const now = Date.now();
    const DAY = 24 * 60 * 60 * 1000;
    const inactivityThresholdMs: Record<DriverInactivityValue, number> = {
      '1week': 7 * DAY,
      '1month': 30 * DAY,
      '3month': 90 * DAY,
      '6month': 180 * DAY,
    };
    return drivers.filter(d => {
      const matchesRating =
        ratingFilter.length === 0 ||
        (ratingFilter.includes('4.5+') && d.rating >= 4.5) ||
        (ratingFilter.includes('4+') && d.rating >= 4.0) ||
        (ratingFilter.includes('below4') && d.rating < 4.0);
      const matchesOrders =
        activeOrdersFilter.length === 0 ||
        (activeOrdersFilter.includes('has_orders') && d.activeOrders > 0) ||
        (activeOrdersFilter.includes('no_orders') && d.activeOrders === 0);
      const matchesTickets =
        ticketFilter.length === 0 ||
        (ticketFilter.includes('has_tickets') && d.unresolvedTickets > 0) ||
        (ticketFilter.includes('no_tickets') && d.unresolvedTickets === 0);
      // Multi-select OR: any selected threshold satisfied → match. With nested
      // ranges (1w ⊇ 1mo ⊇ 3mo ⊇ 6mo) the loosest selected threshold wins.
      const inactivityMs = now - d.lastActiveDate.getTime();
      const matchesInactive =
        inactiveFilter.length === 0 ||
        inactiveFilter.some(v => inactivityMs >= inactivityThresholdMs[v]);
      const matchesDateFrom = !dateFrom || d.joinedDate >= new Date(dateFrom + 'T00:00:00');
      const matchesDateTo = !dateTo || d.joinedDate <= new Date(dateTo + 'T23:59:59');
      return matchesRating && matchesOrders && matchesTickets && matchesInactive && matchesDateFrom && matchesDateTo;
    });
  }, [drivers, ratingFilter, activeOrdersFilter, ticketFilter, inactiveFilter, dateFrom, dateTo]);

  const driverStatuses = useMemo(
    () => Object.fromEntries(drivers.map(d => [d.id, d.status])) as Record<string, Driver['status']>,
    [drivers]
  );
  /* Stats prefer server global; fallback to page-level while loading. */
  // `stats.online` already folds the legacy 'available' spelling in; the
  // page-level fallback must do the same so the chip never shows 0 while a
  // driver in the list reads "Online".
  const onlineCount = stats?.online ?? drivers.filter(d => isDriverOnline(d.status)).length;
  const busyCount = stats?.busy ?? drivers.filter(d => d.status === 'busy').length;
  const offlineCount = stats?.offline ?? drivers.filter(d => d.status === 'offline').length;
  const idleCount = stats?.idle ?? drivers.filter(d => d.status === 'idle').length;
  const totalDrivers = stats?.total ?? drivers.length;
  // Unrated drivers (rating 0) are not zeros — leave them out of the average.
  // When the loaded list is the whole roster compute it here; otherwise fall
  // back to the server figure, and show "—" when nobody is rated.
  const ratedDrivers = drivers.filter(d => d.rating > 0);
  const rosterComplete = drivers.length > 0 && drivers.length >= (stats?.total ?? 0);
  const serverAvg = stats?.avg_rating && stats.avg_rating > 0 ? stats.avg_rating : null;
  const avgRating: number | null = rosterComplete || !serverAvg
    ? (ratedDrivers.length ? ratedDrivers.reduce((s, d) => s + d.rating, 0) / ratedDrivers.length : null)
    : serverAvg;
  const totalEarnings = stats?.today_earnings ?? drivers.reduce((s, d) => s + d.earnings.today, 0);

  const {
    handleCreateDriver,
    performDriverAction,
    updateSingleDriverStatus,
    clearDriverSelection,
    moveDriversToTrash,
    handleConfirmRestore,
    handleConfirmForceDelete,
    bulkForceDeleteDrivers,
    toggleAutoDispatch,
  } = useDriverActions({
    drivers, setDrivers, loadStats, navigate,
    setActionFeedback, setShowAddDriver, setIsSubmittingDriver, setAddError,
    setListRefreshKey, setIsRestoring, setIsForceDeleting,
    setDriverToRestore, setDriverToForceDelete, driverToRestore, driverToForceDelete,
    setAssignmentRules, setSelectedDriverIds, driverTableApiRef,
  });

  const toggleDriverSelection = (driverId: string) => setSelectedDriverIds(prev => prev.includes(driverId) ? prev.filter(id => id !== driverId) : [...prev, driverId]);

  /* ---------- confirm-gated actions ----------
   * Controls queue a PendingDriverAction instead of firing the mutation;
   * the shared dialog confirms, then the original handler runs unchanged.
   * Assign/message/call pass through without a prompt. */
  const requestDriverAction = useCallback((action: 'assign' | 'message' | 'block' | 'unblock' | 'call', ids: string[]) => {
    if (action === 'block' || action === 'unblock') {
      if (ids.length === 0) return;
      const single = ids.length === 1 ? drivers.find(d => d.id === ids[0]) : undefined;
      setPendingAction({ kind: action, ids, name: single?.name });
      return;
    }
    void performDriverAction(action, ids);
  }, [drivers, performDriverAction]);

  const requestStatusChange = useCallback((driverId: string, status: Driver['status']) => {
    const target = drivers.find(d => d.id === driverId);
    if (!target || target.status === status) return;
    setPendingAction({ kind: 'status', driverId, driverName: target.name, status });
  }, [drivers]);

  const handleConfirmPending = useCallback(() => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    switch (action.kind) {
      case 'trash': void moveDriversToTrash(action.ids); break;
      case 'force-delete': void bulkForceDeleteDrivers(action.ids); break;
      case 'block': void performDriverAction('block', action.ids); break;
      case 'unblock': void performDriverAction('unblock', action.ids); break;
      case 'status': void updateSingleDriverStatus(action.driverId, action.status); break;
      case 'auto-dispatch': toggleAutoDispatch(); break;
    }
  }, [pendingAction, moveDriversToTrash, bulkForceDeleteDrivers, performDriverAction, updateSingleDriverStatus, toggleAutoDispatch]);

  useDriverFiltersPersistence({ selectedStatus, ratingFilter, activeOrdersFilter, ticketFilter, inactiveFilter, dateFrom, dateTo });

  useEffect(() => {
    if ((location.state as any)?.openAddDriver) { setShowAddDriver(true); window.history.replaceState({}, ''); }
  }, [location.state]);
  // `/dashboard/drivers?action=add` (the Getting started checklist) opens the
  // Add driver dialog; the parameter is dropped so a refresh does not reopen it.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('action') === 'add' && canDo('createDriver')) {
      setShowAddDriver(true);
      navigate('/dashboard/drivers', { replace: true });
    }
  }, [location.search, navigate]);
  useEffect(() => {
    if (!showCardCustomize) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (cardCustomizeRef.current && !cardCustomizeRef.current.contains(event.target as Node)) {
        setShowCardCustomize(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showCardCustomize]);

  const merchantBrand = useMerchantBrand();
  const driverColumns = useMemo(() => getDriverColumns({ driverStatuses, getVehicleIcon, getStatusColor, formatCurrency: (n: number) => formatMoney(n, merchantBrand.currency), onStatusChange: requestStatusChange }), [driverStatuses, merchantBrand.currency, requestStatusChange]);

  const statusFilters = [
    { value: 'all', label: 'All', count: totalDrivers, dotColor: '' },
    { value: 'online', label: 'Online', count: onlineCount, dotColor: 'bg-emerald-500' },
    { value: 'busy', label: 'Busy', count: busyCount, dotColor: 'bg-amber-500' },
    { value: 'idle', label: 'Idle', count: idleCount, dotColor: 'bg-orange-400' },
    { value: 'offline', label: 'Offline', count: offlineCount, dotColor: 'bg-gray-400' },
  ];

  useEffect(() => { if (!actionFeedback) return; const t = setTimeout(() => setActionFeedback(null), 2500); return () => clearTimeout(t); }, [actionFeedback]);
  const activeFilterCount = [selectedStatus.length > 0, ratingFilter.length > 0, activeOrdersFilter.length > 0, ticketFilter.length > 0, inactiveFilter.length > 0, !!dateFrom || !!dateTo].filter(Boolean).length;
  const clearDriverFilters = useCallback(() => {
    setSelectedStatus([]);
    setRatingFilter([]);
    setActiveOrdersFilter([]);
    setTicketFilter([]);
    setInactiveFilter([]);
    setDateFrom('');
    setDateTo('');
    try { window.localStorage.removeItem(DRIVER_FILTERS_STORAGE_KEY); } catch { /* ignore */ }
  }, []);

  return (
    <div className="dashboard-page min-h-screen">
      <style>{`@keyframes modal-enter{0%{transform:scale(.95) translateY(10px);opacity:0}100%{transform:scale(1) translateY(0);opacity:1}}.animate-modal{animation:modal-enter .25s ease-out forwards}`}</style>

      {/* ===== Stats Cards ===== */}
      <DriversStatsCards
        totalDrivers={totalDrivers}
        onlineCount={onlineCount}
        idleCount={idleCount}
        busyCount={busyCount}
        avgRating={avgRating}
        totalEarnings={totalEarnings}
        currency={merchantBrand.currency}
        failed={!!loadError}
      />

      {/* ===== Action Buttons & View Toggle ===== */}
      <DriversActionBar
        autoAssignNearest={assignmentRules.autoAssignNearest}
        viewMode={viewMode}
        onAddDriver={canDo('createDriver') ? () => setShowAddDriver(true) : undefined}
        onToggleAutoDispatch={canManageAutoDispatch ? () => setPendingAction({ kind: 'auto-dispatch', enable: !assignmentRules.autoAssignNearest }) : undefined}
        onOpenRules={canManageAutoDispatch ? () => setShowAssignmentRules(true) : undefined}
        onSetViewMode={setViewMode}
      />

      {/* ===== Bulk Actions Bar ===== */}
      {selectedDriverIds.length > 0 && (
        <DriverBulkActionsBar
          count={selectedDriverIds.length}
          trashView={trashView === 'only'}
          onAssign={canDo('dispatchOrder') ? () => performDriverAction('assign', selectedDriverIds) : undefined}
          onMessage={() => performDriverAction('message', selectedDriverIds)}
          onBlock={canDo('reviewDriver') ? () => requestDriverAction('block', selectedDriverIds) : undefined}
          onDelete={!canDo('archiveDriver') ? undefined : () => setPendingAction(trashView === 'only'
            ? { kind: 'force-delete', ids: selectedDriverIds }
            : { kind: 'trash', ids: selectedDriverIds })}
          onClear={clearDriverSelection}
        />
      )}

      {/* ===== Load error (distinct from an empty roster) ===== */}
      {loadError ? (
        <div className="rounded-xl border border-rose-200 bg-white p-10 text-center dark:border-rose-500/30 dark:bg-slate-800">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-500/20">
            <svg className="h-5 w-5 text-rose-600 dark:text-rose-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-gray-900 dark:text-slate-100">Couldn't load drivers</p>
          <p className="mx-auto mt-1 max-w-sm text-xs text-gray-500 dark:text-slate-400">
            Something went wrong while loading your drivers. Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => setListRefreshKey(k => k + 1)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1d3a8f]"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992V4.356M4.985 19.644v-4.992h4.992M19.644 8.977a8.25 8.25 0 00-13.803-3.7L2.985 8.132m0 0V4.356m0 3.776h3.776M3.985 15.023a8.25 8.25 0 0013.803 3.7l2.856-2.855m0 0h-3.776m3.776 0v3.776" />
            </svg>
            Try again
          </button>
        </div>
      ) : (viewMode === 'table' || viewMode === 'cards') && (
        <DriversTableSection
          filteredDrivers={filteredDrivers}
          driverColumns={driverColumns}
          driverStatuses={driverStatuses}
          selectedDriverIds={selectedDriverIds}
          setSelectedDriverIds={setSelectedDriverIds}
          driverTableApiRef={driverTableApiRef}
          isLoading={isLoading}
          onSearchChange={(v) => (viewMode === 'cards' ? setCardSearch(v) : setSearchQuery(v))}
          viewMode={viewMode}
          trashView={trashView}
          trashTotal={trashTotal}
          showFilters={showFilters}
          setShowFilters={setShowFilters}
          activeFilterCount={activeFilterCount}
          selectedStatus={selectedStatus}
          ratingFilter={ratingFilter}
          activeOrdersFilter={activeOrdersFilter}
          ticketFilter={ticketFilter}
          inactiveFilter={inactiveFilter}
          statusFilters={statusFilters}
          onStatusChange={setSelectedStatus}
          onRatingChange={setRatingFilter}
          onActiveOrdersChange={setActiveOrdersFilter}
          onTicketChange={setTicketFilter}
          onInactiveChange={setInactiveFilter}
          dateFrom={dateFrom}
          dateTo={dateTo}
          setDateFrom={setDateFrom}
          setDateTo={setDateTo}
          clearDriverFilters={clearDriverFilters}
          clearDriverSelection={clearDriverSelection}
          navigate={navigate}
          hiddenCardFields={hiddenCardFields}
          toggleDriverSelection={toggleDriverSelection}
          performDriverAction={requestDriverAction}
          requestDeleteDriver={(d) => setPendingAction({ kind: 'trash', ids: [d.id], name: d.name })}
          setDriverToRestore={setDriverToRestore}
          setDriverToForceDelete={setDriverToForceDelete}
        />
      )}


      {/* ===== Modals ===== */}
      {showAddDriver && (
        <AddDriverModal
          onClose={() => { setShowAddDriver(false); setAddError(null); }}
          onAddDriver={handleCreateDriver}
          isSubmitting={isSubmittingDriver}
          submitError={addError}
        />
      )}
      {showAssignmentRules && <AssignmentRulesModal rules={{ ...assignmentRules, driverSharePercent }} onSave={(rules) => {
        const previousRules = assignmentRules;
        const previousShare = driverSharePercent;
        const nextShare = clampDriverSharePercent(rules.driverSharePercent ?? previousShare);
        const nextRequireCode = rules.requireDeliveryCode ?? previousRules.requireDeliveryCode;
        setAssignmentRules({ ...rules, requireDeliveryCode: nextRequireCode });
        setDriverSharePercent(nextShare);
        setShowAssignmentRules(false);
        updateDispatchSettings({
          auto_assign_nearest: rules.autoAssignNearest,
          prioritize_highest_rated: rules.prioritizeHighestRated,
          round_robin: rules.roundRobin,
          respect_zone_restrictions: rules.respectZoneRestrictions,
          driver_share_percent: nextShare,
          require_delivery_code: nextRequireCode,
        }).then(() => setActionFeedback('Assignment rules saved'))
          .catch((err) => {
            console.error('Failed to save dispatch settings', err);
            // Roll the optimistic write back — a rejected save (e.g. a 422 on
            // the share) must not leave the modal showing a rate the tenant
            // isn't actually on — and surface what the server objected to.
            setAssignmentRules(previousRules);
            setDriverSharePercent(previousShare);
            setActionFeedback(err instanceof Error ? err.message : 'Failed to save rules');
          });
      }} onClose={() => setShowAssignmentRules(false)} />}

      <DriversConfirmDialogs
        driverToRestore={driverToRestore}
        driverToForceDelete={driverToForceDelete}
        isRestoring={isRestoring}
        isForceDeleting={isForceDeleting}
        pendingAction={pendingAction}
        onCancelRestore={() => setDriverToRestore(null)}
        onConfirmRestore={handleConfirmRestore}
        onCancelForceDelete={() => setDriverToForceDelete(null)}
        onConfirmForceDelete={handleConfirmForceDelete}
        onCancelPending={() => setPendingAction(null)}
        onConfirmPending={handleConfirmPending}
      />

      {/* Toast */}
      <DriversToast message={actionFeedback} onDismiss={() => setActionFeedback(null)} />
    </div>
  );
};

export default DriversView;
