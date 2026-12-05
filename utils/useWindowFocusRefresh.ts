import { useEffect, useRef } from 'react';

/**
 * Runs `callback` whenever the window regains focus or the tab becomes
 * visible again. Browsers throttle background-tab timers (Chrome drops
 * intervals to ~1/min after a few minutes hidden), so polling loops alone
 * leave a hidden dashboard stale — an order created in another tab (e.g.
 * the customer module) wouldn't show up until the throttled poll finally
 * fired. This hook closes that gap by refreshing immediately on return.
 *
 * Calls are throttled to one per `minIntervalMs` — focus and
 * visibilitychange usually both fire on a tab switch, and rapid
 * alt-tabbing shouldn't hammer the API.
 */
export function useWindowFocusRefresh(callback: () => void, minIntervalMs = 5000): void {
  // Keep the latest callback in a ref so callers can pass inline closures
  // without re-subscribing the listeners every render.
  const callbackRef = useRef(callback);
  useEffect(() => { callbackRef.current = callback; });
  const lastRunRef = useRef(0);

  useEffect(() => {
    const run = () => {
      const now = Date.now();
      if (now - lastRunRef.current < minIntervalMs) return;
      lastRunRef.current = now;
      callbackRef.current();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') run();
    };
    window.addEventListener('focus', run);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', run);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [minIntervalMs]);
}
