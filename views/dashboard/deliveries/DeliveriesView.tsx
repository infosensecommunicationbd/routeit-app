import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { Delivery } from '../../../data/mockDashboardData';
import type { MapPolygon } from '../../../components/common/MapShell';
import InlineLoader from '../../../components/common/InlineLoader';
import { useServiceAreaPolygons } from '../../../services/serviceArea';
import StatusFilterBar from './components/StatusFilterBar';
import AssignDriverModal from './dialogs/AssignDriverModal';
import MarkDeliveredModal from '../../../components/common/MarkDeliveredModal';
import { useMerchantBrand } from '../../../services/merchantBrand';
import { useActiveBranch } from '../../../components/common/ActiveBranchProvider';
import { updateOrderStatus as apiUpdateOrderStatus } from '../../../services/orders';
import { isTerminalStatus, orderStatusLabel } from '../../../services/orderStatus';
import { usePendingStatusChange } from './usePendingStatusChange';
import UndoStatusBar from './components/UndoStatusBar';

import { resolveDeliveryOrderId } from './main/helpers';
import { useOrderRouteEta, type RouteEtaDriver } from '../../../utils/useOrderRouteEta';
import { useDeliveries, useDriverPositions, useCustomerAvatarLookup, useTenantWarehouses, useDriverRoster } from './main/useDeliveriesData';
import { useGeocodeFallback } from './main/useGeocodeFallback';
import { useDeliveryResolvers } from './main/useDeliveryResolvers';
import { useDeliveryFilters } from './main/useDeliveryFilters';
import { useDeliveryMapData } from './main/useDeliveryMapData';
import type { BoardDelivery, DeliveryCustomerKey } from './main/types';
import DeliveryCardList from './main/components/DeliveryCardList';
import MapPane from './main/components/MapPane';
import CompletedTrackingPanel from './main/components/CompletedTrackingPanel';

const DeliveriesView: React.FC = () => {
  const location = useLocation();
  const initialFilter = (location.state as any)?.filter || 'active';

  // Data hooks
  // Branch-scope the board to match the Orders table (top-bar switcher).
  const { activeLocationId } = useActiveBranch();
  const { deliveries, setDeliveries, deliveriesLoading, deliveriesError, deliveryCustomers, deliveryWarehouses, routeOrders } = useDeliveries(activeLocationId);
  const warehouses = useTenantWarehouses();
  const merchantBrand = useMerchantBrand();
  const driverPositions = useDriverPositions(deliveries);
  const customerAvatarByKey = useCustomerAvatarLookup();
  const driverById = useDriverRoster();
  const resolvedCoords = useGeocodeFallback(deliveries);

  // Real per-order distance + ETA from the SAME hook the Orders table uses
  // (useOrderRouteEta → services/routing), so a delivery card here and the
  // order row there always show the same numbers. Driver coords are mapped
  // exactly like the table's apiDriverToAvailable so the in-transit
  // remaining-leg plan matches too.
  const routeDrivers = useMemo<RouteEtaDriver[]>(() =>
    Object.values(driverById).map((d) => ({
      id: String(d.id),
      currentLat: typeof d.current_latitude === 'number' ? d.current_latitude : null,
      currentLng: typeof d.current_longitude === 'number' ? d.current_longitude : null,
      defaultLat: typeof d.default_latitude === 'number' ? d.default_latitude : null,
      defaultLng: typeof d.default_longitude === 'number' ? d.default_longitude : null,
    })), [driverById]);
  const routeInfoById = useOrderRouteEta(routeOrders, routeDrivers);

  // Resolver helpers (coord/avatar/warehouse/driver-position lookups)
  const {
    enrichedDeliveries,
    dropoffAvatarFor,
    resolvePickup,
    resolveDropoff,
    resolveWarehouse,
    liveDriverPosFor,
  } = useDeliveryResolvers({
    deliveries,
    driverById,
    driverPositions,
    resolvedCoords,
    deliveryWarehouses,
    warehouses,
    deliveryCustomers,
    customerAvatarByKey,
    routeInfoById,
  });

  // Customer records enriched with their resolved avatar URL (looked up from
  // the customer roster by phone/email — the same lookup the map's dropoff pin
  // uses). Threading it onto the customer record makes the card detail panel's
  // customer row show the same photo the map already shows, instead of falling
  // back to initials.
  const deliveryCustomersWithAvatar = useMemo<Record<string, DeliveryCustomerKey>>(() => {
    const out: Record<string, DeliveryCustomerKey> = {};
    for (const [id, c] of Object.entries(deliveryCustomers)) {
      let avatar: string | undefined;
      if (c.phone) avatar = customerAvatarByKey[`phone:${c.phone}`];
      if (!avatar && c.email) avatar = customerAvatarByKey[`email:${c.email.toLowerCase()}`];
      out[id] = avatar ? { ...c, avatar } : c;
    }
    return out;
  }, [deliveryCustomers, customerAvatarByKey]);

  // Coverage polygons — same primitive the Add-Order map exposes, so the
  // dispatcher's view of the service area is identical to what the operator
  // saw at order creation. Rendered behind the markers in the per-delivery
  // (selected) map; the no-selection state mounts no map at all.
  const serviceAreaPolygons = useServiceAreaPolygons();
  const mapPolygons = useMemo<MapPolygon[]>(
    () =>
      serviceAreaPolygons.map((p, idx) => ({
        id: `service-area-${idx}`,
        rings: p.rings,
        color: '#0EA5E9',
        fillOpacity: 0.1,
        weight: 2,
      })),
    [serviceAreaPolygons],
  );

  // Filter + sort state
  const {
    selectedStatus, setSelectedStatus,
    searchQuery, setSearchQuery,
    showFilters, setShowFilters,
    distanceRange, setDistanceRange,
    driverFilter, setDriverFilter,
    cardStatusFilter, setCardStatusFilter,
    sortBy, setSortBy,
    dateStart, dateEnd,
    handleDateStartChange, handleDateEndChange,
    dateFilteredDeliveries,
    cardDeliveries,
    currentPage, setPage,
    perPage, setPerPage,
    totalPages,
    pagedDeliveries,
    uniqueDrivers,
    activeFilterCount,
  } = useDeliveryFilters({ enrichedDeliveries, initialFilter });

  const [selectedDelivery, setSelectedDelivery] = useState<Delivery | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignTarget, setAssignTarget] = useState<Delivery | null>(null);
  /** Delivery paused on the "Confirm delivery" image-confirmation modal —
   *  the merchant counterpart of the driver's proof-of-delivery capture. */
  const [podTarget, setPodTarget] = useState<Delivery | null>(null);
  /** Layout mode for the dispatch board:
   *   - 'split' (default): card list on the left, map on the right
   *   - 'full' : card list hidden, map fills the available viewport
   *
   * Toggled by the floating Expand/Collapse button on the map. The map ↔ card
   * click-sync (data-delivery-card-id + scrollIntoView) keeps working — the
   * cards are simply unmounted while in 'full' mode and the highlight returns
   * the moment the operator collapses back to split. */
  const [mapMode, setMapMode] = useState<'split' | 'full'>('split');

  const openAssignModal = (d: Delivery) => { setAssignTarget(d); setShowAssignModal(true); };

  // Completed deliveries are an ended state with nothing left to track, so the
  // dispatch map (and its tile/network load) is suppressed entirely — both when
  // the Completed filter is active AND whenever a delivered order is the current
  // selection on any other filter (the persisted selection used to mount the
  // map just to show the "Delivered successfully" overlay over live tiles).
  // The card list takes the full row instead. Every other state keeps the map
  // where live tracking still matters.
  const hideMap = selectedStatus === 'delivered' || selectedDelivery?.status === 'delivered';

  // Non-blocking error surfaced when a status change write fails (after the
  // optimistic UI update is rolled back).
  const [actionError, setActionError] = useState<string | null>(null);

  // Map data — the shared DeliveryMap renders entirely from
  // `selectedDeliveryProps` (it derives its own markers, routes, status bar and
  // leg summary internally), so that's the only value this page threads into
  // the map pane.
  const { selectedDeliveryProps } = useDeliveryMapData({
    selectedDelivery,
    liveDriverPosFor,
    resolvePickup,
    resolveDropoff,
    resolveWarehouse,
    dropoffAvatarFor,
    deliveryCustomers,
    merchantBrand,
    onReassign: openAssignModal,
  });

  /** Put a row back exactly as it was — shared by the undo window and by the
   *  rollback path when the request fails. */
  const restoreDelivery = React.useCallback((previous: Delivery) => {
    setDeliveries(prev => prev.map(d => (d.id === previous.id ? previous : d)));
    setSelectedDelivery(cur => (cur?.id === previous.id ? previous : cur));
  }, [setDeliveries]);

  /** Persist a status change. The optimistic row is already in place by the
   *  time this runs, so failure means rolling back to `previous`. */
  const commitStatusChange = React.useCallback(async (delivery: Delivery, newStatus: Delivery['status'], previous: Delivery) => {
    const orderId = resolveDeliveryOrderId(delivery);
    // Mock rows with no server record stay local-only, as before.
    if (orderId == null) return;

    setActionError(null);
    try {
      await apiUpdateOrderStatus(orderId, { status: newStatus });
    } catch (err) {
      restoreDelivery(previous);
      setActionError(err instanceof Error ? err.message : 'Could not update delivery status.');
    }
  }, [restoreDelivery]);

  // Undo window for terminal changes. See usePendingStatusChange for why the
  // request is held rather than sent-and-reversed: delivered credits the
  // driver, pays referral bonuses, accrues loyalty points and notifies the
  // customer, none of which a status flip can take back.
  const pendingStatus = usePendingStatusChange<Delivery, Delivery['status']>({
    idOf: (d) => d.id,
    revert: restoreDelivery,
    commit: commitStatusChange,
  });

  const applyStatusChange = async (delivery: Delivery, newStatus: Delivery['status']) => {
    // Optimistically advance the row + selected panel, then persist. Quick
    // actions previously only mutated local state, so the change reverted on
    // the next poll / refresh and never reached the driver or customer.
    const previous = delivery;
    const optimistic = { ...delivery, status: newStatus };
    setDeliveries(prev => prev.map(d => (d.id === optimistic.id ? optimistic : d)));
    setSelectedDelivery(cur => (cur?.id === optimistic.id ? optimistic : cur));

    // Delivered / failed are one-way doors, so they get a few seconds of grace
    // before anything is sent. The lifecycle steps in between (picked up, on
    // the way) are freely reversible and stay immediate — a countdown on every
    // click would just be friction.
    if (isTerminalStatus(newStatus)) {
      pendingStatus.schedule(optimistic, previous, newStatus);
      return;
    }

    // A non-terminal change while a terminal one is still held would race it;
    // let the held request settle first so the two land in the order they were
    // clicked rather than whichever the network returns first.
    await pendingStatus.flush();
    await commitStatusChange(optimistic, newStatus, previous);
  };

  const handleStatusChange = async (delivery: Delivery, newStatus: Delivery['status']) => {
    // "Mark delivered" pauses on the image-confirmation modal first — the
    // dispatcher can attach a proof photo (optional) before the status
    // change runs its normal course (optimistic row + undo window).
    if (newStatus === 'delivered') {
      setPodTarget(delivery);
      return;
    }
    await applyStatusChange(delivery, newStatus);
  };

  const handleAssign = (updatedDelivery: Delivery) => {
    setDeliveries(prev => prev.map(d => d.id === updatedDelivery.id ? updatedDelivery : d));
    if (selectedDelivery?.id === updatedDelivery.id) setSelectedDelivery(updatedDelivery);
  };

  const handleCardClick = (delivery: Delivery) => {
    setSelectedDelivery(prev => prev?.id === delivery.id ? null : delivery);
  };

  // Map ↔ Table click sync: clicking a marker on the map calls
  // setSelectedDelivery via MapSection, which re-renders this list with
  // the matching card highlighted. We then scroll that card into view so
  // the operator doesn't have to hunt through a long list — the
  // highlighted state is meaningless if the row isn't visible.
  // Also fires on mapMode changes so collapsing back from fullmap (where
  // the card list is unmounted) re-scrolls the highlighted card into view.
  // Now that the card list is paged, the selected delivery can live on a page
  // that isn't mounted — clicking its marker would highlight nothing. Jump to
  // the page holding it, but ONLY when the selection itself changes: the 20s
  // poll rebuilds `cardDeliveries`, and re-running on that would yank a
  // dispatcher who had paged away from a still-selected card.
  const lastPagedSelectionRef = useRef<string | null>(null);
  useEffect(() => {
    const id = selectedDelivery?.id ?? null;
    if (id === lastPagedSelectionRef.current) return;
    lastPagedSelectionRef.current = id;
    if (!id) return;
    const idx = cardDeliveries.findIndex(d => d.id === id);
    if (idx >= 0) setPage(Math.floor(idx / perPage) + 1);
  }, [selectedDelivery?.id, cardDeliveries, perPage, setPage]);

  useEffect(() => {
    if (!selectedDelivery) return;
    if (mapMode !== 'split') return;
    const el = document.querySelector<HTMLElement>(`[data-delivery-card-id="${selectedDelivery.id}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    // `currentPage` is a dependency because the card only exists in the DOM
    // after the jump above lands.
  }, [selectedDelivery?.id, mapMode, currentPage]);

  // Re-sync the selected snapshot from the live enriched list whenever it
  // refreshes (20s poll / status changes elsewhere) so the map pane, its
  // TrackingHeader and the DeliveryMap route-summary don't keep deriving from
  // a stale click-time snapshot.
  // Source from enrichedDeliveries (the full pre-filter set) so a status change
  // that moves the row out of the active filter doesn't yank the map. Do NOT
  // clear the selection on a miss — "filtered out" and "genuinely removed" are
  // indistinguishable here, so keep the last-known snapshot rather than blanking.
  useEffect(() => {
    if (!selectedDelivery) return;
    const fresh = enrichedDeliveries.find(d => d.id === selectedDelivery.id);
    if (fresh && fresh !== selectedDelivery) setSelectedDelivery(fresh);
  }, [enrichedDeliveries]);

  return (
    <div className="dashboard-page flex flex-col h-full">
      <style>{`
        @keyframes slide-in-right {
          0% { transform: translateX(20px); opacity: 0; }
          100% { transform: translateX(0); opacity: 1; }
        }
        @keyframes modal-enter {
          0% { transform: scale(0.95) translateY(10px); opacity: 0; }
          100% { transform: scale(1) translateY(0); opacity: 1; }
        }
        .animate-slide-in { animation: slide-in-right 0.3s ease-out forwards; }
        .animate-modal { animation: modal-enter 0.25s ease-out forwards; }
      `}</style>

      {deliveriesError && (
        <div className="mx-4 mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-medium text-red-700">
          <svg className="mt-px h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          <span>{deliveriesError}</span>
        </div>
      )}

      {actionError && (
        <div className="mx-4 mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-medium text-red-700">
          <svg className="mt-px h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="ml-auto shrink-0 text-red-500 hover:text-red-700" aria-label="Dismiss">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
      )}

      {/* Side-by-side on desktop: Left column (status chips + card list, 40%) |
          Map (60%). The status chips live INSIDE the left column so the map
          spans the full height beside them, instead of starting below a
          full-width bar that left an empty band above the map. Below `lg` the
          board stacks vertically and scrolls within itself. In fullmap mode the
          left column is unmounted and the map grows to fill. */}
      <div className="flex flex-col lg:flex-row flex-1 gap-4 min-h-0 overflow-y-auto lg:overflow-visible lg:h-[calc(100vh-136px)]">

        {/* Left: status chips + delivery cards — hidden in fullmap mode. Always
            shown when the map is suppressed (Completed filter / delivered
            selection), where the right column shows the completed panel. */}
        {(mapMode === 'split' || hideMap) && (
          <div className="w-full lg:w-[40%] flex flex-col min-h-0">
            {/* Counts come from the date-windowed set so the All/Active/… chips
                always describe rows the card list can show. */}
            <StatusFilterBar
              deliveries={dateFilteredDeliveries}
              selectedStatus={selectedStatus}
              onStatusChange={setSelectedStatus}
            />
            {deliveriesLoading && deliveries.length === 0 ? (
              <div className="h-[60vh] lg:h-auto lg:flex-1 min-h-0 rounded-xl border border-gray-200 bg-white shadow-sm">
                <InlineLoader message="Loading deliveries…" />
              </div>
            ) : (
            <DeliveryCardList
              cardDeliveries={pagedDeliveries}
              currentPage={currentPage}
              totalPages={totalPages}
              perPage={perPage}
              totalCards={cardDeliveries.length}
              onPageChange={setPage}
              onPerPageChange={setPerPage}
              deliveryCustomers={deliveryCustomersWithAvatar}
              selectedDelivery={selectedDelivery}
              showFilters={showFilters}
              setShowFilters={setShowFilters}
              activeFilterCount={activeFilterCount}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              sortBy={sortBy}
              setSortBy={setSortBy}
              dateStart={dateStart}
              dateEnd={dateEnd}
              onApplyDateRange={(from, to) => { handleDateStartChange(from); handleDateEndChange(to); }}
              distanceRange={distanceRange}
              setDistanceRange={setDistanceRange}
              driverFilter={driverFilter}
              setDriverFilter={setDriverFilter}
              cardStatusFilter={cardStatusFilter}
              setCardStatusFilter={setCardStatusFilter}
              uniqueDrivers={uniqueDrivers}
              onCardClick={handleCardClick}
              onStatusChange={handleStatusChange}
              onAssign={openAssignModal}
              onCloseDetail={() => setSelectedDelivery(null)}
            />
            )}
          </div>
        )}

        {/* Right: Map. Two layout modes:
            • split: inline, w-[60%] alongside the card list.
            • full: fixed-position overlay (z-50) covering the whole
              viewport — including the sidebar, topbar, and filter row
              — so the dispatcher gets a true fullscreen map. Background
              white so we don't see the dashboard underneath through any
              translucent map controls.

            When the map is suppressed (hideMap — Completed filter or a delivered
            selection) the live map is never mounted; the static
            CompletedTrackingPanel takes the same slot instead so no map
            tiles/Directions calls load for an ended order. */}
        {hideMap ? (
          <CompletedTrackingPanel />
        ) : (
        <MapPane
          mapMode={mapMode}
          setMapMode={setMapMode}
          selectedDelivery={selectedDelivery}
          deliveryCustomers={deliveryCustomers}
          selectedDeliveryProps={selectedDeliveryProps}
          onReassign={openAssignModal}
          polygons={mapPolygons}
        />
        )}
      </div>

      {/* Undo window for a held terminal change. Nothing has been sent while
          this is on screen — dismissing it by undoing costs nothing. */}
      {pendingStatus.pending && (
        <UndoStatusBar
          orderLabel={pendingStatus.pending.delivery.orderId.startsWith('#')
            ? pendingStatus.pending.delivery.orderId
            : `#${pendingStatus.pending.delivery.orderId}`}
          statusLabel={orderStatusLabel(pendingStatus.pending.status)}
          secondsLeft={pendingStatus.secondsLeft}
          onUndo={pendingStatus.undo}
        />
      )}

      {/* Modals */}
      {showAssignModal && assignTarget && (
        <AssignDriverModal
          target={assignTarget}
          onAssign={handleAssign}
          onClose={() => setShowAssignModal(false)}
        />
      )}

      {/* "Mark delivered" image confirmation — optional proof photo before
          the delivered flow (undo window + PATCH) runs. */}
      {podTarget && (
        <MarkDeliveredModal
          orderLabel={podTarget.orderId.startsWith('#') ? podTarget.orderId : `#${podTarget.orderId}`}
          orderId={resolveDeliveryOrderId(podTarget)}
          proofRequired={(podTarget as BoardDelivery).proofRequired}
          onConfirmed={() => {
            const target = podTarget;
            setPodTarget(null);
            if (target) void applyStatusChange(target, 'delivered');
          }}
          onClose={() => setPodTarget(null)}
        />
      )}
    </div>
  );
};

export default DeliveriesView;
