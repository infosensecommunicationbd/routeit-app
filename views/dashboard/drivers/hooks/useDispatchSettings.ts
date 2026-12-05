import { useEffect, useState } from 'react';
import {
  clampDriverSharePercent,
  DEFAULT_DRIVER_SHARE_PERCENT,
  fetchDispatchSettings,
  updateDispatchSettings,
  type DispatchSettings,
} from '../../../../services/drivers';
import type { AssignmentRules } from '../dialogs/AssignmentRulesModal';

/**
 * Tenant-wide auto-dispatch settings shared by the Orders toolbar and the
 * Drivers page — hydrates from GET /platform/merchant/drivers/dispatch-settings
 * on mount, persists optimistically via PUT with rollback on failure. The
 * backend AutoDispatchService reads the same four flags when ranking drivers
 * at order creation, so what this hook saves is what dispatch actually does.
 * The bucket also carries `driver_share_percent` — the driver's cut of the
 * delivery fee, which DriverOrderService resolves per delivery.
 */

// Map between the UI's camelCase rules and the API's snake_case
// dispatch_settings payload (services/drivers.ts ↔ DriverController).
export const rulesToSettings = (r: AssignmentRules): DispatchSettings => ({
  auto_assign_nearest: r.autoAssignNearest,
  prioritize_highest_rated: r.prioritizeHighestRated,
  round_robin: r.roundRobin,
  respect_zone_restrictions: r.respectZoneRestrictions,
  // Clamp on the way out as well as in the input: the server 422s anything
  // outside 0-100, and a rejected save silently rolls back the whole rule set.
  driver_share_percent: clampDriverSharePercent(r.driverSharePercent ?? DEFAULT_DRIVER_SHARE_PERCENT),
  // Left out when the caller never held it, so the server keeps what is stored.
  ...(typeof r.requireDeliveryCode === 'boolean' ? { require_delivery_code: r.requireDeliveryCode } : {}),
});
export const settingsToRules = (s: DispatchSettings): AssignmentRules => ({
  autoAssignNearest: s.auto_assign_nearest,
  prioritizeHighestRated: s.prioritize_highest_rated,
  roundRobin: s.round_robin,
  respectZoneRestrictions: s.respect_zone_restrictions,
  // Older API builds predate the field; fall back rather than render 0%.
  driverSharePercent: clampDriverSharePercent(s.driver_share_percent ?? DEFAULT_DRIVER_SHARE_PERCENT),
  requireDeliveryCode: Boolean(s.require_delivery_code),
});

export function useDispatchSettings() {
  // Mirrors DriverService::DEFAULT_DISPATCH_SETTINGS until the server state lands.
  const [autoDispatch, setAutoDispatch] = useState(true);
  const [dispatchRules, setDispatchRules] = useState<AssignmentRules>({
    autoAssignNearest: true,
    prioritizeHighestRated: false,
    roundRobin: false,
    respectZoneRestrictions: true,
    driverSharePercent: DEFAULT_DRIVER_SHARE_PERCENT,
    requireDeliveryCode: false,
  });
  const [settingsError, setSettingsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { dispatch_settings } = await fetchDispatchSettings();
        if (cancelled) return;
        setAutoDispatch(dispatch_settings.auto_assign_nearest);
        setDispatchRules(settingsToRules(dispatch_settings));
      } catch {
        // Non-fatal — keep the optimistic defaults if settings can't load.
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const persist = async (partial: Partial<DispatchSettings>, rollback: () => void) => {
    setSettingsError(null);
    try {
      await updateDispatchSettings(partial);
    } catch (err) {
      rollback();
      setSettingsError(err instanceof Error ? err.message : 'Could not save dispatch settings.');
    }
  };

  const toggleAutoDispatch = () => {
    const prevAuto = autoDispatch;
    const prevRules = dispatchRules;
    const next = !autoDispatch;
    setAutoDispatch(next);
    setDispatchRules((prev) => ({ ...prev, autoAssignNearest: next }));
    void persist({ auto_assign_nearest: next }, () => {
      setAutoDispatch(prevAuto);
      setDispatchRules(prevRules);
    });
  };

  const saveRules = (rules: AssignmentRules) => {
    const prevRules = dispatchRules;
    const prevAuto = autoDispatch;
    setDispatchRules(rules);
    setAutoDispatch(rules.autoAssignNearest);
    void persist(rulesToSettings(rules), () => {
      setDispatchRules(prevRules);
      setAutoDispatch(prevAuto);
    });
  };

  return { autoDispatch, dispatchRules, settingsError, dismissSettingsError: () => setSettingsError(null), toggleAutoDispatch, saveRules };
}
