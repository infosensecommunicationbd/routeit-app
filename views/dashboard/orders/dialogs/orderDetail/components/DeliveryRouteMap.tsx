import React from 'react';
import DeliveryMap, { type DeliveryMapProps } from '../../../../../../components/common/DeliveryMap';

interface DeliveryRouteMapProps {
  mapCollapsed: boolean;
  setMapCollapsed: (updater: (v: boolean) => boolean) => void;
  deliveryMapProps: DeliveryMapProps | null;
}

// Embedded delivery map — same pickup → dropoff → driver view
// the merchant saw on the Add-order Review step. Only renders
// when the order carries real coordinates; legacy rows without
// geographic data fall through. The outer card carries the
// "Delivery route" label + the Expand chip (which opens the
// fullscreen overlay below); the inner DeliveryMap suppresses
// its own blue header (`hideHeader`) so the two don't stack.
// Layer toggles, route summary card, status strip and route
// rendering still come from the shared MapShell stack so this
// preview matches Add Order / Deliveries / Track pixel-for-pixel.
export const DeliveryRouteMap: React.FC<DeliveryRouteMapProps> = ({ mapCollapsed, setMapCollapsed, deliveryMapProps }) => {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.553 2.776A1 1 0 0022 18.882V8.118a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>
          <h4 className="text-[13px] font-semibold text-gray-900">Delivery route</h4>
        </div>
        {/* Right-side icon button — Show/Hide map (collapse).
         *  The standalone fullscreen overlay was removed (M5);
         *  DeliveryMap exposes its own fullscreen affordance
         *  inside the inline preview. */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMapCollapsed((v) => !v)}
            aria-expanded={!mapCollapsed}
            aria-label={mapCollapsed ? 'Show map' : 'Hide map'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 transition-colors hover:border-gray-300 hover:bg-gray-50"
            title={mapCollapsed ? 'Show map' : 'Hide map'}
          >
            <svg
              className={`h-4 w-4 transition-transform ${mapCollapsed ? '' : 'rotate-180'}`}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>
      </div>
      {!mapCollapsed && (
        <div className="h-[440px] lg:h-[520px]">
          {deliveryMapProps && (
            <DeliveryMap
              {...deliveryMapProps}
              hideHeader
            />
          )}
        </div>
      )}
    </div>
  );
};
