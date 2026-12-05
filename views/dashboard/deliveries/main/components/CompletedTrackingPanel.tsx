import React from 'react';

/**
 * Drop-in replacement for the live map pane on completed deliveries.
 *
 * Completed orders have nothing left to track, so we deliberately do NOT
 * mount the Google Map (no tiles, no Directions/route network calls) — the
 * dispatcher only needs confirmation the run is done. This keeps the right
 * column's framing identical to the live map pane (same 60% width + rounded
 * card chrome) so the board layout doesn't collapse, but renders a static
 * "Delivered" state instead of a map. The performance win is the whole point:
 * scrolling the Completed list never spins up a map per selection.
 */
const CompletedTrackingPanel: React.FC = () => (
  <div className="relative flex w-full lg:w-[60%] h-[60vh] lg:h-auto min-h-0 flex-col">
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      {/* Header mirrors the live pane's bar, recoloured to the completed
          (emerald) state so it reads as "done" rather than "tracking". */}
      <div className="flex shrink-0 items-center justify-between border-b border-emerald-700/20 bg-emerald-600 px-3 py-2">
        <h2 className="text-[12px] font-semibold text-white">Delivery complete</h2>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/90">
          <span className="h-1.5 w-1.5 rounded-full bg-white/90" />
          Delivered
        </span>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center bg-gray-50 px-6 text-center">
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="text-[13px] font-semibold text-gray-800">Delivered successfully</p>
        <p className="mt-1 max-w-[280px] text-[12px] text-gray-500">
          This delivery is complete, so live tracking is turned off. Select an active delivery to see it on the map.
        </p>
      </div>
    </div>
  </div>
);

export default CompletedTrackingPanel;
