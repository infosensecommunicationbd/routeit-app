/**
 * RouteSummaryCard — the floating "Route summary" card shown in the
 * top-left of every map surface that has 2+ stops on it. Add Order
 * paints it on the Route step, Deliveries / Order Details / Track
 * modal paint it whenever a delivery has at least one pickup + one
 * dropoff resolved.
 *
 * The card has two states:
 *   collapsed  — one line: "Route summary · 3.4 km · 14 min"
 *   expanded   — per-leg breakdown with a coloured sequence chip:
 *                  1  Driver → Pickup        3.4 km · 14 min
 *                  2  Pickup → Stop 1: Anna  1.2 km · 5 min
 *
 * The collapsed/expanded preference persists across map surfaces
 * (localStorage key `routeit_route_summary_collapsed`) so the merchant
 * doesn't have to re-collapse it on every page.
 */

import React, { useCallback, useState } from 'react';
import { formatRouteDistance, formatRouteDuration } from '../../utils/formatRouteSummary';

export interface RouteSummaryLeg {
  id: string;
  /** Display label, e.g. `Driver → Pickup` or `Pickup → Stop 1: Anna · Urgent`. */
  label: string;
  /** Sequence number rendered in the leading coloured chip (1-based). */
  sequence: number;
  /** Chip background colour. Match it to the leg's stroke colour on the
   *  map so the user can connect chip → line. */
  color: string;
  distanceKm?: number | null;
  durationMin?: number | null;
  /** Optional traffic-adjusted duration. When set and >= durationMin + 1,
   *  the card shows it as the headline ETA with a `free-flow Xm` line
   *  underneath; otherwise only `durationMin` renders. */
  trafficMin?: number | null;
  /** True when this leg is a straight-line estimate (no road route yet);
   *  the distance renders with a leading "≈". */
  approximate?: boolean;
  /** True for the driver's approach to the pickup. It keeps its own row and
   *  ETA but is left out of the headline distance, because an order's
   *  distance is pickup → drop-off only (see utils/orderTripDistance). */
  approach?: boolean;
}

export interface RouteSummaryCardProps {
  legs: RouteSummaryLeg[];
  /** Optional inline note rendered below the legs (e.g. "Finding road
   *  route…" while OSRM hasn't responded yet, or "Road route unavailable.
   *  Line hidden." when a leg degraded to fallback). */
  note?: { text: string; tone: 'info' | 'warn' } | null;
}

const STORAGE_KEY = 'routeit_route_summary_collapsed';

const readCollapsed = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

const RouteSummaryCard: React.FC<RouteSummaryCardProps> = ({ legs, note = null }) => {
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed);

  const toggle = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      } catch {
        // localStorage may be blocked — collapse state is best-effort.
      }
      return next;
    });
  }, []);

  if (legs.length === 0) return null;

  // Distance counts the trip only; the approach leg stays in the ETA total.
  const tripLegs = legs.filter((l) => !l.approach);
  const totalDistanceKm = tripLegs.reduce((s, l) => s + (l.distanceKm ?? 0), 0);
  const totalApproximate = tripLegs.some((l) => l.approximate);
  const totalTrafficMin = legs.reduce(
    (s, l) => s + (l.trafficMin ?? l.durationMin ?? 0),
    0,
  );

  const renderEtaPair = (durationMin?: number | null, trafficMin?: number | null) => {
    const headlineMin = trafficMin ?? durationMin;
    const headline = formatRouteDuration(headlineMin);
    const padded = trafficMin != null && durationMin != null && trafficMin - durationMin >= 1;
    return (
      <div className="flex flex-col items-end leading-tight">
        <span className="text-[11px] font-semibold tabular-nums text-gray-700">{headline}</span>
        {padded && (
          <span className="text-[10px] tabular-nums text-gray-400">
            free-flow {formatRouteDuration(durationMin)}
          </span>
        )}
      </div>
    );
  };

  return (
    <div
      data-no-sentence-case="true"
      className={`rounded-xl border border-gray-200 bg-white/95 shadow-md backdrop-blur ${
        collapsed ? 'px-3 py-2 min-w-[180px]' : 'px-3.5 py-2.5 min-w-[260px] max-w-[340px]'
      }`}
    >
      <button
        type="button"
        onClick={toggle}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Expand route summary' : 'Collapse route summary'}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">Route summary</p>
          {collapsed && (
            <span className="truncate text-[11px] font-semibold tabular-nums text-gray-700">
              {formatRouteDistance(totalDistanceKm, totalApproximate)} ·{formatRouteDuration(totalTrafficMin)}
            </span>
          )}
        </div>
        <svg
          className={`h-3.5 w-3.5 shrink-0 text-gray-500 transition-transform ${collapsed ? '' : 'rotate-180'}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m19 9-7 7-7-7" />
        </svg>
      </button>
      {!collapsed && (
        <div className="mt-1.5 space-y-1.5">
          {legs.map((leg) => (
            <div key={leg.id} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-white text-[10px] font-extrabold leading-none text-white shadow-sm"
                  style={{ backgroundColor: leg.color }}
                >
                  {leg.sequence}
                </span>
                <span className="text-[12px] font-medium text-gray-900 truncate">{leg.label}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-semibold tabular-nums text-gray-700">
                  {formatRouteDistance(leg.distanceKm, leg.approximate)}
                </span>
                <span className="text-gray-300">·</span>
                {renderEtaPair(leg.durationMin, leg.trafficMin)}
              </div>
            </div>
          ))}
          {note && (
            <div
              className={`rounded-md px-2 py-1.5 text-[10px] font-medium ${
                note.tone === 'info' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              {note.text}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default RouteSummaryCard;
