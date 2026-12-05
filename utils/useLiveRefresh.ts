import { useEffect, useRef } from 'react';
import { useWindowFocusRefresh } from './useWindowFocusRefresh';

/**
 * Keeps a fetched-once screen current: polls `callback` on an interval while
 * the tab is visible, and refreshes immediately when the user comes back to
 * it.
 *
 * The interval is paused (not merely throttled) while the tab is hidden.
 * Browsers already clamp background timers, but a paused interval also stops
 * a backgrounded dashboard from holding a request slot open all day; the
 * focus refresh from `useWindowFocusRefresh` is what closes the resulting
 * staleness gap the moment the tab is looked at again.
 *
 * Written for the support views, which had no polling at all — a reply or a
 * status change made by the other party stayed invisible until the page was
 * reloaded by hand.
 */
/** How often an open support screen re-reads its tickets. Support is a live
 *  back-and-forth, so this is tighter than the 60s the merchant header bell
 *  uses. Shared by the merchant and driver support views so the two sides of
 *  the same conversation converge at the same rate. */
export const SUPPORT_POLL_MS = 20000;

/** How often the customer bell and the full notifications page re-read their
 *  rows. A notification is news about something that just happened to an
 *  order — at 60s (the bell) or never (the page, which fetched once on mount)
 *  it arrived after the customer had already gone looking for it. Matches the
 *  20s the customer order list polls at, so a status and its notification
 *  turn up together. */
export const NOTIFICATIONS_POLL_MS = 20000;

export function useLiveRefresh(callback: () => void, intervalMs: number, enabled = true): void {
  // Latest callback in a ref, so an inline closure doesn't restart the timer
  // on every render.
  const callbackRef = useRef(callback);
  useEffect(() => { callbackRef.current = callback; });

  useEffect(() => {
    if (!enabled || intervalMs <= 0) return;

    let timer: ReturnType<typeof setInterval> | null = null;
    const stop = () => {
      if (timer !== null) { clearInterval(timer); timer = null; }
    };
    const start = () => {
      if (timer === null) timer = setInterval(() => callbackRef.current(), intervalMs);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') start();
      else stop();
    };

    if (document.visibilityState === 'visible') start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [intervalMs, enabled]);

  useWindowFocusRefresh(() => { if (enabled) callbackRef.current(); });
}
