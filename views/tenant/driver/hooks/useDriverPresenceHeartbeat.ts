import { useEffect } from 'react';
import { sendDriverHeartbeat } from '../../../../services/driverApp';
import { DRIVER_PRESENCE_EVENT, DRIVER_PRESENCE_TOGGLING_EVENT } from './useDriverPresenceToggle';

/*
 * Keeps the backend's presence honest while the driver panel is open — the web
 * twin of the driver app's PresenceCoordinator.
 *
 * The server marks a driver offline after 10 minutes without device contact
 * (DriverPresenceService::OFFLINE_AFTER_MINUTES, swept every minute). GPS pings
 * count as contact, but the browser only reports a position when it changes
 * (and never when permission is denied), so a driver sitting on duty at a desk
 * used to decay to offline with the panel open. A beat every minute fixes
 * that — and because it stops when the connection or the tab goes away, a
 * driver who loses internet still drops to offline on the merchant's side.
 *
 * Each beat's verdict is broadcast so the duty pill shows the same word the
 * merchant sees (e.g. "Offline" after a long disconnect, "Busy" once assigned).
 */

const HEARTBEAT_MS = 60_000;

export function useDriverPresenceHeartbeat(): void {
  useEffect(() => {
    let cancelled = false;
    // Bumped whenever the driver flips the toggle (at the click, and again when
    // its result lands); a beat already in flight then carries a stale
    // verdict and must not overwrite the pill.
    let generation = 0;
    const onToggle = () => { generation += 1; };

    const beat = async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const sentAt = generation;
      try {
        const result = await sendDriverHeartbeat();
        if (cancelled || sentAt !== generation) return;
        window.dispatchEvent(new CustomEvent(DRIVER_PRESENCE_EVENT, { detail: { status: result.status } }));
        // Our own broadcast must not count as a toggle.
        generation = sentAt;
      } catch {
        // Silent — the next tick retries; a lasting failure is exactly the
        // "no contact" the server decays to offline.
      }
    };

    void beat();
    const id = window.setInterval(() => { void beat(); }, HEARTBEAT_MS);
    // Report back as soon as the connection or the tab returns rather than
    // waiting up to a minute.
    const onVisible = () => { if (document.visibilityState === 'visible') void beat(); };
    const onOnline = () => { void beat(); };

    window.addEventListener(DRIVER_PRESENCE_EVENT, onToggle);
    window.addEventListener(DRIVER_PRESENCE_TOGGLING_EVENT, onToggle);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      window.removeEventListener(DRIVER_PRESENCE_EVENT, onToggle);
      window.removeEventListener(DRIVER_PRESENCE_TOGGLING_EVENT, onToggle);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
}

export default useDriverPresenceHeartbeat;
