import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * A short "you can still take that back" window for terminal delivery status
 * changes.
 *
 * WHY THIS DEFERS THE REQUEST INSTEAD OF REVERSING IT
 *
 * Marking an order delivered is not a status flip the backend can walk back.
 * The moment it lands, `OrderObserver` credits the driver's earnings ledger,
 * pays any first-delivery referral bonus, and accrues the customer's loyalty
 * points — all three write to ledgers with idempotency guards, i.e. they are
 * designed to happen exactly once and never to be undone. The customer is
 * pushed a "delivered" notification, and `OrderService` then treats the order
 * as read-only. `failed` is the same shape of decision in the other direction.
 *
 * So an undo that fires the request and then reverses it would leave money
 * moved, points booked, and the customer already told their parcel arrived —
 * strictly worse than the false click it was meant to fix. Instead we hold the
 * request for a few seconds and send nothing at all if the operator takes it
 * back. Undo becomes genuinely free because nothing has happened yet.
 *
 * The cost of deferring is that the change must not be lost if the operator
 * leaves before the timer elapses, so anything that ends the window early —
 * unmount, navigating away, closing the tab, or acting on the same delivery
 * again — commits immediately rather than discarding.
 */

/** How long the operator gets to take it back. Long enough to notice a misclick
 *  and move the mouse, short enough that the driver and customer aren't kept
 *  waiting on a decision that has effectively been made. */
export const UNDO_WINDOW_MS = 6000;

/** Redraw cadence for the countdown readout. */
const TICK_MS = 250;

export interface PendingStatusChange<TDelivery, TStatus> {
  delivery: TDelivery;
  /** The row exactly as it was, for restoring on undo. */
  previous: TDelivery;
  status: TStatus;
  /** epoch ms when the request goes out if nothing interrupts. */
  commitAt: number;
}

interface Options<TDelivery, TStatus> {
  /** Actually persist the change. Called when the window elapses or is flushed.
   *  `previous` is the pre-change row, so the caller can roll back on failure
   *  without having to track it separately. */
  commit: (delivery: TDelivery, status: TStatus, previous: TDelivery) => void | Promise<void>;
  /** Put the row back the way it was when the operator undoes. */
  revert: (previous: TDelivery) => void;
  /** Stable identity for a delivery, used to detect "same row acted on again". */
  idOf: (delivery: TDelivery) => string;
}

export function usePendingStatusChange<TDelivery, TStatus>({
  commit,
  revert,
  idOf,
}: Options<TDelivery, TStatus>) {
  const [pending, setPending] = useState<PendingStatusChange<TDelivery, TStatus> | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);

  // The timers and the latest callbacks live in refs so the commit-on-unmount
  // effect can run with an empty dependency list — a cleanup that re-ran on
  // every state change would fire the request on the first countdown tick.
  const timerRef = useRef<number | null>(null);
  const tickRef = useRef<number | null>(null);
  const pendingRef = useRef<PendingStatusChange<TDelivery, TStatus> | null>(null);
  const commitRef = useRef(commit);
  commitRef.current = commit;

  const clearTimers = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    if (tickRef.current !== null) window.clearInterval(tickRef.current);
    timerRef.current = null;
    tickRef.current = null;
  };

  /** Send the held request now and close the window. Safe to call when nothing
   *  is pending. Resolves once the request settles, so a caller queueing a
   *  second change on the same row can await it and keep the two in order. */
  const flush = useCallback(async () => {
    const held = pendingRef.current;
    clearTimers();
    pendingRef.current = null;
    setPending(null);
    setRemainingMs(0);
    if (held) await commitRef.current(held.delivery, held.status, held.previous);
  }, []);

  /** Drop the held request and restore the row. Nothing was ever sent. */
  const undo = useCallback(() => {
    const held = pendingRef.current;
    clearTimers();
    pendingRef.current = null;
    setPending(null);
    setRemainingMs(0);
    if (held) revert(held.previous);
  }, [revert]);

  /** Hold `status` for the undo window. A change already pending on ANOTHER row
   *  is committed first — two rows can't share one undo bar, and silently
   *  dropping the first would lose a decision the operator already made. Acting
   *  on the SAME row again replaces the pending change rather than stacking. */
  const schedule = useCallback((delivery: TDelivery, previous: TDelivery, status: TStatus) => {
    const held = pendingRef.current;
    if (held && idOf(held.delivery) !== idOf(delivery)) {
      void flush();
    } else {
      clearTimers();
    }

    const next: PendingStatusChange<TDelivery, TStatus> = {
      delivery,
      // Keep the ORIGINAL pre-change row when re-scheduling on the same
      // delivery, so undo returns to where the operator started rather than to
      // the intermediate state their previous click produced.
      previous: held && idOf(held.delivery) === idOf(delivery) ? held.previous : previous,
      status,
      commitAt: Date.now() + UNDO_WINDOW_MS,
    };
    pendingRef.current = next;
    setPending(next);
    setRemainingMs(UNDO_WINDOW_MS);

    timerRef.current = window.setTimeout(() => { void flush(); }, UNDO_WINDOW_MS);
    tickRef.current = window.setInterval(() => {
      setRemainingMs(Math.max(0, next.commitAt - Date.now()));
    }, TICK_MS);
  }, [flush, idOf]);

  // Leaving the page must not silently discard the decision. A held change is
  // committed on unmount (route change, tab switch away from Deliveries) and on
  // pagehide, which unlike `beforeunload` also fires when a mobile browser
  // backgrounds the tab.
  useEffect(() => {
    const onPageHide = () => {
      const held = pendingRef.current;
      if (held) void commitRef.current(held.delivery, held.status, held.previous);
      pendingRef.current = null;
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      onPageHide();
      clearTimers();
    };
  }, []);

  return {
    pending,
    /** Whole seconds left, for the countdown label. */
    secondsLeft: Math.ceil(remainingMs / 1000),
    schedule,
    undo,
    flush,
  };
}
