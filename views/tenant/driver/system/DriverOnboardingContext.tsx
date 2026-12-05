import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchDriverProfile, type DriverOnboarding, type DriverProfile } from '../../../../services/driverApp';

/*
 * Driver portal gate.
 *
 * A driver who hasn't finished onboarding only sees the verification flow.
 * The backend decides what "finished" means (`DriverOnboardingService`) and
 * ships the verdict on every `/driver/me`; this provider fetches it once per
 * session and shares it with the route guard, the verification flow and the
 * Settings checklist so all of them agree and we don't fan out identical requests.
 *
 * `refresh()` is called after any settings save so the gate lifts the moment
 * the last requirement is met, without a page reload.
 */

interface DriverOnboardingContextValue {
  /** Null until the first fetch resolves. */
  profile: DriverProfile | null;
  onboarding: DriverOnboarding | null;
  /** True until the first fetch SETTLES (either way). While it is true the
   *  verdict is undetermined and nothing may be locked or unlocked on a guess. */
  loading: boolean;
  /** True once a fetch has SUCCEEDED at least once. The lock verdict is derived
   *  from this and nothing else — a failed lookup leaves the last known good
   *  answer standing rather than inventing one. */
  hasLoaded: boolean;
  /** Last fetch failure, cleared by the next success. Surfaced so a driver
   *  whose status can't be read sees "we couldn't check" rather than a silently
   *  stale screen. */
  error: string | null;
  /** True only once we KNOW the driver is blocked. Never true while loading —
   *  guessing would flash the lock screen at a fully-onboarded driver. */
  locked: boolean;
  refresh: () => Promise<void>;
}

const DriverOnboardingContext = createContext<DriverOnboardingContextValue>({
  profile: null,
  onboarding: null,
  loading: true,
  hasLoaded: false,
  error: null,
  locked: false,
  refresh: async () => {},
});

/** Where a driver with unfinished onboarding lives. The gate sends every
 *  `/driver/dashboard/*` request here until the merchant verifies them. */
export const DRIVER_VERIFY_PATH = '/driver/verify';

export const DriverOnboardingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<DriverProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setProfile(await fetchDriverProfile());
      setHasLoaded(true);
      setError(null);
    } catch (e) {
      // A failed lookup must not change the verdict in either direction. The
      // old code swallowed the failure and left `loading` false with no
      // profile, so the session ran "unlocked by default" until some later
      // refresh landed and locked the whole module at once with no stated
      // reason (the payout-approval report). Keep the last SUCCESSFUL answer
      // and record why we couldn't refresh it.
      setError(e instanceof Error ? e.message : 'Could not check your account status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const value = useMemo<DriverOnboardingContextValue>(() => {
    const onboarding = profile?.onboarding ?? null;
    return {
      profile,
      onboarding,
      loading,
      hasLoaded,
      error,
      // Derived from a successful fetch only. Never from a guess, and never
      // from a fetch that failed.
      locked: hasLoaded && onboarding ? !onboarding.complete : false,
      refresh,
    };
  }, [profile, loading, hasLoaded, error, refresh]);

  return (
    <DriverOnboardingContext.Provider value={value}>
      {children}
    </DriverOnboardingContext.Provider>
  );
};

export function useDriverOnboarding(): DriverOnboardingContextValue {
  return useContext(DriverOnboardingContext);
}

export default DriverOnboardingProvider;
