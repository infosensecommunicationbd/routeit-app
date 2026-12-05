import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getAuthSession, syncStoredTenant } from '../../services/auth';
import { fetchMerchantSettings, type ApiTenantLocation } from '../../services/settings';

/**
 * Active-branch context for the merchant dashboard.
 *
 * A merchant can operate several branches (tenant_locations). This holds
 * the one the dashboard is currently "acting as" — null means the
 * owner-aggregate view (all branches combined), which is the DEFAULT on
 * every load: the dashboard always starts on "All branches" so a freshly
 * created order (auto-filed under whichever branch covers its address) is
 * never hidden behind a stale branch filter. Narrowing to a branch via the
 * top-bar switcher is session-only — deliberately NOT persisted — so a
 * reload returns to the all-branches view.
 *
 * For now any merchant user may switch (the whole dashboard is merchant-
 * only). Pinning non-owner staff to a single branch is a later step; when
 * that lands it will constrain `setActiveLocationId` here rather than at
 * every call site.
 */
export interface ActiveBranchContextValue {
  /** Active branch id, or null for the all-branches aggregate view. */
  activeLocationId: number | null;
  setActiveLocationId: (id: number | null) => void;
  /** Active (enabled) branches the merchant can act as. */
  locations: ApiTenantLocation[];
  /** The resolved active branch object, or null in aggregate mode. */
  activeLocation: ApiTenantLocation | null;
  isLoading: boolean;
}

const ActiveBranchContext = createContext<ActiveBranchContextValue | null>(null);

/** Window event fired after a location mutation (create/rename/clone/delete)
 *  so the provider re-fetches and the topbar branch switcher stays current.
 *  Same pattern as `routeit-company-brand-updated`. */
const LOCATIONS_UPDATED_EVENT = 'routeit-locations-updated';

/** Call after a successful location mutation to refresh every branch surface. */
export const notifyBranchLocationsUpdated = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(LOCATIONS_UPDATED_EVENT));
};

export function useActiveBranch(): ActiveBranchContextValue {
  const ctx = useContext(ActiveBranchContext);
  if (!ctx) {
    throw new Error('useActiveBranch must be used within an ActiveBranchProvider');
  }
  return ctx;
}

/** Optional variant for components that may render outside the provider
 *  (e.g. shared widgets). Returns null instead of throwing. */
export function useActiveBranchOptional(): ActiveBranchContextValue | null {
  return useContext(ActiveBranchContext);
}

export function ActiveBranchProvider({ children }: { children: React.ReactNode }) {
  const tenantId = getAuthSession()?.tenant?.id;
  const [locations, setLocations] = useState<ApiTenantLocation[]>([]);
  const [activeLocationId, setActiveLocationIdState] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load the merchant's branches, seed the active branch from localStorage
  // (validated against the live list). Runs on mount and again whenever a
  // location mutation fires LOCATIONS_UPDATED_EVENT, so a rename in
  // Settings → Locations shows up in the topbar switcher without a reload.
  const loadBranches = useCallback(() => {
    if (!getAuthSession()?.token) {
      setIsLoading(false);
      return () => {};
    }
    let cancelled = false;
    setIsLoading(true);
    fetchMerchantSettings()
      .then((data) => {
        if (cancelled) return;
        // Refresh the stored session's tenant regional fields from the
        // authoritative server copy on every dashboard boot. A session
        // hydrated before the merchant changed timezone/currency in
        // Settings would otherwise serve the stale login-time values to
        // getMerchantTimezone()/getMerchantCurrency() until re-login.
        if (data.profile?.timezone || data.profile?.currency) {
          syncStoredTenant({
            ...(data.profile.timezone ? { timezone: data.profile.timezone } : {}),
            ...(data.profile.currency ? { currency: data.profile.currency } : {}),
          });
        }
        const active = (data.locations ?? []).filter((l) => l.is_active !== false);
        setLocations(active);

        // Always (re)start on the all-branches aggregate view. Branch
        // narrowing is session-only (see setActiveLocationId), so a reload
        // never leaves a merchant filtered to a stale branch that would hide
        // their newly-created orders.
        setActiveLocationIdState((current) => (current != null && active.some((l) => l.id === current) ? current : null));
      })
      .catch(() => { /* leave aggregate view on failure */ })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [tenantId]);

  useEffect(() => loadBranches(), [loadBranches]);

  useEffect(() => {
    let cancelPending: (() => void) | null = null;
    const onUpdated = () => {
      cancelPending?.();
      cancelPending = loadBranches();
    };
    window.addEventListener(LOCATIONS_UPDATED_EVENT, onUpdated);
    return () => {
      cancelPending?.();
      window.removeEventListener(LOCATIONS_UPDATED_EVENT, onUpdated);
    };
  }, [loadBranches]);

  // Session-only: narrowing to a branch updates the in-memory view but is
  // deliberately not persisted, so a reload returns to "All branches".
  const setActiveLocationId = useCallback((id: number | null) => {
    setActiveLocationIdState(id);
  }, []);

  const value = useMemo<ActiveBranchContextValue>(() => ({
    activeLocationId,
    setActiveLocationId,
    locations,
    activeLocation: locations.find((l) => l.id === activeLocationId) ?? null,
    isLoading,
  }), [activeLocationId, setActiveLocationId, locations, isLoading]);

  return (
    <ActiveBranchContext.Provider value={value}>
      {children}
    </ActiveBranchContext.Provider>
  );
}
