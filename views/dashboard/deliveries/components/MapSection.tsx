import React from 'react';
import DeliveryMap, { type DeliveryMapProps } from '../../../../components/common/DeliveryMap';
import { type MapPolygon } from '../../../../components/common/MapShell';
import type { Delivery } from '../../../../data/mockDashboardData';

interface MapSectionProps {
  selectedDelivery: Delivery | null;
  /** When a delivery is selected, the parent supplies the resolved
   *  warehouse/customer/driver coords + status here and we render the
   *  shared `DeliveryMap` so this page renders identically to the Orders
   *  Track modal. No delivery selected → an empty-state prompt. */
  selectedDeliveryProps?: DeliveryMapProps | null;
  onReassign: (delivery: Delivery) => void;
  /** Google traffic overlay (green/yellow/red road tinting) — same as
   *  the Add Order wizard. The selected path inherits via
   *  `selectedDeliveryProps.showTraffic`. */
  showTraffic?: boolean;
  /** Service-area / coverage polygons. Same shape the Add-Order map
   *  uses; rendered behind markers so the dispatcher sees coverage
   *  context. */
  polygons?: MapPolygon[];
  /** Show the GPS recenter button so the dispatcher can fly the
   *  camera to their own location. */
  myLocation?: boolean;
  /** Right-aligned slot inside the blue "Live tracking" header bar.
   *  Used by the parent to drop in page-level controls (the
   *  Expand / Collapse fullmap toggle) so they live with the header
   *  instead of floating below it. */
  headerAction?: React.ReactNode;
  /** Suppress every header chrome MapSection would otherwise render —
   *  the blue "Live tracking" bar in the empty-state branch AND the
   *  DeliveryMap's own header in the selected branch. The parent
   *  paints its own header above the map (used by Deliveries fullmap
   *  mode to match the Track modal's white top bar). */
  hideHeader?: boolean;
}

/**
 * Merchant deliveries map. Two modes:
 *
 *   - No selected delivery: renders a lightweight "Select a delivery"
 *     prompt and mounts NO map at all, so simply opening the Deliveries
 *     page issues zero map-tile / traffic / Directions requests. The map
 *     only loads once the dispatcher picks a delivery to track.
 *   - Selected delivery: renders the shared `DeliveryMap` so the visual
 *     output matches the Orders Track modal exactly. The parent supplies
 *     the resolved warehouse/customer/driver coords + status; DeliveryMap
 *     handles markers, routes, status bar, and ended-state overlays.
 */
const MapSection: React.FC<MapSectionProps> = ({
  selectedDelivery,
  selectedDeliveryProps,
  onReassign,
  showTraffic,
  polygons,
  myLocation,
  headerAction,
  hideHeader,
}) => {
  // Selected mode — defer to the shared DeliveryMap so this page mirrors
  // the Track modal pixel-for-pixel. The page-level `headerAction`
  // (Expand / Collapse fullmap toggle) overlays the DeliveryMap's
  // built-in blue header so the dispatcher sees one consistent control
  // group at top-right whether or not a delivery is selected.
  if (selectedDelivery && selectedDeliveryProps) {
    return (
      <div className="relative h-full w-full">
        <DeliveryMap
          {...selectedDeliveryProps}
          showTraffic={selectedDeliveryProps.showTraffic ?? showTraffic}
          onReassignDriver={selectedDeliveryProps.onReassignDriver ?? (() => onReassign(selectedDelivery))}
          polygons={selectedDeliveryProps.polygons ?? polygons}
          myLocation={selectedDeliveryProps.myLocation ?? myLocation}
          hideHeader={hideHeader || selectedDeliveryProps.hideHeader}
          // Split mode (header shown + the page's own Expand button overlaid on
          // top of it): suppress OrderMapPanel's built-in header fullscreen
          // toggle so the two controls don't stack. Full mode (hideHeader) keeps
          // fullscreen via MapShell's camera-stack toggle + the Collapse header.
          disableFullscreen={!hideHeader && !!headerAction}
        />
        {!hideHeader && headerAction && (
          <div className="pointer-events-none absolute right-3 top-2 z-30 flex items-center gap-2">
            <div className="pointer-events-auto">{headerAction}</div>
          </div>
        )}
      </div>
    );
  }

  // No delivery selected — the live map is intentionally NOT mounted, so
  // landing on the Deliveries page issues zero map-tile / traffic / Directions
  // requests. The dispatcher gets a lightweight prompt; the map (and its
  // network load) only spins up once they pick a delivery to track (the
  // selected branch above). This mirrors the Completed-delivery behaviour,
  // where the map is likewise suppressed. No `headerAction` (Expand) here —
  // a fullscreen map is meaningless with nothing to show.
  return (
    <div className={`flex h-full flex-col overflow-hidden bg-white ${hideHeader ? '' : 'rounded-xl border border-gray-200 shadow-sm'}`}>
      {!hideHeader && (
        <div className="flex shrink-0 items-center justify-between border-b border-[#1e3d8f] bg-[#2548AB] px-3 py-2">
          <h2 className="text-[12px] font-semibold text-white">Live tracking</h2>
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-[#2548AB]">
          <svg className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
          </svg>
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-gray-900">Select a delivery to track</h3>
          <p className="mx-auto max-w-xs text-[12px] leading-relaxed text-gray-500">
            Choose a delivery from the list to load its live route and driver location on the map.
          </p>
        </div>
      </div>
    </div>
  );
};

export default MapSection;
