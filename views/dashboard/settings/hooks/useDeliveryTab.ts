import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchDeliveryFees,
  fetchDeliveryPricing,
  updateDeliveryFees,
  updateDeliveryPricing,
  quoteDeliveryFee,
  type DeliveryFeeType,
  type DeliveryFeesSettings,
  type DeliveryPricingConfig,
} from '../../../../services/settings';
import type { PricingStrategy } from '../types';
import { useDeliveryHandlers } from './useDeliveryHandlers';
import { useMerchantBrand } from '../../../../services/merchantBrand';

/** Pluggable persistence layer for the delivery editor. The merchant tab uses
 *  the tenant-scoped functions (the default); the super-admin platform-defaults
 *  page injects the `platform*` variants. All four share the merchant function
 *  signatures and return the same shapes, so the whole editor is reused without
 *  forking the UI. */
export interface DeliveryTabApi {
  fetchFees: typeof fetchDeliveryFees;
  updateFees: typeof updateDeliveryFees;
  fetchPricing: typeof fetchDeliveryPricing;
  updatePricing: typeof updateDeliveryPricing;
}

const MERCHANT_DELIVERY_API: DeliveryTabApi = {
  fetchFees: fetchDeliveryFees,
  updateFees: updateDeliveryFees,
  fetchPricing: fetchDeliveryPricing,
  updatePricing: updateDeliveryPricing,
};

/** Platform-seed delivery-type keys — mirrors the backend's
 *  MerchantSettingsService::DEFAULT_DELIVERY_FEES. For these keys the platform
 *  (or tenant-override) default always wins over the per-type `default_fee` a
 *  merchant types: `resolveBaseFee` reads the tenant override → platform
 *  default and never the row's `default_fee`, so that input is inert for seed
 *  keys. The editor shows it read-only and steers the merchant to set an
 *  override instead. Merchant-custom keys are NOT in this set — their
 *  `default_fee` IS honored, so it stays editable. */
const PLATFORM_SEED_FEE_KEYS = new Set(['standard', 'express', 'scheduled', 'food', 'grocery', 'parcel', 'documents']);
export const isPlatformSeedFeeKey = (key: string): boolean => PLATFORM_SEED_FEE_KEYS.has(key);

type DeliveryTypeDraft = {
  key: string;
  label: string;
  description: string;
  default_fee: string;
  _originalKey?: string;
};

/** Stable string projection of the pricing config + chosen strategy, used to
 *  detect unsaved edits. Both sides of the comparison serialize the same
 *  server-shaped object (edits spread it, preserving key order), so a plain
 *  JSON compare is reliable here. */
const serializePricing = (data: DeliveryPricingConfig, strategy: string): string =>
  JSON.stringify({ ...data, strategy });

/** Stable string projection of the flat-rate editor drafts (type rows +
 *  per-type override values + use-default toggles) for the same dirty check.
 *  Rows serialize in list order with their draft-keyed values so a re-seed
 *  from the server reproduces the exact same string. */
const serializeFeeDrafts = (
  types: DeliveryTypeDraft[],
  fees: Record<string, string>,
  useDef: Record<string, boolean>,
): string =>
  JSON.stringify(types.map((t) => {
    const k = t._originalKey ?? t.key;
    return [t.key, t.label, t.description, t.default_fee, fees[k] ?? '', useDef[k] ?? true];
  }));

/**
 * Owns the entire Delivery-rates tab: flat per-type rates, the dynamic
 * pricing model (distance / zones / package sizes / surcharges), the chosen
 * strategy, the live quote preview, and the save/restore handlers. Lazy by
 * construction — the tab only mounts when its nav item is active, so the
 * on-mount fetches are the lazy load. Self-contained so `SettingsView` holds
 * no delivery state.
 *
 * Pass `api` to point the reads/writes at a different backend (the super-admin
 * platform-defaults page injects the `platform*` service functions); omit it to
 * use the merchant tenant-scoped functions, which is the merchant tab's
 * unchanged behavior.
 */
export function useDeliveryTab(api?: DeliveryTabApi) {
  // Call the brand hook unconditionally (hooks rules) but only use its
  // currency on the merchant's own tab. When an `api` is injected the surface
  // is a super-admin defaults / cross-tenant editor whose figures are the
  // USD-denominated platform defaults, so pin USD there.
  const brand = useMerchantBrand();
  const currency = api ? 'USD' : brand.currency;
  const { fetchFees, updateFees, fetchPricing, updatePricing } = api ?? MERCHANT_DELIVERY_API;
  // Flat per-type rates. `deliveryFeesDraft` is keyed by the merchant's own
  // type keys (renameable/addable/deletable), so it's a free-form map.
  // `deliveryTypesDraft` is the editable type list; each row carries an
  // `_originalKey` so renamed rows still map back to their existing override.
  const [deliveryFeesData, setDeliveryFeesData] = useState<DeliveryFeesSettings | null>(null);
  const [deliveryFeesDraft, setDeliveryFeesDraft] = useState<Record<string, string>>({});
  const [deliveryFeesUseDefault, setDeliveryFeesUseDefault] = useState<Record<string, boolean>>({});
  const [deliveryTypesDraft, setDeliveryTypesDraft] = useState<DeliveryTypeDraft[]>([]);
  const [deliveryFeesLoading, setDeliveryFeesLoading] = useState(false);
  const [deliveryFeesError, setDeliveryFeesError] = useState('');
  const [deliveryFeesSaving, setDeliveryFeesSaving] = useState(false);
  const [deliveryFeesSavedMsg, setDeliveryFeesSavedMsg] = useState('');

  // Dynamic pricing — distance / zones / surcharges. Composes on top of the
  // flat rates at order-creation time.
  const [pricingData, setPricingData] = useState<DeliveryPricingConfig | null>(null);
  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingError, setPricingError] = useState('');
  const [pricingSaving, setPricingSaving] = useState(false);
  const [pricingSavedMsg, setPricingSavedMsg] = useState('');

  // Pricing strategy is the single source of truth for which subset of the
  // pricing model the merchant has chosen. Persisted explicitly on the backend.
  const [pricingStrategy, setPricingStrategy] = useState<PricingStrategy>('flat');

  // Last-saved snapshots for the dirty check behind `hasUnsavedChanges`.
  // Refreshed on load and after every successful save, so the preview can
  // warn when it's quoting rules that live orders can't see yet.
  const [pricingSnapshot, setPricingSnapshot] = useState<string>('');
  const [feesSnapshot, setFeesSnapshot] = useState<string>('');

  // Live preview inputs.
  const [previewType, setPreviewType] = useState<DeliveryFeeType>('standard');
  const [previewWeightKg, setPreviewWeightKg] = useState<string>('');
  const [previewVolumeL, setPreviewVolumeL] = useState<string>('');
  const [previewDistanceKm, setPreviewDistanceKm] = useState<string>('5');
  const [previewPostcode, setPreviewPostcode] = useState<string>('');
  const [previewTime, setPreviewTime] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  // Reseed the type editor + per-key fee inputs from a server payload. Called
  // on initial load and after each save so renames performed server-side
  // (slugified keys, deduped rows) flow back into the UI without any merge
  // logic on the client.
  const seedDeliveryDrafts = useCallback((data: DeliveryFeesSettings) => {
    const next: Record<string, string> = {};
    const useDef: Record<string, boolean> = {};
    data.delivery_types.forEach((t) => {
      next[t.key] = data.delivery_fees[t.key]?.toFixed(2) ?? t.default_fee.toFixed(2);
      useDef[t.key] = !data.overrides.includes(t.key);
    });
    const rows = data.delivery_types.map((t) => ({
      key: t.key,
      label: t.label,
      description: t.description,
      default_fee: t.default_fee.toFixed(2),
      _originalKey: t.key,
    }));
    setDeliveryFeesDraft(next);
    setDeliveryFeesUseDefault(useDef);
    setDeliveryTypesDraft(rows);
    // Seeding always mirrors the server state, so it doubles as the
    // "clean" snapshot for the unsaved-changes indicator.
    setFeesSnapshot(serializeFeeDrafts(rows, next, useDef));
  }, []);

  // Lazy-load delivery rates on mount (= tab activation). Seed the editable
  // draft from the merged effective values so the inputs pre-populate.
  useEffect(() => {
    let cancelled = false;
    setDeliveryFeesLoading(true);
    setDeliveryFeesError('');
    fetchFees()
      .then((data) => {
        if (cancelled) return;
        setDeliveryFeesData(data);
        seedDeliveryDrafts(data);
      })
      .catch((err) => { if (!cancelled) setDeliveryFeesError(err instanceof Error ? err.message : 'Failed to load delivery rates'); })
      .finally(() => { if (!cancelled) setDeliveryFeesLoading(false); });
    return () => { cancelled = true; };
  }, [fetchFees, seedDeliveryDrafts]);

  // Lazy-load dynamic pricing alongside the flat rates. Independent fetch so a
  // slow pricing endpoint doesn't block the cheaper per-type rates.
  useEffect(() => {
    let cancelled = false;
    setPricingLoading(true);
    setPricingError('');
    fetchPricing()
      .then((data) => {
        if (cancelled) return;
        setPricingData(data);
        // Backend persists the merchant's chosen strategy directly; older rows
        // come back with it already derived server-side, so use it as-is.
        setPricingStrategy((data.strategy as PricingStrategy) ?? 'flat');
        setPricingSnapshot(serializePricing(data, (data.strategy as PricingStrategy) ?? 'flat'));
      })
      .catch((err) => { if (!cancelled) setPricingError(err instanceof Error ? err.message : 'Failed to load pricing rules'); })
      .finally(() => { if (!cancelled) setPricingLoading(false); });
    return () => { cancelled = true; };
  }, [fetchPricing]);

  // Switching strategy only changes the UI lens; the underlying state is
  // preserved so the merchant can flip back without losing config. Inert
  // fields are pruned at save time, not switch time.
  const handleStrategyChange = (next: PricingStrategy) => {
    // Hybrid means "layer everything." Entering it from a single-dimension
    // model — especially Distance-based, whose save force-sets
    // distance.replaces_base=true — must not carry a base-replacing distance
    // rule into hybrid, where it would silently delete the per-type base rate
    // the merchant configured (the "$12 Express base vanished" bug). Default
    // distance to additive on entry; the merchant can re-enable "replace" via
    // the checkbox.
    if (next === 'hybrid' && pricingStrategy !== 'hybrid') {
      setPricingData((prev) => prev ? { ...prev, distance: { ...prev.distance, replaces_base: false } } : prev);
    }
    setPricingStrategy(next);
    setPricingSavedMsg('');
  };

  // Keep `previewType` aligned with the merchant's current type list: if the
  // saved selection has been renamed or deleted, fall back to the first
  // available type so the preview always has a base to work from.
  useEffect(() => {
    if (!deliveryFeesData) return;
    const keys = deliveryFeesData.delivery_types.map((t) => t.key);
    if (keys.length === 0) return;
    if (!keys.includes(previewType)) setPreviewType(keys[0]);
  }, [deliveryFeesData, previewType]);

  // The base fee for the live preview tracks whatever the merchant has (or
  // hasn't) typed for that type — same as what the order flow will see at
  // quote time once they save.
  const previewBaseFee = useMemo(() => {
    if (!deliveryFeesData) return 0;
    if (deliveryFeesUseDefault[previewType] ?? true) {
      // For a merchant-custom type (no platform default) resolveBaseFee falls
      // back to the row's own default_fee, so the live (possibly unsaved)
      // draft default is what an order would actually be charged — prefer it.
      // For a platform-seed key the platform default wins regardless of the
      // typed default_fee, so keep the resolved default.
      if (!isPlatformSeedFeeKey(previewType)) {
        const row = deliveryTypesDraft.find((r) => (r._originalKey ?? r.key) === previewType);
        const draftDefault = Number(row?.default_fee);
        if (row && Number.isFinite(draftDefault) && draftDefault >= 0) return draftDefault;
      }
      return deliveryFeesData.defaults[previewType] ?? 0;
    }
    const parsed = Number(deliveryFeesDraft[previewType]);
    return Number.isFinite(parsed) && parsed >= 0
      ? parsed
      : (deliveryFeesData.delivery_fees[previewType] ?? 0);
  }, [deliveryFeesData, deliveryFeesDraft, deliveryFeesUseDefault, deliveryTypesDraft, previewType]);

  // Mirror the strategy canonicalization that DeliveryPricingService does on
  // save so the preview reflects what *will* be persisted, not what's sitting
  // in state.
  const previewPricingConfig = useMemo<DeliveryPricingConfig | null>(() => {
    if (!pricingData) return null;
    if (pricingStrategy === 'flat') {
      return { ...pricingData, strategy: 'flat', distance: { ...pricingData.distance, enabled: false }, zones: [], package_sizes: [] };
    }
    if (pricingStrategy === 'distance') {
      return { ...pricingData, strategy: 'distance', distance: { ...pricingData.distance, enabled: true, replaces_base: true }, zones: [], package_sizes: [] };
    }
    if (pricingStrategy === 'zones') {
      return { ...pricingData, strategy: 'zones', distance: { ...pricingData.distance, enabled: false }, zones: pricingData.zones.map((z) => ({ ...z, replaces_base: true })), package_sizes: [] };
    }
    if (pricingStrategy === 'package_size') {
      return { ...pricingData, strategy: 'package_size', distance: { ...pricingData.distance, enabled: false }, zones: [], package_sizes: (pricingData.package_sizes ?? []).map((p) => ({ ...p, replaces_base: true })) };
    }
    // hybrid, keep merchant's own toggles
    return { ...pricingData, strategy: 'hybrid' };
  }, [pricingData, pricingStrategy]);

  const previewQuote = useMemo(() => {
    if (!previewPricingConfig) return null;
    const [hh, mm] = (previewTime || '12:00').split(':').map((s) => Number(s));
    const when = new Date();
    when.setHours(Number.isFinite(hh) ? hh : 12, Number.isFinite(mm) ? mm : 0, 0, 0);
    const distance = Number(previewDistanceKm);
    const weight = Number(previewWeightKg);
    const volume = Number(previewVolumeL);
    return quoteDeliveryFee(previewPricingConfig, {
      baseFee: previewBaseFee,
      distanceKm: Number.isFinite(distance) && distance >= 0 ? distance : 0,
      postcode: previewPostcode || null,
      weightKg: previewWeightKg !== '' && Number.isFinite(weight) && weight >= 0 ? weight : null,
      volumeL: previewVolumeL !== '' && Number.isFinite(volume) && volume >= 0 ? volume : null,
      when,
    });
  }, [previewPricingConfig, previewBaseFee, previewDistanceKm, previewPostcode, previewWeightKg, previewVolumeL, previewTime]);

  // True when the editor holds edits the backend hasn't seen yet — the
  // preview quotes these live, but Add order / checkout keep charging the
  // last saved rules, so the UI must say which state it is showing.
  const hasUnsavedChanges = useMemo(() => {
    const pricingDirty = !!pricingData && !!pricingSnapshot
      && serializePricing(pricingData, pricingStrategy) !== pricingSnapshot;
    const feesDirty = !!deliveryFeesData && !!feesSnapshot
      && serializeFeeDrafts(deliveryTypesDraft, deliveryFeesDraft, deliveryFeesUseDefault) !== feesSnapshot;
    return pricingDirty || feesDirty;
  }, [pricingData, pricingSnapshot, pricingStrategy, deliveryFeesData, feesSnapshot, deliveryTypesDraft, deliveryFeesDraft, deliveryFeesUseDefault]);

  const handlers = useDeliveryHandlers({
    api: { updateFees, updatePricing },
    // Refresh the pricing snapshot after a successful save so the
    // unsaved-changes indicator clears. (The fees snapshot refreshes via
    // seedDeliveryDrafts, which every fees save already runs.)
    onPricingSaved: (saved) => setPricingSnapshot(serializePricing(saved, (saved.strategy as PricingStrategy) ?? 'flat')),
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
  });

  return {
    currency,
    pricingStrategy,
    handleStrategyChange,
    deliveryFeesData,
    deliveryFeesDraft,
    setDeliveryFeesDraft,
    deliveryFeesUseDefault,
    setDeliveryFeesUseDefault,
    deliveryTypesDraft,
    addDeliveryType: handlers.addDeliveryType,
    removeDeliveryType: handlers.removeDeliveryType,
    patchDeliveryType: handlers.patchDeliveryType,
    deliveryFeesLoading,
    deliveryFeesError,
    deliveryFeesSaving,
    deliveryFeesSavedMsg,
    handleRestoreDeliveryDefaults: handlers.handleRestoreDeliveryDefaults,
    pricingData,
    setPricingData,
    pricingLoading,
    pricingError,
    pricingSaving,
    pricingSavedMsg,
    addZone: handlers.addZone,
    removeZone: handlers.removeZone,
    updateZone: handlers.updateZone,
    addPackageSize: handlers.addPackageSize,
    removePackageSize: handlers.removePackageSize,
    updatePackageSize: handlers.updatePackageSize,
    addSurcharge: handlers.addSurcharge,
    removeSurcharge: handlers.removeSurcharge,
    updateSurcharge: handlers.updateSurcharge,
    toggleSurchargeDay: handlers.toggleSurchargeDay,
    previewType,
    setPreviewType,
    previewDistanceKm,
    setPreviewDistanceKm,
    previewTime,
    setPreviewTime,
    previewPostcode,
    setPreviewPostcode,
    previewWeightKg,
    setPreviewWeightKg,
    previewVolumeL,
    setPreviewVolumeL,
    previewQuote,
    hasUnsavedChanges,
    handleSaveAllDelivery: handlers.handleSaveAllDelivery,
  };
}
