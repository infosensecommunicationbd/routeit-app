import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslator } from '../../../../../services/i18n';
import { useSearchParams } from 'react-router-dom';
import type { Delivery } from '../../../../../data/mockDashboardData';
import { cancelDriverOrder, updateDriverOrderStatus, type DriverCancelReasonCode, type DriverOrder, type DriverOrderStatusExtras } from '../../../../../services/driverApp';
import { resolvePodPhotoUrl } from '../../../../../services/orders';
import { localYmd } from '../../../../../utils/date';
import ProofOfDeliveryModal from '../ProofOfDeliveryModal';
import DriverCancelOrderModal from '../DriverCancelOrderModal';
import DriverFailDeliveryModal from '../DriverFailDeliveryModal';
import { driverFailReasonLabel, type DriverFailReasonKey } from '../failReasons';

import type { StatusChip } from '../pane/types';
import { useDeliveriesPaneData } from '../pane/useDeliveriesPaneData';
import { useFilteredDeliveries } from '../pane/useFilteredDeliveries';
import { useMapData } from '../pane/useMapData';
import { openInMaps, toDelivery, driverOrderToRouteEtaOrder } from '../pane/helpers';
import { useOrderRouteEta, type RouteEtaDriver } from '../../../../../utils/useOrderRouteEta';
import { FALLBACK_DRIVER } from '../pane/constants';
import ReportIssueDialog from '../pane/components/ReportIssueDialog';
import StatusChipsBar from '../pane/components/StatusChipsBar';
import DeliveryFilters from '../pane/components/DeliveryFilters';
import DeliveryList from '../pane/components/DeliveryList';
import RouteSummary from '../pane/components/RouteSummary';
import MapPanel from '../pane/components/MapPanel';
import ReportIssueNotice from '../pane/components/ReportIssueNotice';
import DeliveryTable from '../table/DeliveryTable';
import { orderStatusBadge } from '../../../../../services/orderStatus';
import { driverStatusLabel } from '../statusLabels';

// Re-export for any external consumers that imported this earlier.
export { CURRENT_DRIVER_ID } from '../pane/constants';

const VIEW_TOGGLE_ICON_SPLIT = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <rect x="3" y="3" width="7.5" height="18" rx="1.5" strokeLinejoin="round" />
    <rect x="13.5" y="3" width="7.5" height="18" rx="1.5" strokeLinejoin="round" />
  </svg>
);

const VIEW_TOGGLE_ICON_TABLE = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path strokeLinecap="round" d="M3 9h18M3 15h18M9 3v18" />
  </svg>
);

const DriverDeliveriesPane: React.FC = () => {
  const { t } = useTranslator();
  const [viewMode, setViewMode] = useState<'split' | 'table'>('split');
  // Below `md` only one of the two panes shows at a time; the list is the
  // default. Ignored from `md` up, where both always show.
  const [mobilePane, setMobilePane] = useState<'list' | 'map'>('list');

  const {
    deliveries: baseDeliveries,
    setDeliveries,
    deliveriesLoading,
    liveError,
    reload,
    applyOrder,
    customerNamesById,
    driverOrdersById,
    merchantBrand,
    ownPosition,
    ownPositionIsLive,
    ownVehicleType,
    ownAvatarUrl,
  } = useDeliveriesPaneData();

  // Real per-order distance + ETA from the SAME hook the merchant Orders
  // table and dispatcher board use, so the driver sees the numbers the
  // merchant sees for the same order. The signed-in driver is the synthetic
  // 'self' entry the in_transit remaining-leg plan reads; their position is
  // rounded to ~110 m so GPS jitter doesn't re-fetch the route every tick.
  const routeOrders = useMemo(
    () => Object.values(driverOrdersById).map(driverOrderToRouteEtaOrder),
    [driverOrdersById],
  );
  const selfDriver = useMemo<RouteEtaDriver[]>(() => [{
    id: 'self',
    currentLat: ownPosition ? Math.round(ownPosition.lat * 1000) / 1000 : null,
    currentLng: ownPosition ? Math.round(ownPosition.lng * 1000) / 1000 : null,
    defaultLat: null,
    defaultLng: null,
  }], [ownPosition ? Math.round(ownPosition.lat * 1000) : null, ownPosition ? Math.round(ownPosition.lng * 1000) : null]);
  const routeInfoById = useOrderRouteEta(routeOrders, selfDriver);

  // Enriched list every consumer below reads: real distance/duration and a
  // live arrival instant for active runs; ended runs keep their real
  // delivered timestamp from the projection.
  const deliveries = useMemo<Delivery[]>(() => baseDeliveries.map((d) => {
    const info = routeInfoById[d.id];
    if (!info || !(info.distance > 0)) return d;
    const isEnded = d.status === 'delivered' || d.status === 'failed';
    return {
      ...d,
      distance: info.distance,
      distanceApproximate: info.approximate,
      duration: Math.round(info.eta),
      dropoff: isEnded ? d.dropoff : { ...d.dropoff, estimatedTime: new Date(Date.now() + info.eta * 60_000) },
    };
  }), [baseDeliveries, routeInfoById]);

  /** Delivery currently being marked complete via the POD modal. */
  const [podDelivery, setPodDelivery] = useState<Delivery | null>(null);

  /** Delivery pending the "Mark failed" confirmation. Failed is a terminal
   *  status (merchant + customer are notified), so it pauses on the shared
   *  reason dialog (DriverFailDeliveryModal); forward transitions stay one-tap. */
  const [pendingFailDelivery, setPendingFailDelivery] = useState<Delivery | null>(null);
  const [failReasonKey, setFailReasonKey] = useState<DriverFailReasonKey | null>(null);
  const [failNotes, setFailNotes] = useState('');

  /** Delivery the driver is reporting an issue for (opens the dialog). */
  const [reportIssueDelivery, setReportIssueDelivery] = useState<Delivery | null>(null);

  /** Cancel flow - opens DriverCancelOrderModal. Only wired for
   *  status === 'assigned' deliveries; the backend rejects cancels
   *  past that point so the button is hidden in the detail panel. */
  const [cancelDelivery, setCancelDelivery] = useState<Delivery | null>(null);
  const [cancelReasonCode, setCancelReasonCode] = useState<DriverCancelReasonCode | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelNotice, setCancelNotice] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);
  useEffect(() => {
    if (!cancelNotice) return;
    const t = setTimeout(() => setCancelNotice(null), 4000);
    return () => clearTimeout(t);
  }, [cancelNotice]);

  /** Brief success banner shown after a report-issue submission. Auto-clears
   *  after a few seconds - no global toast system exists in the driver app
   *  yet, so we render a small inline notice instead. */
  const [reportIssueNotice, setReportIssueNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!reportIssueNotice) return;
    const t = setTimeout(() => setReportIssueNotice(null), 4000);
    return () => clearTimeout(t);
  }, [reportIssueNotice]);

  const [searchParams, setSearchParams] = useSearchParams();
  const queryOrderId = searchParams.get('orderId') ?? '';

  // The pane loads live runs only (useDeliveriesPaneData fetches 'active'),
  // so 'all' here means "all my current work" — history lives on Order
  // history. No separate Active rollup chip: it always mirrored the sum of
  // the per-status chips and read as a duplicate.
  const [selectedStatus, setSelectedStatus] = useState<Delivery['status'] | 'all'>('all');
  const [selectedDelivery, setSelectedDelivery] = useState<Delivery | null>(null);

  /** When the layout's "View delivery" toast nav-pushes us with
   *  ?orderId=NN, find the matching projected Delivery and select it
   *  automatically. The toDelivery mapper prefixes the API row's id
   *  with "api-", so we match against that prefixed shape. Once
   *  consumed, strip the param so subsequent in-app navigation
   *  doesn't keep re-selecting the same delivery. */
  useEffect(() => {
    if (!queryOrderId || deliveries.length === 0) return;
    const target = deliveries.find((d) => d.id === `api-${queryOrderId}`);
    if (target) {
      setSelectedDelivery(target);
      const next = new URLSearchParams(searchParams);
      next.delete('orderId');
      setSearchParams(next, { replace: true });
    }
    // We deliberately don't depend on `searchParams`/`setSearchParams` -
    // we only want the one-shot select on first match.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryOrderId, deliveries]);

  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [distanceRange, setDistanceRange] = useState<[number, number]>([0, 15]);
  const [cardStatusFilter, setCardStatusFilter] = useState<Delivery['status'][]>([]);

  // Local calendar day — toISOString() gave the UTC day, which pointed the
  // date quick-pick at yesterday for part of the local day.
  const today = localYmd();
  // Don't default the date range to "today". This pane only ever loads the
  // driver's ACTIVE deliveries (fetchDriverOrders('active')), and for an
  // assigned/active order pickup.time falls back to created_at - so a
  // today-default hid every active run created on a previous day (or pushed
  // out of the today-window by UTC↔local skew) even though the counts still
  // showed them. Start unfiltered so the list always matches the chip counts;
  // the driver can still pick a date deliberately.
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');

  const handleDateStartChange = (date: string) => {
    setDateStart(date);
    if (date > dateEnd) setDateEnd(date);
  };
  const handleDateEndChange = (date: string) => {
    setDateEnd(date);
    if (date < dateStart) setDateStart(date);
  };

  const {
    statusCounts,
    filteredDeliveries,
    cardDeliveries,
    activeFilterCount,
  } = useFilteredDeliveries({
    deliveries,
    selectedStatus,
    dateStart,
    dateEnd,
    cardStatusFilter,
    distanceRange,
    searchQuery,
    customerNamesById,
  });

  // Camera focus for the in-app map - driven by the "Navigate to pickup /
  // customer" buttons (the card action + the on-map pill). Bumping the nonce
  // re-frames the map on the target stop even when it's unchanged (e.g. the
  // driver panned away and tapped again). Reset on selection change so a new
  // delivery frames its own stops with the default fit.
  const focusNonceRef = useRef(0);
  // "Navigate to pickup/customer" frames the WHOLE active route (driver→pickup,
  // or driver→customer after pickup) rather than zooming to the destination pin.
  // The frame points come from useMapData.buildActiveFrame (declared below); a
  // ref breaks the focusNextStop ↔ useMapData cycle.
  const [mapFrame, setMapFrame] = useState<{ points: Array<{ lat: number; lng: number }>; nonce: number } | null>(null);
  const buildActiveFrameRef = useRef<() => Array<{ lat: number; lng: number }> | undefined>(() => undefined);
  const focusNextStop = useCallback(() => {
    // On a phone the map is a separate pane; show it so "Navigate" is visible.
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches) {
      setMobilePane('map');
    }
    const points = buildActiveFrameRef.current();
    if (points && points.length >= 2) {
      focusNonceRef.current += 1;
      setMapFrame({ points, nonce: focusNonceRef.current });
      return;
    }
    // No in-app route to frame (no live GPS yet, or the leg didn't resolve -
    // e.g. pickup & dropoff too far apart to route). Fall back to the device's
    // maps app so "Navigate" ALWAYS does something purposeful: real
    // turn-by-turn to the current target (pickup pre-pickup, dropoff after).
    if (!selectedDelivery) return;
    const target = selectedDelivery.status === 'assigned' ? selectedDelivery.pickup : selectedDelivery.dropoff;
    if (target && target.lat != null && target.lng != null) {
      openInMaps(target.lat, target.lng);
    }
  }, [selectedDelivery]);
  useEffect(() => { setMapFrame(null); }, [selectedDelivery?.id]);

  // Customer photo per delivery id, sourced from the same live API rows that
  // feed customerNamesById. Lets the dropoff map pin show the recipient's
  // photo (initials fallback), matching the merchant map's customer pin.
  const customerAvatarsById = useMemo<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    Object.entries(driverOrdersById).forEach(([id, o]) => {
      // Resolve the relative `/storage/...` avatar to an absolute URL — same
      // as the driver-own and pickup-logo pins. Passing it raw made the <img>
      // resolve against the SPA origin, 404, and drop the dropoff pin to
      // initials while every other surface showed the customer photo.
      const url = resolvePodPhotoUrl(o.customer?.avatar);
      if (url) out[id] = url;
    });
    return out;
  }, [driverOrdersById]);

  const {
    mapMarkers,
    mapRoutes,
    mapCenter,
    fitBoundsPoints,
    mapPolygons,
    selectedDeliveryMapProps,
    mapStatusBar,
    driverLeg,
    deliveryLeg,
    buildActiveFrame,
  } = useMapData({
    deliveries,
    filteredDeliveries,
    selectedDelivery,
    customerNamesById,
    customerAvatarsById,
    merchantBrand,
    ownPosition,
    ownPositionIsLive,
    ownVehicleType,
    ownAvatarUrl,
    cameraFrame: mapFrame,
    onFocusNextStop: focusNextStop,
  });
  // Keep the ref pointing at the latest frame builder so focusNextStop (defined
  // above the hook) always reads current legs/positions.
  buildActiveFrameRef.current = buildActiveFrame;

  const performStatusChange = useCallback(async (
    delivery: Delivery,
    newStatus: Delivery['status'],
    extras?: DriverOrderStatusExtras,
  ) => {
    const apiOrder = driverOrdersById[delivery.id];
    // "Complete delivery" - open the ProofOfDeliveryModal instead
    // of immediately flipping status. The modal owns the camera +
    // OTP flow and persists the delivered transition itself.
    if (newStatus === 'delivered' && apiOrder) {
      setPodDelivery(delivery);
      return;
    }
    // Persist the picked_up / in_transit transitions to the server. Previously
    // these only updated local state, so the server stayed `assigned` - which
    // (a) made the later delivered transition fail with "Cannot transition from
    // assigned to delivered", and (b) meant the customer/merchant never saw the
    // driver pick up or start the run. Optimistically advance the row, then
    // reconcile / roll back on failure.
    if (apiOrder && (newStatus === 'picked_up' || newStatus === 'in_transit')) {
      const prevStatus = delivery.status;
      const optimistic = { ...delivery, status: newStatus };
      setDeliveries(prev => prev.map(d => (d.id === optimistic.id ? optimistic : d)));
      setSelectedDelivery(cur => (cur?.id === optimistic.id ? optimistic : cur));
      try {
        // The answer is the updated order with its lifecycle stamps — apply it
        // now so the timeline shows the new stamp at once, not after a refresh.
        const updatedOrder = await updateDriverOrderStatus(apiOrder.id, newStatus);
        const fresh = applyOrder(updatedOrder);
        setSelectedDelivery(cur => (cur?.id === fresh.id ? fresh : cur));
      } catch (err) {
        const reverted = { ...delivery, status: prevStatus };
        setDeliveries(prev => prev.map(d => (d.id === reverted.id ? reverted : d)));
        setSelectedDelivery(cur => (cur?.id === reverted.id ? reverted : cur));
        setCancelNotice({ message: err instanceof Error ? err.message : t('driver.deliveries.updateFailed'), tone: 'error' });
      }
      return;
    }
    // "Mark failed" - persist as a real 'failed' status (the driver status
    // endpoint now accepts it). A failed delivery is semantically distinct from
    // a cancellation, so the merchant / customer / public tracker all show
    // "Failed" rather than "Cancelled". Optimistically show 'failed', persist,
    // roll back on error.
    if (apiOrder && newStatus === 'failed') {
      const prevStatus = delivery.status;
      const optimistic = { ...delivery, status: 'failed' as Delivery['status'] };
      setDeliveries(prev => prev.map(d => (d.id === optimistic.id ? optimistic : d)));
      setSelectedDelivery(cur => (cur?.id === optimistic.id ? optimistic : cur));
      try {
        const updatedOrder = await updateDriverOrderStatus(apiOrder.id, 'failed', extras);
        const fresh = applyOrder(updatedOrder);
        setSelectedDelivery(cur => (cur?.id === fresh.id ? fresh : cur));
      } catch (err) {
        const reverted = { ...delivery, status: prevStatus };
        setDeliveries(prev => prev.map(d => (d.id === reverted.id ? reverted : d)));
        setSelectedDelivery(cur => (cur?.id === reverted.id ? reverted : cur));
        setCancelNotice({ message: err instanceof Error ? err.message : t('driver.deliveries.updateFailed'), tone: 'error' });
      }
      return;
    }
    // Mock / fallback rows (no server order behind them) - local-only, as before.
    const updated = { ...delivery, status: newStatus };
    setDeliveries(prev => prev.map(d => (d.id === updated.id ? updated : d)));
    setSelectedDelivery(updated);
  }, [driverOrdersById, setDeliveries, applyOrder]);

  // Interception layer: only 'failed' pauses on a confirm (terminal +
  // broadcast to merchant/customer); everything else runs immediately via
  // performStatusChange, exactly as before.
  const handleStatusChange = useCallback((delivery: Delivery, newStatus: Delivery['status']) => {
    if (newStatus === 'failed') {
      setFailReasonKey(null);
      setFailNotes('');
      setPendingFailDelivery(delivery);
      return;
    }
    void performStatusChange(delivery, newStatus);
  }, [performStatusChange]);

  // POD modal completion - flip the local row to delivered and
  // close the modal. The backend update is already done by
  // ProofOfDeliveryModal (it calls updateDriverOrderStatus
  // internally), so the next 20-second poll will reconcile any
  // server-side fields we don't carry locally.
  const handlePodCompleted = (order: DriverOrder) => {
    if (!podDelivery) return;
    // The modal hands back the order the status change returned, so the
    // delivered stamp is on screen immediately.
    const updated: Delivery = { ...applyOrder(order), status: 'delivered' };
    setSelectedDelivery(updated);
    setPodDelivery(null);
  };

  const handleCardClick = useCallback((delivery: Delivery) => {
    setSelectedDelivery(prev => prev?.id === delivery.id ? null : delivery);
  }, []);

  const handleReportIssue = useCallback((delivery: Delivery) => {
    // Open the inline "Report a problem" dialog. The dialog owns the
    // form state + the createTenantTicket call; we just hand it the
    // delivery so the issue references the right order.
    setReportIssueDelivery(delivery);
  }, []);

  const handleOpenCancel = useCallback((delivery: Delivery) => {
    setCancelDelivery(delivery);
    setCancelReasonCode(null);
    setCancelReason('');
  }, []);

  // Adapters for the table view - convert DriverOrder → Delivery before
  // passing to the existing Delivery-typed modal handlers.
  const handleTableReportIssue = useCallback((order: DriverOrder) => {
    handleReportIssue(toDelivery(order, FALLBACK_DRIVER));
  }, [handleReportIssue]);

  const handleTableCancel = useCallback((order: DriverOrder) => {
    handleOpenCancel(toDelivery(order, FALLBACK_DRIVER));
  }, [handleOpenCancel]);

  const handleConfirmCancel = useCallback(async () => {
    if (!cancelDelivery) return;
    // The API needs the order's numeric primary key. That lives on
    // `delivery.id` (`api-<id>`) / the captured DriverOrder - NOT on
    // `orderId`, which is the human order_number ("#alex-0021"); Number() of
    // that is NaN, and the backend then 500s with a TypeError. Resolve the
    // real id (or bail out cleanly for a non-server row).
    const apiOrder = driverOrdersById[cancelDelivery.id];
    const orderPk = apiOrder?.id ?? Number(String(cancelDelivery.id).replace(/^api-/, ''));
    if (!Number.isFinite(orderPk)) {
      setCancelNotice({ message: t('driver.deliveries.noRecord'), tone: 'error' });
      return;
    }
    setCancelSubmitting(true);
    try {
      await cancelDriverOrder(orderPk, {
        reasonCode: cancelReasonCode ?? undefined,
        reason: cancelReason || undefined,
      });
      // Drop the cancelled delivery from the local list so the panel
      // doesn't render a stale row until the next poll. The 20-second
      // poll will reconcile any server-side fields we don't update.
      setDeliveries(prev => prev.filter(d => d.id !== cancelDelivery.id));
      if (selectedDelivery?.id === cancelDelivery.id) setSelectedDelivery(null);
      setCancelDelivery(null);
      setCancelReason('');
      setCancelReasonCode(null);
      setCancelNotice({ message: t('driver.deliveries.cancelled'), tone: 'success' });
    } catch (err) {
      setCancelNotice({ message: err instanceof Error ? err.message : t('driver.deliveries.cancelFailed'), tone: 'error' });
    } finally {
      setCancelSubmitting(false);
    }
  }, [cancelDelivery, cancelReasonCode, cancelReason, selectedDelivery, setDeliveries, driverOrdersById]);

  const handleCloseSelected = useCallback(() => setSelectedDelivery(null), []);

  // Working-board chips: only what's in motion. The board loads live runs
  // only, so an "Active" rollup chip always counted exactly the rows the
  // per-status chips below already count — two chips, one meaning. Terminal
  // buckets (delivered / failed / cancelled) live on Order history. Labels
  // come from the driver vocabulary ("Assigned", not "Driver assigned" — in
  // the driver's own app that qualifier is redundant).
  const statusChips: StatusChip[] = [
    { value: 'all', label: t('driver.deliveries.all'), count: statusCounts.all, dotColor: '' },
    { value: 'assigned', label: driverStatusLabel('assigned'), count: statusCounts.assigned, dotColor: orderStatusBadge('assigned').dot },
    { value: 'picked_up', label: driverStatusLabel('picked_up'), count: statusCounts.picked_up, dotColor: orderStatusBadge('picked_up').dot },
    { value: 'in_transit', label: driverStatusLabel('in_transit'), count: statusCounts.in_transit, dotColor: orderStatusBadge('in_transit').dot },
  ];

  const handleMarkerClick = (markerId: string) => {
    const delivery = deliveries.find(d =>
      d.id === markerId || `${d.id}-pickup` === markerId || `${d.id}-dropoff` === markerId
    );
    if (delivery) setSelectedDelivery(delivery);
  };

  const legSummary = (
    <RouteSummary
      selectedDelivery={selectedDelivery}
      driverLeg={driverLeg}
      deliveryLeg={deliveryLeg}
    />
  );

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Top status bar */}
      <StatusChipsBar
        statusChips={statusChips}
        selectedStatus={selectedStatus}
        onSelectStatus={setSelectedStatus}
        dateStart={dateStart}
        dateEnd={dateEnd}
        today={today}
        onDateStartChange={handleDateStartChange}
        onDateEndChange={handleDateEndChange}
        viewToggle={
          <>
          {/* Phone only: which of the two panes is showing. */}
          {viewMode === 'split' && (
            <div className="flex items-center bg-white rounded-lg border border-gray-200 p-1 shadow-sm gap-0.5 shrink-0 md:hidden" role="group" aria-label={t('driver.deliveries.viewToggle')}>
              {(['list', 'map'] as const).map((pane) => (
                <button
                  key={pane}
                  type="button"
                  onClick={() => setMobilePane(pane)}
                  aria-pressed={mobilePane === pane}
                  className={`h-8 rounded-md px-3 text-[11px] font-semibold transition-all ${
                    mobilePane === pane ? 'bg-[#2548AB] text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  {pane === 'list' ? t('driver.deliveries.list') : t('driver.deliveries.map')}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center bg-white rounded-lg border border-gray-200 p-1 shadow-sm gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              title={t('driver.deliveries.splitView')}
              className={`w-8 h-8 flex items-center justify-center rounded-md transition-all ${
                viewMode === 'split'
                  ? 'bg-[#2548AB] text-white shadow-sm'
                  : 'text-gray-400 hover:bg-gray-50 hover:text-gray-600'
              }`}
            >
              {VIEW_TOGGLE_ICON_SPLIT}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              title={t('driver.deliveries.tableView')}
              className={`w-8 h-8 flex items-center justify-center rounded-md transition-all ${
                viewMode === 'table'
                  ? 'bg-[#2548AB] text-white shadow-sm'
                  : 'text-gray-400 hover:bg-gray-50 hover:text-gray-600'
              }`}
            >
              {VIEW_TOGGLE_ICON_TABLE}
            </button>
          </div>
          </>
        }
      />

      {viewMode === 'table' ? (
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <DeliveryTable
            selectedStatus={selectedStatus}
            dateStart={dateStart}
            dateEnd={dateEnd}
            onReportIssue={handleTableReportIssue}
            onCancel={handleTableCancel}
          />
        </div>
      ) : null}

      {/* Split pane */}
      {viewMode === 'split' && <div className="flex flex-1 gap-4 min-h-0">
        {/* Left: card list. Below `md` the list and the map share the screen
            one at a time (the List / Map switch above); from `md` up they sit
            side by side. */}
        <div className={`${mobilePane === 'list' ? 'flex' : 'hidden'} md:flex w-full md:w-[40%] flex-col min-h-0 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden`}>
          <div className={selectedDelivery ? 'hidden md:block' : ''}>
          <DeliveryFilters
            showFilters={showFilters}
            onToggleFilters={() => setShowFilters(v => !v)}
            activeFilterCount={activeFilterCount}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            distanceRange={distanceRange}
            onDistanceRangeChange={setDistanceRange}
            cardStatusFilter={cardStatusFilter}
            onCardStatusFilterChange={setCardStatusFilter}
          />
          </div>

          {/* Scrollable card list */}
          <DeliveryList
            liveError={liveError}
            onRetry={() => { void reload(); }}
            deliveriesLoading={deliveriesLoading}
            hasAnyDeliveries={deliveries.length > 0}
            cardDeliveries={cardDeliveries}
            selectedDelivery={selectedDelivery}
            driverOrdersById={driverOrdersById}
            onCardClick={handleCardClick}
            onClose={handleCloseSelected}
            onStatusChange={handleStatusChange}
            onReportIssue={handleReportIssue}
            onCancelOrder={handleOpenCancel}
            onNavigateNextStop={focusNextStop}
          />
        </div>

        {/* Right: map. Selected mode renders the shared `DeliveryMap`
            (viewerRole=driver) so the visuals + status logic match the
            merchant Track modal and the customer tracking page exactly.
            Aggregate mode (no selected delivery) keeps OrderMapPanel
            with all-active-deliveries pins so the driver can scan the
            board at a glance. */}
        <MapPanel
          className={`${mobilePane === 'map' ? 'block' : 'hidden'} md:block w-full md:w-[60%]`}
          selectedDelivery={selectedDelivery}
          selectedDeliveryMapProps={selectedDeliveryMapProps}
          customerNamesById={customerNamesById}
          mapMarkers={mapMarkers}
          mapRoutes={mapRoutes}
          mapCenter={mapCenter}
          fitBoundsPoints={fitBoundsPoints}
          mapPolygons={mapPolygons}
          legSummary={legSummary}
          mapStatusBar={mapStatusBar}
          onMarkerClick={handleMarkerClick}
        />
      </div>}

      {/* Proof-of-delivery modal - opens when the driver taps
          "Mark delivered" on an api-backed delivery. The modal owns
          the camera capture, optional customer OTP, and the
          /proof-of-delivery + status PATCH calls; on success it
          fires `onCompleted` which flips the local row to
          delivered (handlePodCompleted). */}
      {podDelivery && driverOrdersById[podDelivery.id] && (
        <ProofOfDeliveryModal
          order={driverOrdersById[podDelivery.id]}
          onClose={() => setPodDelivery(null)}
          onCompleted={handlePodCompleted}
        />
      )}

      {/* Report-a-problem dialog - opens from the per-delivery detail
          panel's "Report issue" button. Submits to the tenant support
          ticket endpoint with the order number attached so the support
          team can jump straight to the affected delivery. */}
      {reportIssueDelivery && (
        <ReportIssueDialog
          delivery={reportIssueDelivery}
          onClose={() => setReportIssueDelivery(null)}
          onReported={() => {
            setReportIssueDelivery(null);
            setReportIssueNotice(t('driver.report.sent'));
          }}
        />
      )}

      {/* Inline success notice - no global toast system in the driver
          app, so we render a small floating banner that auto-clears. */}
      {reportIssueNotice && <ReportIssueNotice notice={reportIssueNotice} />}

      {/* Driver cancel modal. Only mounted when a delivery is
          targeted; the panel's Cancel button only renders for
          status === 'assigned' deliveries so this can't open for
          a post-pickup row even if the parent state were stale. */}
      {cancelDelivery && (
        <DriverCancelOrderModal
          orderNumber={String(cancelDelivery.orderId)}
          reasonCode={cancelReasonCode}
          reason={cancelReason}
          submitting={cancelSubmitting}
          onReasonCodeChange={setCancelReasonCode}
          onReasonChange={setCancelReason}
          onConfirm={handleConfirmCancel}
          onClose={() => setCancelDelivery(null)}
        />
      )}
      {cancelNotice && <ReportIssueNotice notice={cancelNotice.message} tone={cancelNotice.tone} />}

      {/* Mark-failed confirmation - a stray tap must not push a delivery into
          a terminal, externally-visible status. */}
      {pendingFailDelivery && (
        <DriverFailDeliveryModal
          orderNumber={String(pendingFailDelivery.orderId)}
          reasonKey={failReasonKey}
          notes={failNotes}
          onReasonKeyChange={setFailReasonKey}
          onNotesChange={setFailNotes}
          onClose={() => setPendingFailDelivery(null)}
          onConfirm={() => {
            const target = pendingFailDelivery;
            if (!failReasonKey) return;
            const extras: DriverOrderStatusExtras = {
              reason: driverFailReasonLabel(failReasonKey),
              notes: failNotes.trim(),
            };
            setPendingFailDelivery(null);
            void performStatusChange(target, 'failed', extras);
          }}
        />
      )}
    </div>
  );
};

export default DriverDeliveriesPane;
