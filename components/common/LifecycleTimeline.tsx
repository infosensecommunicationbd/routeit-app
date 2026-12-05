import React from 'react';
import { ORDER_STATUS_LABELS, orderStatusLabelFor, statusToStepIndex } from '../../services/orderStatus';
import { formatInMerchantTz } from '../../utils/date';

/**
 * Shared order lifecycle timeline — the canonical vertical "Time tracking"
 * panel reused across the merchant order detail, the customer order detail,
 * and the driver delivery detail so every surface reads an order's progress
 * identically: Created → Driver assigned → Picked up → On the way →
 * Delivered/terminal, with the real per-stage timestamps the backend records
 * and the duration spent in each phase. Only stages the order actually reached
 * show a time; the active stage shows live elapsed time against `now`.
 *
 * It takes already-parsed Date values (not an order shape) so each surface can
 * feed it from its own API payload — merchant DummyOrder, CustomerOrderDetail,
 * or the driver order — without this component depending on any one of them.
 */

const formatDate = (d: Date) =>
  formatInMerchantTz(d, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

// Compact human duration: "12s", "5m 30s", "1h 23m", "2d 4h". Mirrors the
// orders-module formatDuration so the merchant panel reads identically.
const formatDuration = (ms: number): string => {
  if (!Number.isFinite(ms) || ms < 0) return '-';
  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds === 0) return '< 1s';
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) {
    const s = totalSeconds % 60;
    return s > 0 && totalMinutes < 5 ? `${totalMinutes}m ${s}s` : `${totalMinutes}m`;
  }
  const hours = Math.floor(totalMinutes / 60);
  if (hours < 24) {
    const m = totalMinutes % 60;
    return m > 0 ? `${hours}h ${m}m` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const h = hours % 24;
  return h > 0 ? `${days}d ${h}h` : `${days}d`;
};

type PhaseKey = 'created' | 'assigned' | 'pickedUp' | 'inTransit' | 'completed';
type Phase = { key: PhaseKey; label: string; at: Date | null; pendingLabel?: string };

export interface LifecycleTimelineProps {
  /** Order creation time — the first, always-reached step. */
  createdAt: Date;
  assignedAt?: Date | null;
  pickedUpAt?: Date | null;
  inTransitAt?: Date | null;
  /** Terminal time (delivered / failed / cancelled). */
  completedAt?: Date | null;
  /** Backend status string — drives terminal labelling + colour. */
  status: string;
  /** Optional terminal context — only the merchant surface carries these. */
  cancelReason?: string | null;
  failureReason?: string | null;
  failureNotes?: string | null;
  /** Inject "now" for testability — defaults to a fresh Date on render. */
  now?: Date;
  /** Card heading. Defaults to "Time tracking". */
  title?: string;
  /** Wrapper className override appended after the defaults. */
  className?: string;
  /** Store-pickup order (no delivery leg): the three driver phases are
   *  dropped and the terminal step reads "Picked up" instead of
   *  "Delivered". Defaults to false — existing callers are unaffected. */
  storePickup?: boolean;
}

export const LifecycleTimeline: React.FC<LifecycleTimelineProps> = ({
  createdAt,
  assignedAt,
  pickedUpAt,
  inTransitAt,
  completedAt,
  status,
  cancelReason,
  failureReason,
  failureNotes,
  now = new Date(),
  title = 'Time tracking',
  className = '',
  storePickup = false,
}) => {
  // Terminal-state label changes colour/wording so a cancelled order doesn't
  // read as if it was successfully delivered. Store-pickup orders read
  // "Picked up" (the customer collected it) instead of "Delivered".
  const completedLabel =
    status === 'delivered' ? orderStatusLabelFor('delivered', { storePickup }) :
    status === 'failed' ? 'Failed' :
    status === 'cancelled' ? 'Cancelled' :
    'Completed';

  const allPhases: Phase[] = [
    { key: 'created', label: 'Created', at: createdAt },
    { key: 'assigned', label: ORDER_STATUS_LABELS.assigned, at: assignedAt ?? null, pendingLabel: 'Awaiting driver' },
    // Store pickup reuses the picked_up stage as "Ready for pickup"
    // (picked_up_at = when the counter marked it ready).
    { key: 'pickedUp', label: orderStatusLabelFor('picked_up', { storePickup }), at: pickedUpAt ?? null, pendingLabel: storePickup ? 'Preparing' : 'Awaiting pickup' },
    { key: 'inTransit', label: ORDER_STATUS_LABELS.in_transit, at: inTransitAt ?? null, pendingLabel: 'Awaiting departure' },
    { key: 'completed', label: completedLabel, at: completedAt ?? null, pendingLabel: storePickup ? 'Awaiting pickup' : 'Awaiting delivery' },
  ];
  // A pickup order has no driver leg — its lifecycle is Created → Ready for
  // pickup → Picked up, so the assigned / in-transit phases would sit
  // permanently on "Awaiting driver…" noise if kept.
  const phases = storePickup
    ? allPhases.filter((p) => p.key === 'created' || p.key === 'pickedUp' || p.key === 'completed')
    : allPhases;

  const isTerminal = status === 'delivered' || status === 'failed' || status === 'cancelled';
  // A draft has been composed but never published, so it has NOT entered the
  // lifecycle: no driver is being sought and no clock is running. `draft` isn't
  // in STEP_ORDER, so statusToStepIndex returns -1 and the generic off-track
  // path below would light up the next phase ("Awaiting driver … In progress")
  // and count elapsed time against creation — telling the merchant work is
  // underway on an order they haven't submitted. Drafts show Created only;
  // every later phase stays Pending until the order is published.
  const isDraft = status === 'draft';
  const stepIdx = statusToStepIndex(status); // pending 0 … delivered 4; -1 off-track
  const PHASE_MIN_STEP: Record<PhaseKey, number> = {
    created: 0, assigned: 1, pickedUp: 2, inTransit: 3, completed: 4,
  };
  // A phase is "reached" from the authoritative backend STATUS, not from the
  // presence of a per-stage timestamp. The backend records the status
  // transition even when a precise stamp for an earlier stage is missing, so
  // an in-transit / delivered order must still show its earlier stages as
  // done. A reached phase with a null stamp renders as "done, time not
  // recorded" below instead of fabricating a time (previously such rows
  // borrowed the order's last-modified time and showed a wrong time). Off-track
  // terminal states (failed / cancelled) carry no step index, so for their
  // intermediate stages we fall back to stamp presence — status alone can't say
  // how far the order actually got before going off-track.
  const reachedFlags = phases.map((p) => {
    if (p.key === 'created') return true;         // creation is always reached
    if (p.key === 'completed') return isTerminal; // any terminal state completes
    if (stepIdx < 0) return !!p.at;               // failed/cancelled → trust stamps
    return stepIdx >= PHASE_MIN_STEP[p.key];      // on-track → status is authoritative
  });

  // Index of the most recent reached phase + the next pending (active) one.
  const lastReachedIdx = reachedFlags.reduce((acc, r, i) => (r ? i : acc), 0);
  // -1 = no phase is "in progress". True for terminal orders (everything is
  // done) and for drafts (nothing has started).
  const activeIdx = isTerminal || isDraft ? -1 : Math.min(lastReachedIdx + 1, phases.length - 1);

  const totalMs = isTerminal && completedAt
    ? completedAt.getTime() - createdAt.getTime()
    : now.getTime() - createdAt.getTime();

  return (
    <div className={`rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900/60 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">{title}</h4>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
          isDraft ? 'bg-slate-100 text-slate-600 dark:bg-slate-500/20 dark:text-slate-300'
            : isTerminal ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
              : 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
        }`}>
          {isDraft ? 'Not started'
            : isTerminal ? `Total · ${formatDuration(totalMs)}`
              : `Elapsed · ${formatDuration(totalMs)}`}
        </span>
      </div>

      <ol className="mt-4 space-y-0">
        {phases.map((phase, i) => {
          const reached = reachedFlags[i];
          const isActive = i === activeIdx;
          const isLast = i === phases.length - 1;

          // Duration into this phase: previous phase's stamp → this phase's
          // stamp (or → "now" while this is the active pending phase).
          const prev = phases[i - 1];
          let durationMs: number | null = null;
          if (reached && phase.at && prev?.at) {
            durationMs = phase.at.getTime() - prev.at.getTime();
          } else if (isActive && prev?.at) {
            durationMs = now.getTime() - prev.at.getTime();
          } else if (!prev && reached) {
            durationMs = null;
          }

          const dotColor = reached
            ? (phase.key === 'completed' && status === 'delivered' ? 'bg-emerald-500'
              : phase.key === 'completed' && (status === 'failed' || status === 'cancelled') ? 'bg-rose-500'
              : 'bg-[#2548AB]')
            : isActive ? 'bg-blue-300 animate-pulse' : 'bg-gray-200 dark:bg-gray-700';
          const labelColor = reached
            ? (phase.key === 'completed' && status === 'failed' ? 'text-rose-700 dark:text-rose-400'
              : phase.key === 'completed' && status === 'cancelled' ? 'text-rose-700 dark:text-rose-400'
              : 'text-gray-900 dark:text-gray-100')
            : isActive ? 'text-blue-700 dark:text-blue-300' : 'text-gray-400 dark:text-gray-500';

          return (
            <li key={phase.key} className="relative flex gap-3">
              {/* Connector line — behind the dot, hidden on the last row. */}
              {!isLast && (
                <span
                  aria-hidden
                  className={`absolute left-[7px] top-3 h-full w-px ${reached && reachedFlags[i + 1] ? 'bg-[#2548AB]/30' : 'bg-gray-200 dark:bg-gray-700'}`}
                />
              )}
              <div className={`relative z-10 mt-1 h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white dark:ring-gray-900 ${dotColor}`} />

              <div className="flex-1 pb-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className={`text-[12px] font-semibold ${labelColor}`}>
                    {reached ? phase.label : (phase.pendingLabel || phase.label)}
                  </span>
                  {durationMs !== null && (
                    <span className={`text-[11px] tabular-nums ${isActive ? 'text-blue-600 font-semibold dark:text-blue-300' : 'text-gray-500 dark:text-gray-400'}`}>
                      {isActive ? `· ${formatDuration(durationMs)}` : formatDuration(durationMs)}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                  {reached
                    ? (phase.at ? formatDate(phase.at) : 'Time not recorded')
                    // A stage an ended order never got to will not happen:
                    // "Pending" promised it still would.
                    : isActive ? 'In progress…' : (status === 'failed' || status === 'cancelled') ? 'Not reached' : 'Pending'}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      {status === 'cancelled' && cancelReason && (
        <p className="mt-1 rounded-lg bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          Cancelled: {cancelReason}
        </p>
      )}
      {status === 'failed' && failureReason && (
        <p className="mt-1 rounded-lg bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          Failed: {failureReason}{failureNotes ? ` - ${failureNotes}` : ''}
        </p>
      )}
    </div>
  );
};

export default LifecycleTimeline;
