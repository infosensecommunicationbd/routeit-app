import { useCallback, useEffect, useRef, useState } from 'react';
import { setDriverPresence } from '../../../../services/driverApp';
import { translate } from '../../../../services/i18n';
import { useDriverOnboarding } from '../system/DriverOnboardingContext';

/*
 * Driver duty toggle — the one place that knows how to put a driver on or off
 * duty, so every surface that offers the control behaves identically.
 *
 * Presence is derived server-side (busy on assign, idle/offline on heartbeat
 * decay); this is the driver's own override on top of it. The merchant could
 * already flip a driver from their side, so the person actually starting a
 * shift or taking a break must be able to as well — and from wherever they
 * happen to be, not only the dashboard home.
 */

/** Broadcast so the header pill, the greeting pill and the Settings row all
 *  show the same word the instant any one of them is used. A window event
 *  rather than another provider: the consumers sit in unrelated subtrees, and
 *  this mirrors the existing `routeit-driver-*` events in the driver layout. */
export const DRIVER_PRESENCE_EVENT = 'routeit-driver-presence-changed';

/** Fired the moment the driver flips the toggle (before the request lands), so
 *  a background presence beat already in flight knows its verdict is stale
 *  and doesn't briefly flip the pill back. */
export const DRIVER_PRESENCE_TOGGLING_EVENT = 'routeit-driver-presence-toggling';

export interface DriverPresenceToggleState {
  /** Server-derived presence (online / available / busy / idle / offline), or
   *  null before anything is known. */
  status: string | null;
  isOffline: boolean;
  /** A request is in flight — the control disables itself rather than queueing. */
  saving: boolean;
  error: string | null;
  setOnline: (online: boolean) => Promise<void>;
  toggle: () => Promise<void>;
}

/**
 * @param seedStatus Status the caller already holds (e.g. the dashboard home's
 *   own driver profile). Falls back to the onboarding context's profile, which
 *   every driver surface has, so most callers pass nothing.
 */
export function useDriverPresenceToggle(seedStatus?: string | null): DriverPresenceToggleState {
  const { profile } = useDriverOnboarding();
  const [override, setOverride] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Mirrors `override` so a failed request can restore the value that was on
  // screen before the optimistic one, not merely clear it.
  const overrideRef = useRef<string | null>(null);
  const commit = useCallback((next: string | null) => {
    overrideRef.current = next;
    setOverride(next);
  }, []);

  useEffect(() => {
    const onChanged = (e: Event) => {
      const next = (e as CustomEvent<{ status?: string }>).detail?.status;
      if (next) {
        overrideRef.current = next;
        setOverride(next);
      }
    };
    window.addEventListener(DRIVER_PRESENCE_EVENT, onChanged);
    return () => window.removeEventListener(DRIVER_PRESENCE_EVENT, onChanged);
  }, []);

  const status = override ?? seedStatus ?? profile?.status ?? null;
  const isOffline = status === 'offline';

  const setOnline = useCallback(async (online: boolean) => {
    if (saving) return;
    const previous = overrideRef.current;
    setSaving(true);
    setError(null);
    window.dispatchEvent(new CustomEvent(DRIVER_PRESENCE_TOGGLING_EVENT));
    // Show the intended state straight away; the server's own verdict may
    // differ (going online with work in hand reads "busy").
    commit(online ? 'online' : 'offline');
    try {
      const result = await setDriverPresence(online);
      commit(result.status);
      window.dispatchEvent(new CustomEvent(DRIVER_PRESENCE_EVENT, { detail: { status: result.status } }));
    } catch (e) {
      // Failed — put back what was on screen so the control tells the truth.
      commit(previous);
      setError(e instanceof Error ? e.message : translate('driver.status.updateFailed'));
    } finally {
      setSaving(false);
    }
  }, [saving, commit]);

  const toggle = useCallback(() => setOnline(isOffline), [setOnline, isOffline]);

  return { status, isOffline, saving, error, setOnline, toggle };
}

export default useDriverPresenceToggle;
