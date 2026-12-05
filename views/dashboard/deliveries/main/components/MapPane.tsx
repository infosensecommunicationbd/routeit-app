import React from 'react';
import type { Delivery } from '../../../../../data/mockDashboardData';
import type { MapPolygon } from '../../../../../components/common/MapShell';
import type { DeliveryMapProps, DeliveryMapStatus } from '../../../../../components/common/DeliveryMap';
import TrackingHeader from '../../../../../components/common/TrackingHeader';
import MapSection from '../../components/MapSection';
import { normalizeOrderNumber } from '../../../../../services/orders';
import type { DeliveryCustomerKey } from '../types';

interface MapPaneProps {
  mapMode: 'split' | 'full';
  setMapMode: (m: 'split' | 'full') => void;
  selectedDelivery: Delivery | null;
  deliveryCustomers: Record<string, DeliveryCustomerKey>;

  // MapSection passthrough
  selectedDeliveryProps: DeliveryMapProps | null;
  onReassign: (d: Delivery) => void;
  polygons: MapPolygon[];
}

const MapPane: React.FC<MapPaneProps> = ({
  mapMode,
  setMapMode,
  selectedDelivery,
  deliveryCustomers,
  selectedDeliveryProps,
  onReassign,
  polygons,
}) => (
  <div
    className={`${
      mapMode === 'full'
        ? 'fixed inset-0 z-50 bg-white'
        : 'relative w-full lg:w-[60%] h-[60vh] lg:h-auto min-h-0'
    } flex flex-col`}
  >
    {/* Fullmap mode — render the same white top bar the Orders Track
        modal uses (Tracking · #order · customer · status + Copy
        tracking link + Collapse) so the dispatcher gets the same
        focused-map chrome whether they opened the Track modal from
        Orders OR expanded the map from Deliveries. The MapSection
        below hides its own blue header in this mode. */}
    {mapMode === 'full' && selectedDelivery && (
      <TrackingHeader
        orderNumber={normalizeOrderNumber(selectedDelivery.orderId)}
        customerName={deliveryCustomers[selectedDelivery.id]?.name ?? selectedDelivery.dropoff?.address?.split(',')[0] ?? null}
        status={selectedDelivery.status as DeliveryMapStatus}
        trackingUrl={selectedDelivery.trackingUrl ?? null}
        onCollapse={() => setMapMode('split')}
      />
    )}

    <div className="min-h-0 flex-1">
      <MapSection
        selectedDelivery={selectedDelivery}
        selectedDeliveryProps={selectedDeliveryProps}
        onReassign={onReassign}
        showTraffic
        polygons={polygons}
        myLocation
        hideHeader={mapMode === 'full'}
        headerAction={mapMode === 'full' ? undefined : (
          /* Split mode — Expand toggle lives inside the blue Live
             tracking header bar. Fullmap mode replaces this whole
             bar with the white track-modal header above. */
          <button
            type="button"
            onClick={() => setMapMode('full')}
            aria-label="Expand map"
            title="Expand map"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/30 bg-white/10 text-white transition hover:bg-white/20"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" />
            </svg>
          </button>
        )}
      />
    </div>
    {/* Delivered / failed overlays now live inside DeliveryMap so the
        Track modal and this page render the same ended-state visual. */}
  </div>
);

export default MapPane;
