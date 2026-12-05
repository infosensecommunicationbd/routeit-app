import React, { useCallback, useState } from 'react';

/**
 * Table zoom control — a compact −/percent/+ pill that scales a data table's
 * body up or down. The scaling itself is a CSS `zoom` on the table container
 * (see `DataTable`), so it works on any table regardless of how its cells are
 * styled: text, avatars, badges, and row height all grow/shrink together.
 *
 * `useTableZoom` owns the level + localStorage persistence (per table, keyed by
 * the caller); `TableZoomControl` is the presentational pill. Split so the same
 * hook can drive a raw `<table>` surface later if one ever needs zoom.
 */

// Discrete zoom stops. 100% is the neutral default; the range gives roughly
// "fit more rows" (down to 70%) and "easier to read" (up to 150%).
export const ZOOM_LEVELS = [0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.5] as const;
const DEFAULT_ZOOM = 1;

const readSavedZoom = (storageKey: string): number => {
  if (typeof window === 'undefined') return DEFAULT_ZOOM;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_ZOOM;
    const parsed = Number(raw);
    // Only honor a value that's one of our known stops — guards against a
    // stale/hand-edited entry leaving a table at some arbitrary scale.
    return (ZOOM_LEVELS as readonly number[]).includes(parsed) ? parsed : DEFAULT_ZOOM;
  } catch {
    return DEFAULT_ZOOM;
  }
};

const writeSavedZoom = (storageKey: string, zoom: number) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, String(zoom));
  } catch {
    /* storage disabled or over quota — non-fatal, the in-memory level still applies */
  }
};

export interface TableZoomApi {
  zoom: number;
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
  canZoomIn: boolean;
  canZoomOut: boolean;
}

export function useTableZoom(storageKey: string): TableZoomApi {
  const [zoom, setZoom] = useState<number>(() => readSavedZoom(storageKey));

  const setAndPersist = useCallback((next: number) => {
    setZoom(next);
    writeSavedZoom(storageKey, next);
  }, [storageKey]);

  const currentIndex = ZOOM_LEVELS.indexOf(zoom as (typeof ZOOM_LEVELS)[number]);
  const idx = currentIndex === -1 ? ZOOM_LEVELS.indexOf(DEFAULT_ZOOM) : currentIndex;

  const zoomIn = useCallback(() => {
    setAndPersist(ZOOM_LEVELS[Math.min(idx + 1, ZOOM_LEVELS.length - 1)]);
  }, [idx, setAndPersist]);
  const zoomOut = useCallback(() => {
    setAndPersist(ZOOM_LEVELS[Math.max(idx - 1, 0)]);
  }, [idx, setAndPersist]);
  const reset = useCallback(() => setAndPersist(DEFAULT_ZOOM), [setAndPersist]);

  return {
    zoom,
    zoomIn,
    zoomOut,
    reset,
    canZoomIn: idx < ZOOM_LEVELS.length - 1,
    canZoomOut: idx > 0,
  };
}

const stepBtnClass =
  'flex h-8 w-7 items-center justify-center text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-500';

export const TableZoomControl: React.FC<TableZoomApi> = ({ zoom, zoomIn, zoomOut, reset, canZoomIn, canZoomOut }) => (
  <div className="inline-flex items-center rounded-lg border border-gray-200 bg-white" role="group" aria-label="Table zoom">
    <button
      type="button"
      onClick={zoomOut}
      disabled={!canZoomOut}
      title="Zoom out"
      aria-label="Zoom out"
      className={`${stepBtnClass} rounded-l-lg`}
    >
      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14" />
      </svg>
    </button>
    <button
      type="button"
      onClick={reset}
      disabled={zoom === DEFAULT_ZOOM}
      title="Reset zoom to 100%"
      aria-label={`Zoom ${Math.round(zoom * 100)} percent, reset to 100%`}
      className="h-8 w-[3.25rem] border-x border-gray-200 text-center text-[12px] font-semibold tabular-nums text-gray-600 transition-colors hover:text-gray-900 disabled:cursor-default disabled:hover:text-gray-600"
    >
      {Math.round(zoom * 100)}%
    </button>
    <button
      type="button"
      onClick={zoomIn}
      disabled={!canZoomIn}
      title="Zoom in"
      aria-label="Zoom in"
      className={`${stepBtnClass} rounded-r-lg`}
    >
      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
      </svg>
    </button>
  </div>
);

export default TableZoomControl;
