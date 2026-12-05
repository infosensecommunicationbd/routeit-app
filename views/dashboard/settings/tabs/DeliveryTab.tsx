import React from 'react';
import type {
  DeliveryFeeType,
  DeliverySurchargeConfig,
  DeliveryZoneConfig,
} from '../../../../services/settings';
import { IconPlus } from '../components/Icons';
import { useDeliveryTab, isPlatformSeedFeeKey, type DeliveryTabApi } from '../hooks/useDeliveryTab';
import { pricingDimensionsDropped } from '../hooks/useDeliveryHandlers';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import DeliveryFeeQuoteCard from '../../../../components/common/DeliveryFeeQuoteCard';
import NumberInput from '../../../../components/common/NumberInput';
import { currencySymbol } from '../../../../utils/money';

/** Comma-separated postcode editor. Keeps the raw typed text in local
 *  state and commits the parsed list on every keystroke — binding the
 *  input straight to `postcodes.join(', ')` re-parsed each render used
 *  to delete trailing commas as you typed them and threw the caret to
 *  the end whenever a comma was inserted mid-string. External updates
 *  (load, save round-trip) are adopted only while the field is not
 *  focused so they never clobber in-progress typing. */
const PostcodeListInput: React.FC<{
  postcodes: string[];
  onCommit: (postcodes: string[]) => void;
  className?: string;
}> = ({ postcodes, onCommit, className }) => {
  const joined = postcodes.join(', ');
  const [raw, setRaw] = React.useState(joined);
  const [focused, setFocused] = React.useState(false);
  React.useEffect(() => {
    if (!focused) setRaw(joined);
  }, [joined, focused]);
  return (
    <input
      type="text"
      value={raw}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        setRaw(raw.split(',').map((p) => p.trim()).filter(Boolean).join(', '));
      }}
      onChange={(e) => {
        setRaw(e.target.value);
        onCommit(e.target.value.split(',').map((p) => p.trim()).filter(Boolean));
      }}
      placeholder="10001, 10002, 10003"
      className={className}
    />
  );
};

interface DeliveryTabProps {
  /** Inject an alternate persistence layer (the super-admin platform-defaults
   *  page passes the `platform*` service functions). Omit for the merchant
   *  tenant-scoped behavior. */
  api?: DeliveryTabApi;
  /** Optional banner rendered above the editor — used by the admin page to
   *  explain these are the inherited platform defaults. */
  intro?: React.ReactNode;
  /** True when this is the super-admin platform-defaults page. Reframes the
   *  seed-type helper copy: these rows ARE the platform defaults set here (the
   *  value below is what every merchant inherits), not a merchant "set an
   *  override" flow. */
  platform?: boolean;
}

/**
 * Merchant Settings -> Delivery rates. Self-contained: all flat-rate, dynamic
 * pricing, preview, and save state lives in `useDeliveryTab`, so this component
 * is just the view over that hook. The optional `api`/`intro` props let the
 * super-admin platform-defaults page reuse this exact editor against the
 * platform endpoints — with no props it is the unchanged merchant tab.
 */
export const DeliveryTab: React.FC<DeliveryTabProps> = ({ api, intro, platform }) => {
  const {
    currency,
    pricingStrategy,
    handleStrategyChange,
    deliveryFeesData,
    deliveryFeesDraft,
    setDeliveryFeesDraft,
    deliveryFeesUseDefault,
    setDeliveryFeesUseDefault,
    deliveryTypesDraft,
    addDeliveryType,
    removeDeliveryType,
    patchDeliveryType,
    deliveryFeesLoading,
    deliveryFeesError,
    deliveryFeesSaving,
    deliveryFeesSavedMsg,
    handleRestoreDeliveryDefaults,
    pricingData,
    setPricingData,
    pricingLoading,
    pricingError,
    pricingSaving,
    pricingSavedMsg,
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
    handleSaveAllDelivery,
  } = useDeliveryTab(api);

  // Pending destructive action awaiting the user's confirmation. Both are
  // non-undoable writes (custom rates / pruned pricing dimensions are not
  // kept in history), so they route through the shared ConfirmDialog.
  const [pendingAction, setPendingAction] = React.useState<
    | { kind: 'restore-defaults' }
    | { kind: 'save-dropping'; dropped: string[] }
    | null
  >(null);

  // Save is only confirmed when the chosen pricing model would silently
  // clear configured dimensions; a plain save stays one click.
  const handleSaveClick = () => {
    const dropped = pricingData ? pricingDimensionsDropped(pricingData, pricingStrategy) : [];
    if (dropped.length > 0) {
      setPendingAction({ kind: 'save-dropping', dropped });
      return;
    }
    void handleSaveAllDelivery();
  };

  // Strategy-aware preview inputs — only show the fields the chosen pricing
  // model actually reads (mirrors the Add-order Options step, which hides the
  // delivery-type picker under distance / zones / package-size). Time always
  // shows because surcharge windows layer on every model.
  const previewShowsType = pricingStrategy === 'flat' || pricingStrategy === 'hybrid';
  const previewShowsDistance = pricingStrategy === 'distance' || pricingStrategy === 'zones' || pricingStrategy === 'hybrid';
  const previewShowsPostcode = pricingStrategy === 'zones' || pricingStrategy === 'hybrid';

  return (
  <div className="space-y-4">
    {intro}
    {/* Pricing load failures surface here regardless of the chosen strategy —
        the distance card (which used to be the only place this rendered) is
        hidden in flat / zones / package_size mode, so an error shown only
        inside it would be invisible in those models. */}
    {pricingError && (
      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
        {pricingError}
      </div>
    )}
    {/* ----- Strategy picker ----- */}
    <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      {/* data-setup-anchor: where the setup guide puts the focus. */}
      <div className="px-5 py-4 border-b border-gray-100" data-setup-anchor="delivery-rates">
        <h3 className="text-[13px] font-semibold text-gray-900">How do you want to charge for delivery?</h3>
        <p className="text-[11px] text-gray-500 mt-0.5">
          Pick one model. Switching hides the other fields; when you save, only the selected model's rules are kept and the non-selected dimensions are cleared.
        </p>
      </div>
      <div className="p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {([
            { key: 'flat' as const,         title: 'Flat rate per type', blurb: 'Set a fixed fee for each delivery type.' },
            { key: 'distance' as const,     title: 'Distance-based',     blurb: 'Charge by the km between pickup and dropoff.' },
            { key: 'zones' as const,        title: 'Zone-based',         blurb: 'Set fees per postcode or radius from pickup.' },
            { key: 'package_size' as const, title: 'Package size',       blurb: 'Charge by package weight or volume tiers.' },
            { key: 'hybrid' as const,       title: 'Hybrid (advanced)',  blurb: 'Combine flat, distance, zone, and size rules.' },
          ]).map(({ key, title, blurb }) => {
            const isActive = pricingStrategy === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleStrategyChange(key)}
                className={`text-left rounded-xl border p-3 transition-all ${
                  isActive
                    ? 'border-[#2548AB] bg-[#2548AB]/5 shadow-sm ring-2 ring-[#2548AB]/15'
                    : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[12px] font-semibold text-gray-900">{title}</p>
                  {isActive && (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#2548AB] text-white shrink-0">
                      <svg className="h-2.5 w-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-gray-500 leading-snug">{blurb}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>

    {/* ----- Per-type rates -----
        Only relevant in flat / hybrid modes. In distance mode the
        distance rule replaces the per-type rate entirely; in zones
        mode each zone's fee is the final number. Hiding this
        section in those modes keeps each "tab" focused on a single
        pricing dimension. */}
    {(pricingStrategy === 'flat' || pricingStrategy === 'hybrid') && (
    <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-[13px] font-semibold text-gray-900">
            {pricingStrategy === 'hybrid' ? 'Base per-type rates' : 'Per-type rates'}
          </h3>
          <p className="text-[11px] text-gray-500 mt-0.5">
            {pricingStrategy === 'hybrid'
              ? 'Define your delivery types and their base fees. Distance, zone, and size rules layer on top.'
              : 'Define your own delivery types and their fees. Add, rename, or delete rows freely; toggle "use default" to revert a row to its set default fee.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {deliveryFeesSavedMsg && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
              {deliveryFeesSavedMsg}
            </span>
          )}
          {deliveryFeesData && Object.values(deliveryFeesUseDefault).some((v) => !v) && (
            <button
              type="button"
              onClick={() => setPendingAction({ kind: 'restore-defaults' })}
              disabled={deliveryFeesSaving}
              className="text-[11px] font-semibold text-gray-600 hover:text-[#2548AB] border border-gray-200 hover:border-[#2548AB]/40 rounded-lg px-2.5 py-1 transition-colors disabled:opacity-60"
            >
              Restore defaults
            </button>
          )}
          <button
            type="button"
            onClick={addDeliveryType}
            disabled={!deliveryFeesData}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#2548AB] border border-[#2548AB]/30 rounded-lg hover:bg-[#2548AB]/5 disabled:opacity-50"
          >
            <IconPlus className="w-3.5 h-3.5" /> Add type
          </button>
        </div>
      </div>

      <div className="p-5 space-y-3">
        {deliveryFeesError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
            {deliveryFeesError}
          </div>
        )}

        {deliveryFeesLoading && !deliveryFeesData ? (
          <p className="text-[12px] text-gray-500 italic">Loading rates…</p>
        ) : deliveryFeesData ? (
          deliveryTypesDraft.length === 0 ? (
            <p className="text-[11px] text-gray-400 italic">No delivery types yet, click "Add type" to define one.</p>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {deliveryTypesDraft.map((row, idx) => {
              // Override / use-default state is keyed by the row's
              // ORIGINAL key so renaming the label doesn't lose
              // the override (the new key is generated server-side
              // on save, then re-seeded on the response).
              const draftKey = row._originalKey ?? row.key;
              const useDefault = deliveryFeesUseDefault[draftKey] ?? true;
              // For platform-seed keys the platform default is authoritative —
              // resolveBaseFee ignores the typed default_fee — so show that
              // value read-only and steer the merchant to set an override.
              const isSeedKey = isPlatformSeedFeeKey(draftKey);
              const platformDefault = deliveryFeesData.defaults[draftKey] ?? 0;
              const defaultFee = isSeedKey ? platformDefault : (Number(row.default_fee) || 0);
              return (
                <div key={draftKey} className="rounded-xl border border-gray-200 bg-gray-50 dark:border-slate-600/70 dark:bg-slate-800/70 shadow-sm dark:shadow-none p-3 space-y-2">
                  <div className="flex items-start gap-2">
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) => patchDeliveryType(idx, { label: e.target.value })}
                      placeholder="Type name (e.g. Standard)"
                      className="flex-1 min-w-0 px-2 py-1 text-[12px] font-semibold text-gray-900 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                    />
                    <button
                      type="button"
                      onClick={() => removeDeliveryType(idx)}
                      className="text-[10px] font-semibold text-red-700 hover:text-red-800 px-2 py-1 shrink-0 rounded-md border border-red-200 bg-red-50 hover:bg-red-100 hover:border-red-300 transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                  <input
                    type="text"
                    value={row.description}
                    onChange={(e) => patchDeliveryType(idx, { description: e.target.value })}
                    placeholder="Description (optional)"
                    className="w-full px-2 py-1 text-[11px] text-gray-600 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                  />
                  <div className="flex items-center gap-2">
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 shrink-0">Default fee</label>
                    <span className="text-gray-400 text-[12px]">{currencySymbol(currency)}</span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={isSeedKey ? platformDefault.toFixed(2) : row.default_fee}
                      readOnly={isSeedKey}
                      onChange={isSeedKey ? undefined : (e) => patchDeliveryType(idx, { default_fee: e.target.value })}
                      className={`w-24 px-2 py-1 text-right text-[12px] font-semibold border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 ${isSeedKey ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'bg-white text-gray-700'}`}
                    />
                    {!useDefault && (
                      <>
                        <span className="text-[10px] text-gray-400">override</span>
                        <span className="text-gray-400 text-[12px]">{currencySymbol(currency)}</span>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={deliveryFeesDraft[draftKey] ?? ''}
                          placeholder={defaultFee.toFixed(2)}
                          onChange={(e) => setDeliveryFeesDraft((prev) => ({ ...prev, [draftKey]: e.target.value }))}
                          className="w-24 px-2 py-1 text-right text-[12px] font-semibold text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                        />
                      </>
                    )}
                  </div>
                  {isSeedKey && useDefault && (
                    <p className="text-[10px] text-gray-400 leading-snug">
                      {platform
                        ? 'This shows the built-in default for this type. To set the platform rate every merchant inherits, uncheck "use the default fee" below and enter it.'
                        : 'This type uses the platform default. To charge a different rate, uncheck "use the default fee" below and set an override.'}
                    </p>
                  )}
                  <label className="flex items-center gap-1.5 text-[10px] text-gray-500">
                    <input
                      type="checkbox"
                      checked={useDefault}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setDeliveryFeesUseDefault((prev) => ({ ...prev, [draftKey]: checked }));
                        if (!checked) {
                          setDeliveryFeesDraft((prev) => ({
                            ...prev,
                            [draftKey]: prev[draftKey] || defaultFee.toFixed(2),
                          }));
                        }
                      }}
                      className="rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/30"
                    />
                    Use the default fee for this type (no override)
                  </label>
                </div>
              );
            })}
          </div>
          )
        ) : null}
      </div>
    </div>
    )}

    {/* ----- Distance pricing ----- */}
    {(pricingStrategy === 'distance' || pricingStrategy === 'hybrid') && (
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[13px] font-semibold text-gray-900">Distance pricing</h3>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Charge by the kilometer between pickup and dropoff.
              {pricingStrategy === 'hybrid' && ' Choose whether it replaces the per-type rate or layers on top.'}
            </p>
          </div>
          {pricingSavedMsg && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 shrink-0">
              {pricingSavedMsg}
            </span>
          )}
        </div>
        <div className="p-5 space-y-3">
          {pricingLoading && !pricingData ? (
            <p className="text-[12px] text-gray-500 italic">Loading rules…</p>
          ) : pricingData ? (
            <>
              {pricingStrategy === 'hybrid' && (
                <label className="flex items-center gap-2 text-[12px] font-medium text-gray-700">
                  <input
                    type="checkbox"
                    checked={pricingData.distance.enabled}
                    onChange={(e) => setPricingData((prev) => prev ? { ...prev, distance: { ...prev.distance, enabled: e.target.checked } } : prev)}
                    className="rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/30"
                  />
                  Enable distance-based pricing
                </label>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Base fee ({currencySymbol(currency)})</label>
                  <NumberInput
                    min={0} step="0.01" placeholder="0"
                    // In hybrid + "adds on top" mode the per-type rate is the
                    // base, so the engine ignores this distance base fee —
                    // disable it (with the hint below) so merchants don't type
                    // a value that silently does nothing.
                    disabled={pricingStrategy === 'hybrid' && (!pricingData.distance.enabled || !pricingData.distance.replaces_base)}
                    value={pricingData.distance.base_fee}
                    onChange={(n) => setPricingData((prev) => prev ? { ...prev, distance: { ...prev.distance, base_fee: n } } : prev)}
                    className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 disabled:bg-gray-50 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Per km ({currencySymbol(currency)})</label>
                  <NumberInput
                    min={0} step="0.01" placeholder="0"
                    disabled={pricingStrategy === 'hybrid' && !pricingData.distance.enabled}
                    value={pricingData.distance.per_km}
                    onChange={(n) => setPricingData((prev) => prev ? { ...prev, distance: { ...prev.distance, per_km: n } } : prev)}
                    className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 disabled:bg-gray-50 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Free km</label>
                  <NumberInput
                    min={0} step="0.1" placeholder="0"
                    disabled={pricingStrategy === 'hybrid' && !pricingData.distance.enabled}
                    value={pricingData.distance.min_km}
                    onChange={(n) => setPricingData((prev) => prev ? { ...prev, distance: { ...prev.distance, min_km: n } } : prev)}
                    className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 disabled:bg-gray-50 disabled:opacity-60"
                  />
                </div>
              </div>
              {pricingStrategy === 'hybrid' && (
                <>
                  <label className="flex items-center gap-2 text-[11px] text-gray-600">
                    <input
                      type="checkbox"
                      disabled={!pricingData.distance.enabled}
                      checked={pricingData.distance.replaces_base}
                      onChange={(e) => setPricingData((prev) => prev ? { ...prev, distance: { ...prev.distance, replaces_base: e.target.checked } } : prev)}
                      className="rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/30 disabled:opacity-60"
                    />
                    Replace per-type flat rate (otherwise adds on top)
                  </label>
                  {/* The replaces-base trap: a distance rule that replaces the
                      base deletes the per-type rate the merchant set above, so
                      hybrid stops "combining." Warn loudly with the one-click
                      fix. */}
                  {pricingData.distance.enabled && pricingData.distance.replaces_base && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
                      Heads up: distance is replacing your per-type base rate, so the per-type fee above won't apply. Uncheck this to add distance on top and keep both.
                    </p>
                  )}
                  {pricingData.distance.enabled && !pricingData.distance.replaces_base && (
                    <p className="text-[10px] text-gray-400">
                      Base fee is disabled while adding on top — your per-type rate above is the base. Only the per-km charge is added for distance.
                    </p>
                  )}
                </>
              )}
              {/* Warn the merchant when distance is on but every dial
                  is zero, the rule would silently never charge anything. */}
              {(pricingStrategy === 'distance' || pricingData.distance.enabled)
                && (Number(pricingData.distance.base_fee) || 0) === 0
                && (Number(pricingData.distance.per_km) || 0) === 0 && (
                <p className="text-[10px] text-amber-600">
                  Distance pricing is enabled but base fee and per-km are both zero, set at least one to charge by distance.
                </p>
              )}
            </>
          ) : null}
        </div>
      </div>
    )}

    {/* ----- Zones ----- */}
    {(pricingStrategy === 'zones' || pricingStrategy === 'hybrid') && (
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[13px] font-semibold text-gray-900">Delivery zones</h3>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Match by postcode or "within X km of pickup". The first matching zone wins.
            </p>
          </div>
          <button
            type="button"
            onClick={addZone}
            disabled={!pricingData}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#2548AB] border border-[#2548AB]/30 rounded-lg hover:bg-[#2548AB]/5 disabled:opacity-50"
          >
            <IconPlus className="w-3.5 h-3.5" /> Add zone
          </button>
        </div>
        <div className="p-5 space-y-3">
          {pricingData && pricingData.zones.length === 0 && (
            <p className="text-[11px] text-gray-400 italic">No zones yet, add one to override the rate for a specific area.</p>
          )}
          {pricingData?.zones.map((zone, idx) => {
            const zoneEnabled = zone.enabled !== false;
            return (
            <div key={zone.id ?? idx} className={`rounded-xl border border-gray-200 bg-gray-50 dark:border-slate-600/70 dark:bg-slate-800/70 shadow-sm dark:shadow-none p-3 space-y-2 transition-opacity ${zoneEnabled ? '' : 'opacity-70'}`}>
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={zone.name}
                  onChange={(e) => updateZone(idx, { name: e.target.value })}
                  placeholder="Zone name (e.g. Downtown)"
                  className="flex-1 px-2 py-1 text-[12px] font-semibold text-gray-900 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                />
                <label className="flex items-center gap-1.5 text-[10px] font-semibold text-gray-600 select-none">
                  <input
                    type="checkbox"
                    checked={zoneEnabled}
                    onChange={(e) => updateZone(idx, { enabled: e.target.checked })}
                    className="rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/30"
                  />
                  {zoneEnabled ? 'On' : 'Paused'}
                </label>
                <button
                  type="button"
                  onClick={() => removeZone(idx)}
                  className="text-[10px] font-semibold text-red-700 hover:text-red-800 px-2 py-1 rounded-md border border-red-200 bg-red-50 hover:bg-red-100 hover:border-red-300 transition-colors"
                >
                  Remove
                </button>
              </div>
              <div className={`grid grid-cols-1 ${pricingStrategy === 'hybrid' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2`}>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Match by</label>
                  <select
                    value={zone.match_type}
                    onChange={(e) => updateZone(idx, { match_type: e.target.value as DeliveryZoneConfig['match_type'] })}
                    className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                  >
                    <option value="postcodes">Postcode list</option>
                    <option value="distance_max_km">Within X km of pickup</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Fee ({currencySymbol(currency)})</label>
                  <NumberInput
                    min={0} step="0.01" placeholder="0"
                    value={zone.fee}
                    onChange={(n) => updateZone(idx, { fee: n })}
                    className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                  />
                </div>
                {pricingStrategy === 'hybrid' && (
                  <div className="flex items-end">
                    <label className="flex items-center gap-2 text-[11px] text-gray-600">
                      <input
                        type="checkbox"
                        checked={zone.replaces_base}
                        onChange={(e) => updateZone(idx, { replaces_base: e.target.checked })}
                        className="rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/30"
                      />
                      Replaces base fee
                    </label>
                  </div>
                )}
              </div>
              {zone.match_type === 'postcodes' ? (
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Postcodes (comma-separated)</label>
                  <PostcodeListInput
                    postcodes={zone.postcodes}
                    onCommit={(postcodes) => updateZone(idx, { postcodes })}
                    className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                  />
                  {zone.postcodes.length === 0 && (
                    <p className="mt-1 text-[10px] text-amber-600">Add at least one postcode, empty zones never match.</p>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Max distance from pickup (km)</label>
                  <input
                    type="number" min={0} step="0.1"
                    value={zone.distance_max_km ?? ''}
                    onChange={(e) => updateZone(idx, { distance_max_km: e.target.value === '' ? null : Number(e.target.value) })}
                    className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                  />
                  {(zone.distance_max_km == null || zone.distance_max_km <= 0) && (
                    <p className="mt-1 text-[10px] text-amber-600">Set a positive km radius, zero-radius zones never match.</p>
                  )}
                </div>
              )}
            </div>
            );
          })}
        </div>
      </div>
    )}

    {/* ----- Package-size tiers ----- */}
    {(pricingStrategy === 'package_size' || pricingStrategy === 'hybrid') && (
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[13px] font-semibold text-gray-900">Package-size tiers</h3>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Match by max weight (kg) and/or volume (L). Order tiers small → large, the first matching tier wins. Leave a constraint blank to skip it; leave both blank for a catch-all tier.
            </p>
          </div>
          <button
            type="button"
            onClick={addPackageSize}
            disabled={!pricingData}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#2548AB] border border-[#2548AB]/30 rounded-lg hover:bg-[#2548AB]/5 disabled:opacity-50"
          >
            <IconPlus className="w-3.5 h-3.5" /> Add tier
          </button>
        </div>
        <div className="p-5 space-y-3">
          {pricingData && (pricingData.package_sizes ?? []).length === 0 && (
            <p className="text-[11px] text-gray-400 italic">No size tiers yet, add one for small packages, large boxes, etc.</p>
          )}
          {(pricingData?.package_sizes ?? []).map((size, idx) => (
            <div key={size.id ?? idx} className="rounded-xl border border-gray-100 bg-gray-50/40 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={size.name}
                  onChange={(e) => updatePackageSize(idx, { name: e.target.value })}
                  placeholder="Tier name (e.g. Small, Medium, Large)"
                  className="flex-1 px-2 py-1 text-[12px] font-semibold text-gray-900 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                />
                <button
                  type="button"
                  onClick={() => removePackageSize(idx)}
                  className="text-[10px] font-semibold text-red-700 hover:text-red-800 px-2 py-1 rounded-md border border-red-200 bg-red-50 hover:bg-red-100 hover:border-red-300 transition-colors"
                >
                  Remove
                </button>
              </div>
              <div className={`grid grid-cols-1 ${pricingStrategy === 'hybrid' ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-2`}>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Max weight (kg)</label>
                  <input
                    type="number" min={0} step="0.1"
                    value={size.max_weight_kg ?? ''}
                    onChange={(e) => updatePackageSize(idx, { max_weight_kg: e.target.value === '' ? null : Number(e.target.value) })}
                    placeholder="any"
                    className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Max volume (L)</label>
                  <input
                    type="number" min={0} step="0.1"
                    value={size.max_volume_l ?? ''}
                    onChange={(e) => updatePackageSize(idx, { max_volume_l: e.target.value === '' ? null : Number(e.target.value) })}
                    placeholder="any"
                    className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Fee ({currencySymbol(currency)})</label>
                  <NumberInput
                    min={0} step="0.01" placeholder="0"
                    value={size.fee}
                    onChange={(n) => updatePackageSize(idx, { fee: n })}
                    className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                  />
                </div>
                {pricingStrategy === 'hybrid' && (
                  <div className="flex items-end">
                    <label className="flex items-center gap-2 text-[11px] text-gray-600">
                      <input
                        type="checkbox"
                        checked={size.replaces_base}
                        onChange={(e) => updatePackageSize(idx, { replaces_base: e.target.checked })}
                        className="rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/30"
                      />
                      Replaces base fee
                    </label>
                  </div>
                )}
              </div>
              {/* Per-unit overage — optional charge for weight/volume beyond
                  the tier's included allowance (e.g. +$1 per 2 kg over 5 kg). */}
              <div className="rounded-lg border border-dashed border-gray-200 bg-white/70 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">Per-unit overage (optional)</span>
                  <select
                    value={size.overage_unit ?? ''}
                    onChange={(e) => updatePackageSize(idx, { overage_unit: e.target.value === '' ? null : (e.target.value as 'kg' | 'l') })}
                    className="px-2 py-1 text-[11px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                  >
                    <option value="">Off</option>
                    <option value="kg">Per kg</option>
                    <option value="l">Per L</option>
                  </select>
                </div>
                {size.overage_unit && (
                  <>
                    <div className="grid grid-cols-3 gap-2 mt-2">
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Included</label>
                        <NumberInput
                          min={0} step="0.1" placeholder="0"
                          value={size.overage_included}
                          onChange={(n) => updatePackageSize(idx, { overage_included: n })}
                          className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Fee ({currencySymbol(currency)})</label>
                        <NumberInput
                          min={0} step="0.01" placeholder="0"
                          value={size.overage_fee}
                          onChange={(n) => updatePackageSize(idx, { overage_fee: n })}
                          className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Per every</label>
                        <NumberInput
                          min={0.1} step="0.1" placeholder="1"
                          value={size.overage_step}
                          onChange={(n) => updatePackageSize(idx, { overage_step: n })}
                          className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                        />
                      </div>
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1.5">
                      Adds {currencySymbol(currency)}{(Number(size.overage_fee) || 0).toFixed(2)} for every {Number(size.overage_step) || 1} {size.overage_unit === 'l' ? 'L' : 'kg'} beyond {Number(size.overage_included) || 0} {size.overage_unit === 'l' ? 'L' : 'kg'} included (rounded up per step).
                    </p>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    )}

    {/* ----- Adjustments (always visible, apply on top of any strategy) ----- */}
    <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-[13px] font-semibold text-gray-900">Adjustments</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Surcharges add to the fee and discounts reduce it — or make delivery free — for the days and times you choose. They layer on top of any pricing strategy and can stack on a single order.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => addSurcharge('surcharge')}
            disabled={!pricingData}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#2548AB] border border-[#2548AB]/30 rounded-lg hover:bg-[#2548AB]/5 disabled:opacity-50"
          >
            <IconPlus className="w-3.5 h-3.5" /> Add surcharge
          </button>
          <button
            type="button"
            onClick={() => addSurcharge('discount')}
            disabled={!pricingData}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-emerald-700 border border-emerald-300 rounded-lg hover:bg-emerald-50 disabled:opacity-50"
          >
            <IconPlus className="w-3.5 h-3.5" /> Add discount
          </button>
        </div>
      </div>
      <div className="p-5 space-y-3">
        {pricingData && pricingData.surcharges.length === 0 && (
          <p className="text-[11px] text-gray-400 italic">No adjustments yet — add a surcharge for peak times, or a discount for a happy-hour or free-delivery window.</p>
        )}
        {pricingData?.surcharges.map((sur, idx) => {
          const isEnabled = sur.enabled !== false;
          const isDiscount = sur.mode === 'discount';
          return (
          <div key={sur.id ?? idx} className={`rounded-xl border p-3 space-y-2 transition-opacity ${isEnabled ? 'border-gray-100 bg-gray-50/40' : 'border-gray-200 bg-gray-50/70 opacity-70'}`}>
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={sur.name}
                onChange={(e) => updateSurcharge(idx, { name: e.target.value })}
                placeholder={isDiscount ? 'Discount name (e.g. Happy hour)' : 'Surcharge name (e.g. Late night)'}
                className="flex-1 px-2 py-1 text-[12px] font-semibold text-gray-900 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
              />
              <label className="flex items-center gap-1.5 text-[10px] font-semibold text-gray-600 select-none">
                <input
                  type="checkbox"
                  checked={isEnabled}
                  onChange={(e) => updateSurcharge(idx, { enabled: e.target.checked })}
                  className="rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/30"
                />
                {isEnabled ? 'On' : 'Paused'}
              </label>
              <button
                type="button"
                onClick={() => removeSurcharge(idx)}
                className="text-[10px] font-semibold text-red-600 hover:text-red-700 px-2 py-1"
              >
                Remove
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Type</label>
                <select
                  value={isDiscount ? 'discount' : 'surcharge'}
                  onChange={(e) => updateSurcharge(idx, { mode: e.target.value as DeliverySurchargeConfig['mode'] })}
                  className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                >
                  <option value="surcharge">Surcharge (adds)</option>
                  <option value="discount">Discount (reduces)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Start</label>
                <input
                  type="time"
                  value={sur.start_time}
                  onChange={(e) => updateSurcharge(idx, { start_time: e.target.value })}
                  className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">End</label>
                <input
                  type="time"
                  value={sur.end_time}
                  onChange={(e) => updateSurcharge(idx, { end_time: e.target.value })}
                  className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Kind</label>
                <select
                  value={sur.kind}
                  onChange={(e) => updateSurcharge(idx, { kind: e.target.value as DeliverySurchargeConfig['kind'] })}
                  className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                >
                  <option value="flat">Flat {currencySymbol(currency)}</option>
                  <option value="percent">Percent %</option>
                </select>
              </div>
              <div>
                {/* Name the unit in the label AND inside the field. A bare "10"
                    in a box labelled "Amount" reads as either 10% or 10 dollars
                    — and the two are wildly different charges. */}
                <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">
                  {sur.kind === 'percent'
                    ? `Percentage (max ${isDiscount ? 100 : 500}%)`
                    : `Amount (${currencySymbol(currency)})`}
                </label>
                <div className="relative">
                  <NumberInput
                    min={0}
                    step="0.01"
                    max={sur.kind === 'percent' ? (isDiscount ? 100 : 500) : undefined}
                    placeholder="0"
                    value={sur.amount}
                    onChange={(n) => updateSurcharge(idx, { amount: n })}
                    className="w-full pl-2 pr-7 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                  />
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-gray-400">
                    {sur.kind === 'percent' ? '%' : currencySymbol(currency)}
                  </span>
                </div>
              </div>
            </div>
            {/* Say what the number DOES, with a worked example on the merchant's
                own figure — "10" next to a % sign still doesn't say 10% of what. */}
            <p className="text-[10px] text-gray-400">
              {sur.kind === 'percent' ? (
                <>
                  {isDiscount
                    ? '% off the running delivery fee (base plus any earlier adjustments). Set 100% for free delivery.'
                    : '% of the running delivery fee — base plus any earlier adjustments — so stacked percentages compound.'}
                  {sur.amount > 0 && (
                    <>
                      {' '}On a {currencySymbol(currency)}10.00 fee that is{' '}
                      <span className="font-semibold text-gray-500">
                        {isDiscount ? '−' : '+'}{currencySymbol(currency)}{((sur.amount / 100) * 10).toFixed(2)}
                      </span>.
                    </>
                  )}
                </>
              ) : (
                isDiscount
                  ? `A flat ${currencySymbol(currency)} amount taken off the delivery fee (never below ${currencySymbol(currency)}0.00).`
                  : `A flat ${currencySymbol(currency)} amount added to the delivery fee, whatever the distance.`
              )}
            </p>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Days</label>
              <div className="flex flex-wrap gap-1">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, dayIdx) => {
                  const active = sur.days.includes(dayIdx);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleSurchargeDay(idx, dayIdx)}
                      className={`px-2 py-1 text-[10px] font-bold rounded ${
                        active ? 'bg-[#2548AB] text-white' : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          );
        })}
      </div>
    </div>

    {/* ----- Live preview ----- */}
    <div className="rounded-xl border border-[#2548AB]/20 bg-[#2548AB]/5 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-[#2548AB]/10">
        <h3 className="text-[13px] font-semibold text-gray-900">Try your rules</h3>
        <p className="text-[11px] text-gray-500 mt-0.5">
          A calculator for testing: type any distance, time or postcode below to see the fee your rules would charge. Real orders use their actual route distance and order time, so their fee will differ from this example.
        </p>
        {/* Only on the merchant's own tab (no injected `api`): make it clear the
            rules edited here are the same ones that price live orders, so the
            preview reads as authoritative, not a throwaway sandbox. */}
        {!api && (
          <p className="text-[11px] text-gray-500 mt-1">
            Once saved, these rules price the delivery fee on Add order and customer checkout.
          </p>
        )}
        {/* The calculator quotes the edits in this form as-is — including ones
            not saved yet. Orders can only see saved rules, so say loudly when
            the two are out of sync (this is exactly the "preview shows a
            surcharge but Add order doesn't" confusion). */}
        {hasUnsavedChanges && (
          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
            Includes your unsaved edits — Add order and checkout keep using the last saved rules until you click Save changes.
          </p>
        )}
      </div>
      <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-3">
          {/* Delivery type only seeds the fee under flat / hybrid — under
              distance / zones / package-size every type prices the same, so
              the selector hides (exactly like the Add-order Options step). */}
          {previewShowsType && (
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Delivery type</label>
            <select
              value={previewType}
              onChange={(e) => setPreviewType(e.target.value as DeliveryFeeType)}
              className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
            >
              {(deliveryFeesData?.delivery_types ?? []).map((t) => (
                <option key={t.key} value={t.key}>{t.label}</option>
              ))}
            </select>
          </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            {previewShowsDistance && (
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Distance (km)</label>
              <input
                type="number" min={0} step="0.1"
                value={previewDistanceKm}
                onChange={(e) => setPreviewDistanceKm(e.target.value)}
                className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
              />
            </div>
            )}
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Time of day</label>
              <input
                type="time"
                value={previewTime}
                onChange={(e) => setPreviewTime(e.target.value)}
                className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
              />
            </div>
          </div>
          {previewShowsPostcode && (
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Postcode (optional)</label>
            <input
              type="text"
              value={previewPostcode}
              onChange={(e) => setPreviewPostcode(e.target.value)}
              placeholder="e.g. 10001"
              className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
            />
          </div>
          )}
          {(pricingStrategy === 'package_size' || pricingStrategy === 'hybrid') && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Weight (kg)</label>
                <input
                  type="number" min={0} step="0.1"
                  value={previewWeightKg}
                  onChange={(e) => setPreviewWeightKg(e.target.value)}
                  placeholder="any"
                  className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Volume (L)</label>
                <input
                  type="number" min={0} step="0.1"
                  value={previewVolumeL}
                  onChange={(e) => setPreviewVolumeL(e.target.value)}
                  placeholder="any"
                  className="w-full px-2 py-1.5 text-[12px] text-gray-700 bg-white border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                />
              </div>
            </div>
          )}
          {/* Blank weight/volume can silently skip EVERY tier when each one
              carries a constraint — the preview then shows only surcharges,
              which reads as a phantom fee ("set $10 fee with no tier added").
              Say why the tier fee is missing instead of letting them guess. */}
          {(pricingStrategy === 'package_size' || pricingStrategy === 'hybrid')
            && (pricingData?.package_sizes?.length ?? 0) > 0
            && previewWeightKg === '' && previewVolumeL === ''
            && (pricingData?.package_sizes ?? []).every((p) => (Number(p.max_weight_kg) || 0) > 0 || (Number(p.max_volume_l) || 0) > 0) && (
            <p className="text-[10px] text-amber-600">
              No package tier can match while weight and volume are blank — every tier has a weight or volume limit. Enter a weight or volume to see the tier fee; only adjustments apply until then.
            </p>
          )}
        </div>
        <DeliveryFeeQuoteCard
          fee={previewQuote?.fee ?? 0}
          breakdown={previewQuote?.breakdown ?? []}
          loading={!previewQuote}
          loadingLabel="Loading rules to compute the preview…"
          currency={currency}
          // Same heading + per-line explanations as the Add-order Options
          // card, so the two surfaces read word-for-word the same.
          label="How this fee is calculated"
          explainLines
        />
      </div>
    </div>

    {/* ----- Single Save bar ----- */}
    {(pricingData || pricingError || deliveryFeesData) && (
      <div className="flex items-center gap-3">
        <button
          onClick={handleSaveClick}
          disabled={(pricingSaving || deliveryFeesSaving) || (!pricingData && !deliveryFeesData)}
          className="px-5 py-1.5 bg-[#2548AB] text-white text-[12px] font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-60"
        >
          {(pricingSaving || deliveryFeesSaving) ? 'Saving…' : 'Save changes'}
        </button>
        {(pricingSavedMsg || deliveryFeesSavedMsg) && (
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
            {pricingSavedMsg || deliveryFeesSavedMsg}
          </span>
        )}
        {/* Dirty indicator beside Save so "orders don't match my rules yet"
            has an obvious cause + fix. Hidden while saving / just saved. */}
        {hasUnsavedChanges && !pricingSaving && !deliveryFeesSaving && !pricingSavedMsg && !deliveryFeesSavedMsg && (
          <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
            Unsaved changes
          </span>
        )}
      </div>
    )}

    <ConfirmDialog
      open={pendingAction !== null}
      title={pendingAction?.kind === 'restore-defaults' ? 'Restore default delivery rates?' : 'Save and clear unused pricing?'}
      message={
        pendingAction?.kind === 'restore-defaults'
          ? 'Every delivery type goes back to the platform default and your custom rates are cleared. This can\'t be undone.'
          : pendingAction?.kind === 'save-dropping'
            ? `Saving in the selected pricing model will clear your ${pendingAction.dropped.join(', ')}. This can't be undone.`
            : undefined
      }
      confirmLabel={pendingAction?.kind === 'restore-defaults' ? 'Restore defaults' : 'Save anyway'}
      variant="danger"
      onConfirm={() => {
        const action = pendingAction;
        setPendingAction(null);
        if (action?.kind === 'restore-defaults') void handleRestoreDeliveryDefaults();
        else if (action?.kind === 'save-dropping') void handleSaveAllDelivery();
      }}
      onCancel={() => setPendingAction(null)}
    />
  </div>
  );
};
