import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { MapMarker } from './MapShell';
import { lazyPage } from './lazyPage';
import RouteFallback from './RouteFallback';
import { useMerchantMapProvider } from '../../services/mapProviderStore';

// The map code is large and only needed once someone opens a map, so it is
// fetched on first use instead of shipping with every page of the app.
const MapShell = lazyPage(() => import('./MapShell'));
const MapPickerModal = lazyPage(() => import('./MapPickerModal'), {
  fallback: (
    <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/40">
      <RouteFallback />
    </div>
  ),
});

/**
 * Singleton modal host for "view a pinned location" and "pick a location
 * on the map" flows. Lets every call-site swap its inline `MapPickerModal`
 * mount or embedded `MapShell` preview for a one-liner against
 * `useMapModal()`, so the heavy map only ever mounts once and overlays the
 * whole app.
 *
 * Phase 2A of the map-consolidation plan — the contract here is the API
 * Wave 2 agents consume; do not change the surface without updating those
 * call-sites in the same change.
 */

/* ------------------------------------------------------------------ */
/*  Public contract                                                    */
/* ------------------------------------------------------------------ */

interface ViewerArgs {
  lat: number;
  lng: number;
  address?: string;
  title?: string;
}

interface PickerArgs {
  initialLat?: number;
  initialLng?: number;
  initialAddress?: string;
  title?: string;
  onConfirm: (result: { lat: number; lng: number; address: string }) => void;
}

interface MapModalContextValue {
  openLocationViewer: (args: ViewerArgs) => void;
  openPinPicker: (args: PickerArgs) => void;
  closeAll: () => void;
}

const MapModalContext = createContext<MapModalContextValue | null>(null);

export function useMapModal(): MapModalContextValue {
  const ctx = useContext(MapModalContext);
  if (!ctx) {
    throw new Error('useMapModal must be used within a MapModalProvider');
  }
  return ctx;
}

/* ------------------------------------------------------------------ */
/*  Viewer modal — read-only "show me this pinned location"            */
/* ------------------------------------------------------------------ */

interface LocationViewerProps {
  lat: number;
  lng: number;
  address?: string;
  title?: string;
  onClose: () => void;
}

const LocationViewer: React.FC<LocationViewerProps> = ({ lat, lng, address, title, onClose }) => {
  const provider = useMerchantMapProvider();

  const markers = useMemo<MapMarker[]>(() => [{
    id: 'viewer-pin',
    lat,
    lng,
    type: 'dropoff',
  }], [lat, lng]);

  const center = useMemo(() => ({ lat, lng }), [lat, lng]);
  const googleMapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;

  return (
    <div
      className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Location'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[80rem] max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-gray-900 shadow-2xl overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="border-b border-gray-100 dark:border-gray-800 px-5 py-3 flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <h2 className="text-[14px] font-semibold text-gray-900 dark:text-gray-100 truncate">
              {title || 'Location'}
            </h2>
            {address ? (
              <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{address}</p>
            ) : (
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                {lat.toFixed(5)}, {lng.toFixed(5)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:text-gray-200 dark:hover:bg-gray-800 transition-colors"
            aria-label="Close location viewer"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 relative min-h-[60vh] bg-gray-100 dark:bg-gray-800">
          {/* MapShell (read-only) rather than a raw MapContainer so the
              viewer inherits the standard right-edge chrome — zoom +/- and
              GPS "use my location" — that every other map surface has. Layer
              panel is off: there is only a single pin to look at. */}
          <MapShell
            provider={provider}
            center={center}
            zoom={15}
            markers={markers}
            layerToggle={false}
            myLocation
            wrapperClassName="absolute inset-0"
          />
        </div>

        <div className="border-t border-gray-100 dark:border-gray-800 px-5 py-3 flex items-center justify-between gap-3 shrink-0">
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[12px] font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
          >
            Open in Google Maps
          </a>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-[12px] font-medium bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Provider                                                           */
/* ------------------------------------------------------------------ */

interface ViewerState extends ViewerArgs {}
interface PickerState extends PickerArgs {}

export const MapModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [viewerState, setViewerState] = useState<ViewerState | null>(null);
  const [pickerState, setPickerState] = useState<PickerState | null>(null);

  const openLocationViewer = useCallback((args: ViewerArgs) => {
    setViewerState(args);
  }, []);

  const openPinPicker = useCallback((args: PickerArgs) => {
    setPickerState(args);
  }, []);

  const closeAll = useCallback(() => {
    setViewerState(null);
    setPickerState(null);
  }, []);

  const value = useMemo<MapModalContextValue>(() => ({
    openLocationViewer,
    openPinPicker,
    closeAll,
  }), [openLocationViewer, openPinPicker, closeAll]);

  return (
    <MapModalContext.Provider value={value}>
      {children}
      {viewerState && (
        <LocationViewer
          lat={viewerState.lat}
          lng={viewerState.lng}
          address={viewerState.address}
          title={viewerState.title}
          onClose={() => setViewerState(null)}
        />
      )}
      {pickerState && (
        <MapPickerModal
          open
          title={pickerState.title}
          initialPoint={
            pickerState.initialLat != null && pickerState.initialLng != null
              ? { lat: pickerState.initialLat, lng: pickerState.initialLng }
              : null
          }
          initialAddress={pickerState.initialAddress ?? null}
          onCancel={() => setPickerState(null)}
          onConfirm={(result) => {
            // Snapshot the callback before clearing — clearing first would
            // unmount the picker and discard the consumer's callback ref
            // mid-call on slower devices.
            const cb = pickerState.onConfirm;
            setPickerState(null);
            cb({ lat: result.lat, lng: result.lng, address: result.address });
          }}
        />
      )}
    </MapModalContext.Provider>
  );
};

export default MapModalProvider;
