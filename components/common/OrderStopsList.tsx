import React from 'react';
import { dropoffTypeLabels } from '../../views/dashboard/orders/advancedCreate/constants';

/**
 * Shared read-only per-stop list for multi-stop orders, promoted out of the
 * merchant order-detail modal so the customer order-details page renders the
 * exact same markup from the same source.
 *
 * Props are primitives on purpose — no `DummyOrder`, no merchant-only type —
 * so either surface can map its own payload onto them.
 *
 * The route map shows the pins; this list is the readable "who is at each
 * stop" companion: recipient, phone, per-stop scheduled time, proof /
 * dropoff-type chips, and recipient notes. Single-stop orders fall through to
 * the recipient card layout — this section only renders when stops.length > 1.
 *
 * Read-only on purpose: stop-level edits happen in the full edit wizard.
 *
 * Dropoff-type labels are sourced from the add-order wizard's
 * `dropoffTypeLabels` so this list never drifts from what was picked at
 * creation time.
 */
const DROPOFF_TYPE_LABELS = dropoffTypeLabels as Record<string, string>;

export interface OrderStopsListStop {
  fullName?: string | null;
  phone?: string | null;
  /** Operational contact field — only rendered when `showEmail` is on. */
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  dropoffType?: string | null;
  proofRequired?: boolean | null;
  /** Already-formatted per-stop schedule string (the caller owns the tz). */
  scheduledAt?: string | null;
}

interface OrderStopsListProps {
  stops: OrderStopsListStop[];
  /**
   * Merchant-only: show the per-stop email line. Off by default — the
   * customer surface never passes it (a stop email can be a third party's).
   */
  showEmail?: boolean;
}

export const OrderStopsList: React.FC<OrderStopsListProps> = ({ stops, showEmail = false }) => {
  if (stops.length <= 1) return null;

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.553 2.776A1 1 0 0021 18.382V7.618a1 1 0 00-1.447-.894L15 9m0 8V9m0 0L9 7" />
          </svg>
          <h4 className="text-[13px] font-semibold text-gray-900">Stops ({stops.length})</h4>
        </div>
      </div>
      <ol className="space-y-2">
        {stops.map((stop, idx) => {
          const dropoffType = stop.dropoffType
            ? DROPOFF_TYPE_LABELS[stop.dropoffType] ?? stop.dropoffType.replace(/_/g, ' ')
            : null;
          const recipient = stop.fullName || `Recipient ${idx + 1}`;
          return (
            <li key={idx} className="rounded-xl border border-gray-200 bg-gray-50/60 p-3">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-500 text-[11px] font-bold text-white ring-2 ring-rose-500/20">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[13px] font-semibold text-gray-900 truncate">{recipient}</p>
                    {stop.phone && (
                      <a
                        href={`tel:${stop.phone}`}
                        className="text-[11px] text-[#2548AB] hover:underline"
                      >
                        {stop.phone}
                      </a>
                    )}
                    {stop.proofRequired && (
                      <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-[1px] text-[10px] font-semibold text-amber-700">
                        Proof required
                      </span>
                    )}
                    {dropoffType && (
                      <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-[1px] text-[10px] font-semibold text-blue-700">
                        {dropoffType}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[12px] text-gray-600">{stop.address || '-'}</p>
                  {showEmail && stop.email && (
                    <p className="mt-0.5 text-[11px] text-gray-500 truncate">{stop.email}</p>
                  )}
                  {stop.scheduledAt && (
                    <p className="mt-1 text-[11px] text-gray-500">
                      <span className="font-semibold text-gray-700">Scheduled:</span> {stop.scheduledAt}
                    </p>
                  )}
                  {stop.notes && (
                    <p className="mt-1 text-[11px] italic text-gray-600 bg-white border border-gray-100 rounded-lg p-2">
                      "{stop.notes}"
                    </p>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
