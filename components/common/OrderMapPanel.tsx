import React, { useEffect, useState } from 'react';
import MapShell, {
  type MapMarker,
  type MapPolygon,
  type MapRoute,
  type MapShellSearchBar,
  type MapShellStatusBar,
} from './MapShell';
import type { MapProviderSlug } from './MapContainer';

/*
 * Shared map panel used by every "live order map" surface in the app:
 *   - merchant DeliveriesView (via MapSection)
 *   - driver DriverDeliveriesPane
 *   - customer CustomerOrderTrackingView
 *
 * Why one component:
 *   The three modulars all render the SAME order data (pickup +
 *   dropoff + driver markers, optional route line) and should look
 *   identical — same blue header, same "LIVE" pulse, same fullscreen
 *   toggle, same map body. Previously each side built its own wrapper
 *   around MapShell, and the styling drifted (customer/driver had no
 *   header at all). This component is the canonical wrapper so a
 *   change on the merchant side automatically propagates to the
 *   storefront and driver app.
 *
 * Scope:
 *   Just the visual chrome + MapShell. Marker/route construction
 *   stays with the caller because each side has a slightly different
 *   data source (mock orders, driver-self orders, customer-self
 *   orders) and a different selection model. The `children` slot lets
 *   callers overlay their own panels (e.g. DeliveryDetailPanel on the
 *   merchant map) without forking the component.
 */

export interface OrderMapPanelProps {
  /** Explicit map-provider override forwarded to MapShell. Omitted on
   *  authenticated surfaces (MapShell falls back to the merchant's hydrated
   *  preference); set by the public tracking page, which carries the tenant
   *  provider in its payload. */
  provider?: MapProviderSlug;
  /** Markers rendered on the map (driver / pickup / dropoff). */
  markers: MapMarker[];
  /** Optional route lines — typically driver→pickup + pickup→dropoff. */
  routes?: MapRoute[];
  /** Initial center; falls back to the first marker if omitted. */
  center?: { lat: number; lng: number };
  /** Optional bounds to fit on first render (e.g. all stops in view). */
  fitBounds?: Array<{ lat: number; lng: number }>;
  /** Bump to force a re-fit/re-center even when the points are unchanged
   *  (e.g. "Navigate to pickup"). Forwarded to the renderer. */
  recenterNonce?: number;
  /** Marker click — caller decides what to do (open a detail panel,
   *  navigate to a route, etc.). */
  onMarkerClick?: (marker: MapMarker) => void;
  /** Fullscreen overlay content. Rendered on top of the map only when
   *  `isFullscreen` is true. Used by the merchant view to float a
   *  delivery detail panel over the map. */
  fullscreenOverlay?: React.ReactNode;
  /** Pill text to the right of the title. Defaults to "LIVE". */
  liveLabel?: string;
  /** Override the title shown in the blue header bar. */
  title?: string;
  /** Disable the fullscreen toggle entirely (e.g. embedded panels). */
  disableFullscreen?: boolean;
  /** Hide the blue header bar entirely (title + LIVE pill + fullscreen
   *  toggle). Used when the parent already supplies its own header
   *  chrome (e.g. OrderDetailModal's fullscreen overlay shows the order
   *  number + close button at the top, so the panel's own bar would
   *  duplicate that real estate). The map body still fills the
   *  container; just the bar is suppressed. */
  hideHeader?: boolean;
  /** Hide the layer-toggle floating panel inside MapShell. */
  hideLayerToggle?: boolean;
  /** Forwarded to MapShell — overlays Google's live traffic layer.
   *  Off by default; the merchant Deliveries view enables it so the
   *  active driver leg shares the same green/yellow/red road tinting
   *  the Add-Order wizard already uses. */
  showTraffic?: boolean;
  /** Floating top-left card. Used by the Deliveries map to show a
   *  per-leg "Route summary" (distance + ETA) matching Add-Order. */
  topLeftAction?: React.ReactNode;
  /** Bottom dark status bar (Stops · Distance · ETA · driver chip).
   *  Same as Add-Order's. Hidden when null/omitted. */
  statusBar?: MapShellStatusBar | null;
  /** Service-area / coverage polygons. Forwarded to MapShell so every
   *  live-order map shows the same coverage overlay the Add-Order
   *  wizard uses for out-of-zone validation. */
  polygons?: MapPolygon[];
  /** Driver-supply heatmap data. Used by the Deliveries dispatch view
   *  to show online-driver density behind the active route lines.
   *  Tracking surfaces typically leave this null. */
  heatmapPoints?: Array<{ lat: number; lng: number; weight?: number }>;
  /** Show the GPS recenter button (bottom-right). Useful for the
   *  Deliveries dispatcher and the driver app where the operator
   *  often wants to recenter on themselves. Tracking surfaces leave
   *  this off. */
  myLocation?: boolean | { onPick: (point: { lat: number; lng: number }) => void };
  /** Floating top-center search-on-map chip. Forwarded to MapShell
   *  so a tracking map can let the operator type an address to fly
   *  the camera (no-op on read-only customer surfaces). */
  searchBar?: MapShellSearchBar | null;
}

const DEFAULT_CENTER = { lat: 40.7128, lng: -74.0060 };

const OrderMapPanel: React.FC<OrderMapPanelProps> = ({
  provider,
  markers,
  routes,
  center,
  fitBounds,
  recenterNonce,
  onMarkerClick,
  fullscreenOverlay,
  liveLabel = 'LIVE',
  title = 'Live tracking',
  disableFullscreen = false,
  hideHeader = false,
  hideLayerToggle = false,
  showTraffic = false,
  topLeftAction,
  statusBar = null,
  polygons,
  heatmapPoints,
  myLocation = false,
  searchBar = null,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!isFullscreen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isFullscreen]);

  // Choose a reasonable starting center when the caller doesn't supply
  // one — pick the first marker so the map opens framed on real data
  // rather than the default New York coords.
  const resolvedCenter = center
    ?? (markers[0] ? { lat: markers[0].lat, lng: markers[0].lng } : DEFAULT_CENTER);

  const mapContent = (
    <div
      className={`flex flex-col overflow-hidden ${
        isFullscreen
          ? 'h-full'
          : hideHeader
            ? 'h-full'
            : 'h-full rounded-xl shadow-sm border border-gray-200'
      }`}
    >
      {/* Header — same blue bar across merchant / driver / customer.
          Suppressed when the parent supplies its own chrome (set
          `hideHeader`) so we don't stack two title bars on top of
          each other (e.g. OrderDetailModal's fullscreen overlay
          already shows the order number + close button at the top). */}
      {!hideHeader && (
        <div className="px-3 py-2 bg-[#2548AB] flex items-center justify-between border-b border-[#1e3d8f] shrink-0">
          <div className="flex items-center gap-2">
            <h2 className="text-[12px] font-semibold text-white">{title}</h2>
            <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-400/10 px-1.5 py-0.5 rounded-full">
              <span className="flex h-1.5 w-1.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-400" />
              </span>
              {liveLabel}
            </span>
          </div>
          {!disableFullscreen && (
            <button
              onClick={() => setIsFullscreen((f) => !f)}
              className="w-6 h-6 rounded flex items-center justify-center text-white/60 hover:text-white hover:bg-[#1e3d8f] transition-colors"
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen map'}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                {isFullscreen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" />
                )}
              </svg>
            </button>
          )}
        </div>
      )}

      {/* Map body */}
      <div className="flex-1 relative overflow-hidden select-none">
        <MapShell
          provider={provider}
          center={resolvedCenter}
          zoom={13}
          markers={markers}
          routes={routes}
          polygons={polygons}
          heatmapPoints={heatmapPoints}
          fitBounds={fitBounds}
          recenterNonce={recenterNonce}
          onMarkerClick={onMarkerClick}
          layerToggle={!hideLayerToggle}
          showTraffic={showTraffic}
          topLeftAction={topLeftAction}
          statusBar={statusBar}
          searchBar={searchBar}
          myLocation={myLocation}
          // The fullscreen toggle normally lives in the blue header. When the
          // parent hides that header (embedded previews: Order detail, driver
          // pane, customer tracking), route the toggle into MapShell's
          // right-edge camera stack instead so the control is never lost —
          // unless the surface opted out of fullscreen entirely.
          onFullscreenToggle={hideHeader && !disableFullscreen ? () => setIsFullscreen((f) => !f) : undefined}
          isFullscreen={isFullscreen}
          className="w-full h-full"
          style={{ minHeight: '100%' }}
        />

        {isFullscreen && fullscreenOverlay}
      </div>
    </div>
  );

  if (isFullscreen) {
    // z-[60] sits above the standard z-50 modal layer (OrderDetailModal,
    // CustomerDetailModal, etc.). Without that, clicking the
    // fullscreen toggle inside a modal would try to render the
    // fullscreen map underneath the modal's backdrop and the user
    // would just see the same nested view they came from.
    return <div className="fixed inset-0 z-60 bg-[#1a1a2e]">{mapContent}</div>;
  }
  return mapContent;
};

export default OrderMapPanel;
