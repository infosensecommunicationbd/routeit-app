import React, { useCallback } from 'react';
import {
  updateDeliveryFees,
  updateDeliveryPricing,
  type DeliveryFeesSettings,
  type DeliveryPackageSizeConfig,
  type DeliveryPricingConfig,
  type DeliverySurchargeConfig,
  type DeliveryZoneConfig,
} from '../../../../services/settings';
import type { PricingStrategy } from '../types';

type DeliveryTypeDraft = {
  key: string;
  label: string;
  description: string;
  default_fee: string;
  _originalKey?: string;
};

interface Params {
  /** Persistence functions for the two writes. Optional — falls back to the
   *  merchant functions when omitted. Reuses the single 4-member api shape
   *  defined in `useDeliveryTab`, narrowed to just the two writes this hook
   *  performs, so there's one source of truth for the api contract. */
  api?: Pick<import('./useDeliveryTab').DeliveryTabApi, 'updateFees' | 'updatePricing'>;
  /** Fired with the server-canonical config after a successful pricing save —
   *  the tab uses it to refresh its unsaved-changes snapshot. */
  onPricingSaved?: (saved: DeliveryPricingConfig) => void;
  pricingData: DeliveryPricingConfig | null;
  setPricingData: React.Dispatch<React.SetStateAction<DeliveryPricingConfig | null>>;
  pricingStrategy: PricingStrategy;
  setPricingSaving: React.Dispatch<React.SetStateAction<boolean>>;
  setPricingError: React.Dispatch<React.SetStateAction<string>>;
  setPricingSavedMsg: React.Dispatch<React.SetStateAction<string>>;
  deliveryFeesData: DeliveryFeesSettings | null;
  setDeliveryFeesData: React.Dispatch<React.SetStateAction<DeliveryFeesSettings | null>>;
  deliveryFeesDraft: Record<string, string>;
  deliveryFeesUseDefault: Record<string, boolean>;
  deliveryTypesDraft: DeliveryTypeDraft[];
  setDeliveryTypesDraft: React.Dispatch<React.SetStateAction<DeliveryTypeDraft[]>>;
  setDeliveryFeesSaving: React.Dispatch<React.SetStateAction<boolean>>;
  setDeliveryFeesError: React.Dispatch<React.SetStateAction<string>>;
  setDeliveryFeesSavedMsg: React.Dispatch<React.SetStateAction<string>>;
  seedDeliveryDrafts: (data: DeliveryFeesSettings) => void;
}

/** Mirror the backend's key derivation so a custom/renamed type's
 *  override map key matches the row's saved key. The backend
 *  lowercases, collapses any run of non-alphanumerics to a single
 *  underscore, and trims leading/trailing underscores. */
const slugifyTypeKey = (value: string): string =>
  value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

// Monotonic counter so every freshly added delivery-type row gets a
// stable, unique placeholder key. Without it new rows keyed on '' and
// collided in the override/use-default draft maps, so a typed override
// on one new row leaked to the others (or was discarded on save).
let newDeliveryTypeSeq = 0;

// Shared monotonic counter for freshly added zone / package-size /
// surcharge rows. The backend assigns real z_/p_/s_ ids on save; until
// then a `new_N` client id gives each unsaved row a stable React key so
// typing in one row can't bleed into a sibling on re-render. The save
// path maps `new_`-prefixed ids back to null (= no server id).
let newPricingRowSeq = 0;

/** Which configured pricing dimensions the chosen strategy would discard
 *  on save. The backend canonicalizes the config to the strategy (flat
 *  wipes the distance rule + zones + tiers; distance / zones / package_size
 *  each keep only their own dimension), so saving in a narrower model
 *  silently drops the other dimensions' content. Returns human-readable
 *  labels for the confirm() prompt; empty means nothing is lost. `hybrid`
 *  keeps everything. */
export const pricingDimensionsDropped = (data: DeliveryPricingConfig, strategy: PricingStrategy): string[] => {
  if (strategy === 'hybrid') return [];
  const dist = data.distance;
  const distancePresent = dist?.enabled === true
    || (Number(dist?.base_fee) || 0) > 0
    || (Number(dist?.per_km) || 0) > 0
    || (Number(dist?.min_km) || 0) > 0;
  const dropped: string[] = [];
  if (strategy !== 'distance' && distancePresent) dropped.push('distance pricing');
  if (strategy !== 'zones' && (data.zones ?? []).length > 0) dropped.push('delivery zones');
  if (strategy !== 'package_size' && (data.package_sizes ?? []).length > 0) dropped.push('package-size tiers');
  return dropped;
};

/** Strip a client-only `new_N` id back to null so a never-saved row is
 *  sent to the backend as a fresh insert (it assigns the real id). Loaded
 *  rows keep their z_/p_/s_ server ids untouched. */
const stripNewRowId = <T extends { id: string | null }>(row: T): T =>
  row.id && row.id.startsWith('new_') ? { ...row, id: null } : row;

export function useDeliveryHandlers(params: Params) {
  const {
    api,
    onPricingSaved,
    pricingData,
    setPricingData,
    pricingStrategy,
    setPricingSaving,
    setPricingError,
    setPricingSavedMsg,
    deliveryFeesData,
    setDeliveryFeesData,
    deliveryFeesDraft,
    deliveryFeesUseDefault,
    deliveryTypesDraft,
    setDeliveryTypesDraft,
    setDeliveryFeesSaving,
    setDeliveryFeesError,
    setDeliveryFeesSavedMsg,
    seedDeliveryDrafts,
  } = params;

  // Default to the merchant (tenant-scoped) writes; the admin defaults editor
  // injects the platform variants. Resolved once per render so the callbacks'
  // dependency arrays stay stable.
  const updateFees = api?.updateFees ?? updateDeliveryFees;
  const updatePricing = api?.updatePricing ?? updateDeliveryPricing;

  const handleSavePricing = useCallback(async () => {
    if (!pricingData) return;
    setPricingSaving(true);
    setPricingError('');
    setPricingSavedMsg('');
    try {
      // Send the chosen strategy explicitly. The backend canonicalizes
      // the rest of the config to match (e.g. flat → wipes zones,
      // distance → forces replaces_base=true), so the UI doesn't need
      // to second-guess every flag, it just has to be honest about the
      // mode the merchant picked.
      const stratified: DeliveryPricingConfig = {
        ...pricingData,
        strategy: pricingStrategy,
        // Drop client-only `new_N` ids so never-saved rows insert cleanly.
        zones: pricingData.zones.map(stripNewRowId),
        package_sizes: (pricingData.package_sizes ?? []).map(stripNewRowId),
        surcharges: pricingData.surcharges.map(stripNewRowId),
      };
      const saved = await updatePricing(stratified);
      setPricingData(saved);
      onPricingSaved?.(saved);
      setPricingSavedMsg('Pricing rules saved');
      setTimeout(() => setPricingSavedMsg(''), 2500);
    } catch (err) {
      setPricingError(err instanceof Error ? err.message : 'Failed to save pricing rules');
    } finally {
      setPricingSaving(false);
    }
  }, [pricingData, pricingStrategy, updatePricing, setPricingData, onPricingSaved, setPricingError, setPricingSavedMsg, setPricingSaving]);

  const addZone = useCallback(() => {
    setPricingData((prev) => {
      if (!prev) return prev;
      const newZone: DeliveryZoneConfig = {
        id: `new_${++newPricingRowSeq}`,
        name: 'New zone',
        match_type: 'postcodes',
        postcodes: [],
        distance_max_km: null,
        fee: 0,
        replaces_base: true,
        enabled: true,
      };
      return { ...prev, zones: [...prev.zones, newZone] };
    });
  }, [setPricingData]);

  const removeZone = useCallback((idx: number) => {
    setPricingData((prev) => prev ? { ...prev, zones: prev.zones.filter((_, i) => i !== idx) } : prev);
  }, [setPricingData]);

  const updateZone = useCallback((idx: number, patch: Partial<DeliveryZoneConfig>) => {
    setPricingData((prev) => {
      if (!prev) return prev;
      const zones = prev.zones.map((z, i) => i === idx ? { ...z, ...patch } : z);
      return { ...prev, zones };
    });
  }, [setPricingData]);

  const addPackageSize = useCallback(() => {
    setPricingData((prev) => {
      if (!prev) return prev;
      const newSize: DeliveryPackageSizeConfig = {
        id: `new_${++newPricingRowSeq}`,
        name: 'New tier',
        max_weight_kg: null,
        max_volume_l: null,
        fee: 0,
        replaces_base: true,
        overage_unit: null,
        overage_included: 0,
        overage_fee: 0,
        overage_step: 1,
      };
      return { ...prev, package_sizes: [...(prev.package_sizes ?? []), newSize] };
    });
  }, [setPricingData]);

  const removePackageSize = useCallback((idx: number) => {
    setPricingData((prev) => prev ? { ...prev, package_sizes: (prev.package_sizes ?? []).filter((_, i) => i !== idx) } : prev);
  }, [setPricingData]);

  const updatePackageSize = useCallback((idx: number, patch: Partial<DeliveryPackageSizeConfig>) => {
    setPricingData((prev) => {
      if (!prev) return prev;
      const package_sizes = (prev.package_sizes ?? []).map((p, i) => i === idx ? { ...p, ...patch } : p);
      return { ...prev, package_sizes };
    });
  }, [setPricingData]);

  const addSurcharge = useCallback((mode: DeliverySurchargeConfig['mode'] = 'surcharge') => {
    // Callers may wire this straight to onClick, which passes a mouse event
    // as `mode`; coerce anything that isn't 'discount' back to 'surcharge'.
    const resolvedMode = mode === 'discount' ? 'discount' : 'surcharge';
    setPricingData((prev) => {
      if (!prev) return prev;
      const newSur: DeliverySurchargeConfig = {
        id: `new_${++newPricingRowSeq}`,
        name: resolvedMode === 'discount' ? 'New discount' : 'New surcharge',
        // A discount defaults to an all-day window (merchant narrows it);
        // a surcharge defaults to the classic late-night window.
        start_time: resolvedMode === 'discount' ? '00:00' : '22:00',
        end_time: resolvedMode === 'discount' ? '23:59' : '06:00',
        days: [0, 1, 2, 3, 4, 5, 6],
        mode: resolvedMode,
        kind: 'flat',
        amount: 0,
        enabled: true,
      };
      return { ...prev, surcharges: [...prev.surcharges, newSur] };
    });
  }, [setPricingData]);

  const removeSurcharge = useCallback((idx: number) => {
    setPricingData((prev) => prev ? { ...prev, surcharges: prev.surcharges.filter((_, i) => i !== idx) } : prev);
  }, [setPricingData]);

  const updateSurcharge = useCallback((idx: number, patch: Partial<DeliverySurchargeConfig>) => {
    setPricingData((prev) => {
      if (!prev) return prev;
      const surcharges = prev.surcharges.map((s, i) => i === idx ? { ...s, ...patch } : s);
      return { ...prev, surcharges };
    });
  }, [setPricingData]);

  const toggleSurchargeDay = useCallback((idx: number, day: number) => {
    setPricingData((prev) => {
      if (!prev) return prev;
      const surcharges = prev.surcharges.map((s, i) => {
        if (i !== idx) return s;
        const has = s.days.includes(day);
        const days = has ? s.days.filter((d) => d !== day) : [...s.days, day].sort((a, b) => a - b);
        return { ...s, days };
      });
      return { ...prev, surcharges };
    });
  }, [setPricingData]);

  /** Save the merchant's customized delivery types + per-type rates.
   *  We send the curated types list verbatim (the backend slugifies
   *  keys + dedupes) and a fee map keyed by the merchant's own type
   *  keys. A row marked "use platform default" sends null (clears any
   *  override); a row with a custom value sends the parsed number. */
  const handleSaveDeliveryFees = useCallback(async () => {
    if (!deliveryFeesData) return;
    setDeliveryFeesSaving(true);
    setDeliveryFeesError('');
    setDeliveryFeesSavedMsg('');
    try {
      // Derive the saved key the same way for the types list and the
      // override map so they agree. A `new_N` placeholder is an internal
      // draft id, not a merchant-chosen key, so fall back to the label
      // for those rows (matching the prior label-derived behavior).
      const savedKeyFor = (row: DeliveryTypeDraft): string => {
        const seed = /^new_\d+$/.test(row.key.trim()) ? row.label : (row.key || row.label);
        return slugifyTypeKey(seed);
      };

      const types = deliveryTypesDraft
        .map((row) => ({
          key: savedKeyFor(row),
          label: row.label.trim() || row.key.trim(),
          description: row.description.trim(),
          default_fee: Math.max(0, Number(row.default_fee) || 0),
        }))
        .filter((row) => row.key !== '' || row.label !== '');

      // Build the override map keyed by the SAME slug the backend
      // derives on save, so a custom/renamed type's override survives
      // the backend's validKeys filter. The use-default / override
      // drafts are read by `draftKey` — the exact key the render uses
      // (the row's original key when it has one, else its live key) —
      // so a renamed row's toggle and typed value still apply cleanly.
      const payload: Record<string, number | null> = {};
      deliveryTypesDraft.forEach((row) => {
        const k = savedKeyFor(row);
        if (!k) return;
        const draftKey = row._originalKey ?? row.key;
        const useDef = deliveryFeesUseDefault[draftKey] ?? true;
        if (useDef) {
          payload[k] = null;
          return;
        }
        const parsed = Number(deliveryFeesDraft[draftKey]);
        if (Number.isFinite(parsed) && parsed >= 0) payload[k] = parsed;
      });

      const updated = await updateFees(payload, types);
      setDeliveryFeesData(updated);
      seedDeliveryDrafts(updated);
      setDeliveryFeesSavedMsg('Delivery rates saved');
      setTimeout(() => setDeliveryFeesSavedMsg(''), 2500);
    } catch (err) {
      setDeliveryFeesError(err instanceof Error ? err.message : 'Failed to save delivery rates');
    } finally {
      setDeliveryFeesSaving(false);
    }
  }, [
    deliveryFeesData,
    deliveryTypesDraft,
    deliveryFeesUseDefault,
    deliveryFeesDraft,
    updateFees,
    setDeliveryFeesData,
    seedDeliveryDrafts,
    setDeliveryFeesError,
    setDeliveryFeesSaving,
    setDeliveryFeesSavedMsg,
  ]);

  const addDeliveryType = useCallback(() => {
    // Seed a stable non-empty key so this row's render-time draftKey
    // (DeliveryTab) and the save-time override lookup agree, and so
    // multiple unsaved rows don't collide on ''. The backend re-slugs
    // from the label on save, then re-seeds keys on the response.
    const key = `new_${++newDeliveryTypeSeq}`;
    setDeliveryTypesDraft((prev) => [
      ...prev,
      { key, label: 'New type', description: '', default_fee: '0.00' },
    ]);
  }, [setDeliveryTypesDraft]);
  const removeDeliveryType = useCallback((idx: number) => {
    setDeliveryTypesDraft((prev) => prev.filter((_, i) => i !== idx));
  }, [setDeliveryTypesDraft]);
  const patchDeliveryType = useCallback((idx: number, patch: Partial<{ key: string; label: string; description: string; default_fee: string }>) => {
    setDeliveryTypesDraft((prev) => prev.map((row, i) => i === idx ? { ...row, ...patch } : row));
  }, [setDeliveryTypesDraft]);

  // Unified Save for the Delivery rates tab, fires both the per-type
  // rates write and the strategy-aware pricing write in parallel so
  // the merchant only has to click one button regardless of which
  // sections are dirty.
  const handleSaveAllDelivery = useCallback(async () => {
    // The dropped-dimensions warning (pricingDimensionsDropped) is confirmed
    // by DeliveryTab's ConfirmDialog before this runs — callers must not
    // invoke this directly without that check.
    await Promise.allSettled([
      handleSaveDeliveryFees(),
      pricingData ? handleSavePricing() : Promise.resolve(),
    ]);
  }, [handleSaveDeliveryFees, handleSavePricing, pricingData]);

  /** Wipe every per-type override so all rows fall back to the
   *  platform default. The action is non-undoable from the UI (custom
   *  rates are not kept in history), so DeliveryTab confirms via the
   *  shared ConfirmDialog before calling this. Persists immediately so
   *  a half-finished edit elsewhere doesn't get bundled into the same
   *  write. */
  const handleRestoreDeliveryDefaults = useCallback(async () => {
    if (!deliveryFeesData) return;
    setDeliveryFeesSaving(true);
    setDeliveryFeesError('');
    setDeliveryFeesSavedMsg('');
    try {
      // Send `null` for every type the merchant currently has so the
      // backend clears all overrides, including any custom types the
      // merchant added beyond the seven seed defaults.
      const payload: Record<string, null> = {};
      deliveryFeesData.delivery_types.forEach((t) => { payload[t.key] = null; });
      const updated = await updateFees(payload);
      setDeliveryFeesData(updated);
      // Re-seed all drafts from the server response (the same path load and
      // save use) so the type rows, override values, use-default toggles AND
      // the unsaved-changes snapshot all reflect the restored state.
      seedDeliveryDrafts(updated);
      setDeliveryFeesSavedMsg('Restored to defaults');
      setTimeout(() => setDeliveryFeesSavedMsg(''), 2500);
    } catch (err) {
      setDeliveryFeesError(err instanceof Error ? err.message : 'Failed to restore defaults');
    } finally {
      setDeliveryFeesSaving(false);
    }
  }, [
    deliveryFeesData,
    updateFees,
    setDeliveryFeesData,
    seedDeliveryDrafts,
    setDeliveryFeesError,
    setDeliveryFeesSaving,
    setDeliveryFeesSavedMsg,
  ]);

  return {
    handleSavePricing,
    addZone,
    removeZone,
    updateZone,
    addPackageSize,
    removePackageSize,
    updatePackageSize,
    addSurcharge,
    removeSurcharge,
    updateSurcharge,
    toggleSurchargeDay,
    handleSaveDeliveryFees,
    addDeliveryType,
    removeDeliveryType,
    patchDeliveryType,
    handleSaveAllDelivery,
    handleRestoreDeliveryDefaults,
  };
}
