import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import { TagEditor } from '../components/TagChips';
import { tagChipLabel } from '../../../../components/common/tagCatalog';
import OrderTagsSection from '../../../../components/common/OrderTagsSection';
import { PODSection, ServerPODSection } from '../components/DeliveryInfo';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import { resolvePodPhotoUrl } from '../../../../services/orders';
import DeliveryCodeCard from '../../../../components/common/DeliveryCodeCard';
import { useServiceAreaPolygons } from '../../../../services/serviceArea';
import { type MapPolygon } from '../../../../components/common/MapShell';
import { useOrderRouteEta } from '../../../../utils/useOrderRouteEta';

import type { OrderDetailModalProps } from './orderDetail/types';
import {
  buildDeliveryMapProps,
  getDriverCoords,
  getPickupCoords,
  getStopCoords,
} from './orderDetail/helpers';
import { HeaderBar } from './orderDetail/components/HeaderBar';
import { RouteCard } from './orderDetail/components/RouteCard';
import { DriverCard } from './orderDetail/components/DriverCard';
import { CustomerCard } from './orderDetail/components/CustomerCard';
import { DeliveryRouteMap } from './orderDetail/components/DeliveryRouteMap';
import { RecipientCard } from './orderDetail/components/RecipientCard';
import { StopsSection } from './orderDetail/components/StopsSection';
import { CancelledBanner, FailedBanner } from './orderDetail/components/StatusBanners';
import { OrderInformation } from './orderDetail/components/OrderInformation';
import { FulfillmentEditor } from './orderDetail/components/FulfillmentEditor';
import { NotesSection } from './orderDetail/components/NotesSection';
import { ParcelSection } from './orderDetail/components/ParcelSection';
import { ScansSection } from './orderDetail/components/ScansSection';
import { ItemsSection } from './orderDetail/components/ItemsSection';
import { RateCustomerSection } from './orderDetail/components/RateCustomerSection';
import { RightRail } from './orderDetail/components/RightRail';
import RefundManagementPanel from '../components/RefundManagementPanel';
import { OrderSupportTicketModal } from './OrderSupportTicketModal';

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({
  order,
  dummyDrivers,
  variant = 'modal',
  onClose,
  onEdit,
  onStatusUpdate,
  onAssignDriver,
  onFailOrder,
  onDuplicate,
  onPublish,
  onPrint,
  onPrintLabel,
  onTagUpdate,
  onReload,
  onToast,
}) => {
  // Collapse the inline delivery-route map so the order info / lifecycle
  // section is visible immediately when the modal opens. The merchant
  // expands the map via the chevron when they actually need it; DeliveryMap
  // exposes its own fullscreen affordance inside the inline view.
  const [mapCollapsed, setMapCollapsed] = useState(true);
  // Header "Report issue" → the shared Add-support-ticket form, pre-filled
  // with this order's reference / subject / source.
  const [showSupportTicket, setShowSupportTicket] = useState(false);
  const navigate = useNavigate();
  // Deep-links from the Driver / Customer cards. Close the modal first
  // so the destination page mounts on a clean route.
  const goToDriver = (driverId: string | number) => { onClose(); navigate(`/dashboard/drivers/${driverId}`); };
  const goToCustomer = (customerId: string | number | undefined) => {
    onClose();
    if (customerId != null && String(customerId) !== '') {
      navigate(`/dashboard/customers/${customerId}`);
    } else {
      navigate('/dashboard/customers');
    }
  };
  // Pin-on-map picker for the dropoff address. Reuses the same modal
  // that Add/Edit Customer + Add/Edit Driver use, so the UX is
  // identical across surfaces.
  const merchantBrand = useMerchantBrand();

  // Whether the order is in a state where a label makes sense (has been or can be shipped)
  const canPrintLabel = order.status !== 'cancelled';

  // Delivered orders are read-only: every editing affordance in this dialog
  // (header Edit, fulfillment toggle, right-rail status actions, driver
  // reassign) is already status-gated; this flag closes the last one — tag
  // add/remove — by swapping the editor for the shared read-only Tags section.
  const canEdit = order.status !== 'delivered';

  // Refunds can only be actioned against an order that actually captured
  // money. The order model has no explicit payment-captured flag, so gate on
  // a positive total only. The panel stays visible on undelivered orders so a
  // request filed before refunds became delivered-only can still be rejected;
  // creating one is gated inside the panel (`canCreate`). The panel
  // self-manages its refund list.
  const isRefundable = order.total > 0;

  const fullDriver = order.driver ? dummyDrivers.find(d => d.id === order.driver!.id) || null : null;

  // Geographic data captured by the wizard. The detail map mirrors what the
  // merchant saw on the Add-order Review step: pickup pin, every dropoff,
  // and the active driver — with the same pickup→dropoff route line.
  const pickupCoords = getPickupCoords(order);
  const stopCoords = useMemo(
    () => getStopCoords(order),
    [order.stops, order.dropoff, order.customer.name, order.customer.address],
  );
  const driverCoords = getDriverCoords(fullDriver);

  // Distance + ETA from the SAME shared hook the Orders list uses, so this
  // detail map's status-bar figure is identical to the list cell for the same
  // order (previously the map summed its own OSRM legs with a different cap +
  // last-stop-only route → the two surfaces disagreed). The hook returns null
  // for terminal orders, in which case the map shows no route figure — same as
  // the list. `[order]` is memoised so the hook's internal plan cache is stable
  // across re-renders.
  const routeEtaOrders = useMemo(() => [order], [order]);
  const routeInfoById = useOrderRouteEta(routeEtaOrders, dummyDrivers);
  const routeInfo = routeInfoById[order.id] ?? null;

  // Routes / center / bounds are built inside the shared DeliveryMap from
  // coords + status. The outer modal no longer needs the standalone route
  // results — the fullscreen overlay that consumed them was removed (M5);
  // DeliveryMap exposes its own fullscreen affordance inside the inline view.
  const hasMapData = pickupCoords != null || stopCoords.length > 0 || driverCoords != null;

  // Same coverage polygons the Add-Order map uses — the inline preview
  // here renders the merchant's service-area overlay so the operator
  // can see whether the customer is inside coverage at a glance.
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

  // Resolved props for the shared DeliveryMap. Same component the
  // Deliveries page and the Orders Track modal use, so the inline
  // preview here renders pixel-identically.
  const deliveryMapProps = useMemo(
    () => buildDeliveryMapProps({
      hasMapData,
      order,
      pickupCoords,
      stopCoords,
      driverCoords,
      fullDriver,
      merchantName: merchantBrand.name,
      merchantLogoUrl: merchantBrand.logoUrl,
      mapPolygons,
      onAssignDriver,
      distanceKm: routeInfo?.distance ?? null,
      etaMinutes: routeInfo?.eta ?? null,
    }),
    [hasMapData, order, pickupCoords, stopCoords, driverCoords, fullDriver, merchantBrand.name, merchantBrand.logoUrl, onAssignDriver, mapPolygons, routeInfo?.distance, routeInfo?.eta],
  );

  const isPage = variant === 'page';
  const outerClass = isPage
    ? 'dashboard-page min-h-screen'
    : 'fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm';
  const shellClass = isPage
    ? 'order-detail-modal-shell bg-white w-full overflow-hidden flex flex-col rounded-2xl border border-gray-100 shadow-sm'
    : 'order-detail-modal-shell bg-white w-full max-w-[96vw] h-[calc(100vh-2rem)] overflow-hidden flex flex-col rounded-[28px] border border-white/70 shadow-2xl';

  return (
    <div className={outerClass}>
      <div
        className={shellClass}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <HeaderBar
          order={order}
          currency={merchantBrand.currency}
          canPrintLabel={canPrintLabel}
          onClose={onClose}
          onEdit={onEdit}
          onDuplicate={onDuplicate}
          onPublish={onPublish}
          onPrint={onPrint}
          onPrintLabel={onPrintLabel}
          onSupport={() => setShowSupportTicket(true)}
        />

        {/* Two-column body */}
        <div className="grid flex-1 min-h-0 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(26rem,30rem)]">
          {/* Left column - All order details */}
          <div className="min-w-0 overflow-y-auto bg-white">
            <div className="p-5 lg:p-6 space-y-4">

              {/* Top cards: Route + Driver + Customer side by side */}
              <div className="grid grid-cols-3 gap-3">
                <RouteCard order={order} />
                <DriverCard
                  order={order}
                  dummyDrivers={dummyDrivers}
                  onAssignDriver={onAssignDriver}
                  goToDriver={goToDriver}
                />
                <CustomerCard
                  order={order}
                  goToCustomer={goToCustomer}
                />
              </div>

              {hasMapData && (
                <DeliveryRouteMap
                  mapCollapsed={mapCollapsed}
                  setMapCollapsed={setMapCollapsed}
                  deliveryMapProps={deliveryMapProps}
                />
              )}

              <RecipientCard order={order} />

              {/* Multi-stop list — only renders when stops.length > 1.
                  Single-stop orders keep the existing RecipientCard
                  layout. */}
              <StopsSection order={order} />

            {order.status === 'cancelled' && <CancelledBanner order={order} />}
            {order.status === 'failed' && <FailedBanner order={order} />}

            {/* Order Information */}
            <OrderInformation order={order} currency={merchantBrand.currency} />

            {/* Pending-only: flip Takeaway ↔ Store pickup before dispatch. */}
            {onReload && onToast && (
              <FulfillmentEditor order={order} onReload={onReload} onToast={onToast} />
            )}

            {canEdit ? (
              <TagEditor
                tags={order.tags}
                onChange={(newTags) => onTagUpdate(order.id, newTags)}
                // Handling flags (Fragile, Temperature sensitive, …) were picked
                // in the same wizard "Tags" strip but stored on `handling`; show
                // them here too so the Tags section matches what was selected.
                readOnlyTags={(order.parcel?.handling ?? []).map(tagChipLabel)}
              />
            ) : (
              // Delivered → same Tags section, minus add/remove (the shared
              // read-only component the customer order detail already uses).
              <OrderTagsSection
                tags={order.tags}
                readOnlyTags={(order.parcel?.handling ?? []).map(tagChipLabel)}
              />
            )}

            <NotesSection order={order} />

            <ParcelSection order={order} />

            {/* Every scan of this order's parcel: stage, answer, who, when. */}
            <ScansSection order={order} />

            <ItemsSection order={order} currency={merchantBrand.currency} />

            {/* Merchant rate-customer — completed orders with a linked
                customer. Shows the submitted score read-only once rated. */}
            <RateCustomerSection order={order} onReload={onReload} onToast={onToast} />

            {/* Refund management — create / approve / reject / mark refunded,
                wired to the live per-order refund endpoints. Shown below the
                totals so a refund is actioned in context of the amount paid.
                Hidden for orders with nothing captured to refund. */}
            {isRefundable && (
              <RefundManagementPanel
                orderId={Number(order.id)}
                orderTotal={order.total}
                currency={merchantBrand.currency}
                canCreate={order.status === 'delivered'}
              />
            )}

            {/* Server-side proof of delivery — single photo + timestamps
                from the driver-app POD endpoint. Renders whenever the
                driver has attached a photo, regardless of order status,
                so the merchant can verify the delivery from the same
                modal they use to manage the order. The legacy
                multi-photo + signature mock POD ($order.pod) is kept
                for seed data so the demo still shows the richer
                visual when present. */}
            {/* Delivery code — staff can read it out to a customer who has
                lost theirs; the driver is never shown it. */}
            {order.deliveryCodeRequired && (
              <DeliveryCodeCard
                audience="merchant"
                code={order.deliveryCode}
                confirmedAtIso={order.deliveryCodeConfirmedAtIso}
              />
            )}

            {order.podPhotoUrl && (
              <ServerPODSection
                photoUrl={resolvePodPhotoUrl(order.podPhotoUrl) ?? order.podPhotoUrl}
                deliveredAtIso={order.deliveredAtIso}
                completedAtIso={order.podCompletedAtIso}
              />
            )}
            {order.pod && <PODSection pod={order.pod} />}

            </div>
          </div>

          {/* Right rail */}
          <RightRail
            order={order}
            onStatusUpdate={onStatusUpdate}
            onAssignDriver={onAssignDriver}
            onFailOrder={onFailOrder}
            onPublish={onPublish}
          />
        </div>
      </div>

      {showSupportTicket && (
        <OrderSupportTicketModal
          order={order}
          onClose={() => setShowSupportTicket(false)}
          onToast={onToast}
        />
      )}
    </div>
  );
};
