import React from 'react';
import type { Delivery } from '../../../../../../data/mockDashboardData';
import { type MapMarker, type MapPolygon, type MapRoute } from '../../../../../../components/common/MapShell';
import DeliveryMap, { type DeliveryMapProps, type DeliveryMapStatus } from '../../../../../../components/common/DeliveryMap';
import OrderMapPanel from '../../../../../../components/common/OrderMapPanel';
import TrackingHeader from '../../../../../../components/common/TrackingHeader';
import { useTranslator } from '../../../../../../services/i18n';
import { normalizeOrderNumber } from '../../../../../../services/orders';

interface MapStatusBar {
  stops: number;
  distanceKm?: number;
  etaMinutes?: number;
  driver: null;
}

interface MapPanelProps {
  selectedDelivery: Delivery | null;
  selectedDeliveryMapProps: DeliveryMapProps | null;
  customerNamesById: Record<string, string>;
  /** All-active-deliveries pins for the aggregate/fleet view (no delivery
   *  selected). One pin per pickup/dropoff plus the driver's own "You" pin. */
  mapMarkers: MapMarker[];
  mapRoutes: MapRoute[];
  mapCenter: { lat: number; lng: number };
  fitBoundsPoints: Array<{ lat: number; lng: number }> | undefined;
  mapPolygons: MapPolygon[];
  legSummary: React.ReactNode;
  mapStatusBar: MapStatusBar | null;
  onMarkerClick: (markerId: string) => void;
  /** Width / visibility classes from the pane — on a phone the map and the
   *  list share the screen one at a time. */
  className?: string;
}

const MapPanel: React.FC<MapPanelProps> = ({
  className = 'w-[60%]',
  selectedDelivery,
  selectedDeliveryMapProps,
  customerNamesById,
  mapMarkers,
  mapRoutes,
  mapCenter,
  fitBoundsPoints,
  mapPolygons,
  onMarkerClick,
}) => {
  const { t } = useTranslator();
  return (
    <div className={`${className} min-h-0`}>
      {selectedDeliveryMapProps && selectedDelivery ? (
        // Selected mode — the shared DeliveryMap (viewerRole=driver) with
        // the white TrackingHeader strip, so it matches the merchant Track
        // modal + customer tracking page pixel-for-pixel.
        <div className="flex h-full flex-col">
          <TrackingHeader
            orderNumber={normalizeOrderNumber(selectedDelivery.orderId)}
            customerName={customerNamesById[selectedDelivery.id] ?? selectedDelivery.dropoff?.address?.split(',')[0] ?? null}
            status={selectedDelivery.status as DeliveryMapStatus}
          />
          <div className="min-h-0 flex-1">
            <DeliveryMap {...selectedDeliveryMapProps} hideHeader />
          </div>
        </div>
      ) : mapMarkers.length > 0 ? (
        // Aggregate/fleet mode — one pin per active assignment (no single
        // order, so no route legs / route-summary card, per the maps
        // inventory). The driver scans the whole board and taps a pin to
        // open that delivery. Uses the shared OrderMapPanel so the chrome
        // (blue header, LIVE pill, zoom, layers, GPS recenter, fullscreen)
        // matches every other surface.
        <OrderMapPanel
          markers={mapMarkers}
          routes={mapRoutes}
          center={mapCenter}
          fitBounds={fitBoundsPoints}
          polygons={mapPolygons}
          myLocation
          onMarkerClick={(marker) => onMarkerClick(marker.id)}
          title={t('driver.deliveries.liveTracking')}
        />
      ) : (
        <div className="flex h-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex shrink-0 items-center border-b border-[#1e3d8f] bg-[#2548AB] px-3 py-2">
            <h2 className="text-[12px] font-semibold text-white">{t('driver.deliveries.liveTracking')}</h2>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center bg-gray-50 px-6 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#2548AB]/10 text-[#2548AB]">
              <svg className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-1.447-.894L15 9m0 8V9m0 0L9 7" />
              </svg>
            </div>
            <p className="text-[13px] font-semibold text-gray-800">{t('driver.deliveries.noActive')}</p>
            <p className="mt-1 max-w-[260px] text-[12px] text-gray-500">
              {t('driver.deliveries.noActiveHint')}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default MapPanel;
