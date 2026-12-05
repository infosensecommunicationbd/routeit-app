import React, { useEffect, useRef, useState } from 'react';
import AddressInput, { emptyAddressInputValue, type AddressInputValue } from '../AddressInput';
import { SaveAddressRow } from '../SaveAddressRow';
import CountryPhoneInput from '../CountryPhoneInput';
import { fetchCountries, findCountryById, type WorldCountry } from '../../../services/world';
import { getMerchantCountryId } from '../../../utils/regional';
import { CompactSectionHeader } from '../CompactSectionHeader';
import ToggleSwitch from '../ToggleSwitch';
import { SelectChevron } from '../SelectChevron';
import {
  dangerButtonClass,
  inputClass,
  labelClass,
  selectClass,
} from './tokens';
// TODO(phase2): `dropoffTypeLabels` + the address types are still sourced from
// the merchant advancedCreate folder. When the customer wizard is reshaped onto
// this shell, lift the shared address types/labels into a neutral home so this
// shared component no longer reaches back into a merchant view folder.
import { dropoffTypeLabels } from '../../../views/dashboard/orders/advancedCreate/constants';
import type {
  AddressPoint,
  AddressUpdateHandler,
  DropoffType,
  LocationSyncState,
} from '../../../views/dashboard/orders/advancedCreate/types';
import { isUsableCoordinate } from '../../../utils/coordinates';

export const AddressSection: React.FC<{
  kind: 'pickup' | 'dropoff';
  title: string;
  subtitle: string;
  point: AddressPoint;
  required?: boolean;
  showRemove?: boolean;
  onRemove?: () => void;
  onUpdate: AddressUpdateHandler;
  onAddressChange: (value: string) => void;
  onAddressBlur: () => void;
  onClearExactPin: () => void;
  syncState: LocationSyncState;
  isMapTarget: boolean;
  onStartMapSelection: () => void;
  stackedLayout?: boolean;
  hideHeader?: boolean;
  /** Merchant-only dropoff sub-fields. Default to always-on so the merchant
   *  renders exactly as before; a later customer caller can hide them. */
  showDropoffWorkflow?: boolean;
  showPriority?: boolean;
  /** Number of dropoffs, so the destination-priority select can offer
   *  "Priority 1…N". Defaults to 1. */
  priorityCount?: number;
  /** The selected customer's own name + phone. Drives the "Use customer info"
   *  quick-fill in the Recipient header (one tap copies BOTH into the fields)
   *  and is what a left-blank recipient falls back to at submit. Not rendered
   *  as placeholder text — the fields keep generic examples so a blank field
   *  never looks pre-filled. */
  recipientPlaceholder?: string | null;
  phonePlaceholder?: string | null;
  showProof?: boolean;
  /** Whether this point is currently anchored to a saved location/address
   *  (picked from the dropdown) or being entered freehand. In `saved` mode
   *  the editable address input + structured boxes are replaced by a compact
   *  read-only summary — the saved row already carries the full address +
   *  coords. In `custom` mode the AddressInput is shown with its structured
   *  fields collapsed behind an "Enter address details manually" disclosure. */
  addressMode?: 'saved' | 'custom';
  /** Read-only summary shown in `saved` mode: the saved row's label (e.g.
   *  "Home", warehouse name) + its formatted single-line address. */
  savedSummary?: { label?: string | null; formatted: string } | null;
  /** When provided (merchant dropoff with a selected customer), renders a
   *  "Save to customer's address book" row in custom mode. Receives the
   *  typed label + the full structured AddressInput value (which the parent
   *  wizard doesn't otherwise hold — it only keeps the single line + coords)
   *  so the caller can persist street/city/state/postal/FK ids + lat/lng. */
  onSaveCustomAddress?: (label: string, value: AddressInputValue) => Promise<void>;
  /** Structured parts of the saved address this point currently maps to, if
   *  any. The wizard only persists a single-line address + coords, so without
   *  this the city/state/postal/country dropdowns would start empty after a
   *  saved-address pick (only refilled by a reverse-geocode). Seeding them
   *  lets an already-pinned saved address carry its full structure forward. */
  seedStructured?: {
    street: string | null;
    city: string | null;
    state: string | null;
    postalCode: string | null;
    country: string | null;
    countryId: number | null;
    stateId: number | null;
    cityId: number | null;
  } | null;
  /** Fired when a pin / autocomplete result first attaches coordinates to this
   *  point. Lets the parent persist the resolved lat/lng (+ structure) back to
   *  the matching saved address. Receives the full structured AddressInput
   *  value so the caller can save city/state/postal alongside the coords. */
  onPin?: (value: AddressInputValue) => void;
}> = ({
  kind,
  title,
  subtitle,
  point,
  required = false,
  showRemove = false,
  onRemove,
  onUpdate,
  onAddressChange,
  onAddressBlur,
  onClearExactPin,
  syncState,
  isMapTarget,
  onStartMapSelection,
  stackedLayout = false,
  hideHeader = false,
  showDropoffWorkflow = true,
  showPriority = true,
  priorityCount = 1,
  recipientPlaceholder = null,
  phonePlaceholder = null,
  showProof = true,
  seedStructured = null,
  onPin,
  addressMode = 'custom',
  savedSummary = null,
  onSaveCustomAddress,
}) => {
  // The wizard only persists a single-line `address` + coords, so the
  // structured parts (city / state / postal / country) that a map pin or
  // autocomplete fills in would otherwise be discarded on the next render.
  // Mirror the full AddressInput value here so those fields stay populated
  // and editable after pinning. The parent still receives the formatted
  // single line (which feeds the order payload) + coords.
  // Build the mirrored AddressInput value for an external address swap. When
  // the swapped-in line maps to a saved address (`seedStructured`), seed the
  // street + city/state/postal/country (+ FK ids) from it so the structured
  // fields come through fully and an already-pinned saved address carries its
  // coords forward. Otherwise we only have the single line — drop the
  // structured parts we can't recover and let a pin / geocode refill them.
  const seedAddr = (): AddressInputValue =>
    seedStructured
      ? {
          ...emptyAddressInputValue(),
          street: seedStructured.street ?? point.address,
          city: seedStructured.city ?? '',
          state: seedStructured.state ?? '',
          postalCode: seedStructured.postalCode ?? '',
          country: seedStructured.country ?? '',
          country_id: seedStructured.countryId ?? null,
          state_id: seedStructured.stateId ?? null,
          city_id: seedStructured.cityId ?? null,
          latitude: point.coords?.lat ?? null,
          longitude: point.coords?.lng ?? null,
        }
      : {
          ...emptyAddressInputValue(),
          street: point.address,
          latitude: point.coords?.lat ?? null,
          longitude: point.coords?.lng ?? null,
        };

  const [addr, setAddr] = useState<AddressInputValue>(seedAddr);

  // The dial code belongs to the address, not to the person filling the form:
  // pickup is pinned to the store's country and dropoff to whatever country
  // this stop resolves to, so letting the picker roam produced numbers whose
  // prefix contradicted the address right beside it. Resolve the country here
  // and hand it to the phone field as a locked default.
  const [worldCountries, setWorldCountries] = useState<WorldCountry[]>([]);
  useEffect(() => {
    let alive = true;
    fetchCountries()
      .then((list) => { if (alive) setWorldCountries(list); })
      .catch(() => { /* non-fatal — the field just falls back to free choice */ });
    return () => { alive = false; };
  }, []);
  const phoneCountry = findCountryById(worldCountries, addr.country_id ?? getMerchantCountryId());
  // Tracks the last single-line address WE emitted, so a genuine external
  // swap (saved-address pick, walk-in reset, saved pickup location, mount
  // hydration) is distinguishable from the echo of our own edit.
  const lastEmittedRef = useRef(point.address);
  // Last coords we've seen attached to this point, so onChange can tell the
  // first attach of a pin (worth persisting) from later keystroke echoes.
  const lastPinRef = useRef<string | null>(
    point.coords ? `${point.coords.lat},${point.coords.lng}` : null,
  );

  // External address swap → re-seed (structured when we know the saved row).
  useEffect(() => {
    if (point.address === lastEmittedRef.current) return;
    lastEmittedRef.current = point.address;
    setAddr(seedAddr());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [point.address]);

  // Keep coords in sync when the wizard re-pins the same address line
  // (e.g. the background geocode resolves coords without changing text).
  useEffect(() => {
    const lat = point.coords?.lat ?? null;
    const lng = point.coords?.lng ?? null;
    setAddr((prev) => (prev.latitude === lat && prev.longitude === lng ? prev : { ...prev, latitude: lat, longitude: lng }));
  }, [point.coords?.lat, point.coords?.lng]);

  const locationState = point.locationSource === 'map' && point.coords
    ? { label: 'Exact map pin', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-700/40' }
    : point.locationSource === 'geocoded' && point.coords
      ? { label: 'Address matched on map', tone: 'bg-[#2548AB]/6 text-[#2548AB] border-[#2548AB]/20' }
    : point.address.trim()
      ? { label: 'Approximate map preview', tone: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/40' }
      : { label: 'No location on map yet', tone: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600' };

  const syncTone =
    syncState.status === 'error'
      ? 'text-rose-600'
      : syncState.status === 'approximate'
        ? 'text-amber-700'
        : syncState.status === 'success'
          ? 'text-emerald-700'
          : 'text-slate-500 dark:text-slate-400';

  return (
    <div className={hideHeader ? '' : 'rounded-xl border border-gray-300 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-800/60'}>
      {!hideHeader && (
        <CompactSectionHeader
          title={title}
          required={required}
          info={subtitle}
          iconTone={kind === 'pickup' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'}
          icon={
            kind === 'pickup' ? (
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M12 5v14" />
              </svg>
            ) : (
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19V5m0 14-5-5m5 5 5-5" />
              </svg>
            )
          }
          actions={
            showRemove && onRemove ? (
              <button
                type="button"
                onClick={onRemove}
                className={dangerButtonClass}
              >
                Remove
              </button>
            ) : null
          }
        />
      )}
      {hideHeader && showRemove && onRemove && (
        <div className="mb-2 flex items-center gap-1.5">
          <button type="button" onClick={onRemove} className={dangerButtonClass}>Remove</button>
        </div>
      )}

      {syncState.message && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          <span className={`rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium dark:border-slate-700 dark:bg-slate-800 ${syncTone}`}>
            {syncState.status === 'loading' ? 'Updating…' : syncState.message}
          </span>
        </div>
      )}

      {isMapTarget && (
        <div className="mb-2 rounded-lg border border-[#2548AB]/20 bg-[#2548AB]/5 px-2.5 py-2 text-[11px] text-[#2548AB]">
          Move the map to your location, then confirm at the bottom of the map.
        </div>
      )}

      {/* Saved mode — the dropdown above is anchored to a saved
          location/address that already carries the full address + coords.
          Show a compact read-only summary instead of the editable address
          input + structured boxes. Switching the dropdown to "Custom
          address" flips this back to the editable AddressInput below. */}
      {addressMode === 'saved' ? (
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 dark:border-slate-600 dark:bg-slate-900/40">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              {savedSummary?.label && (
                <p className="text-[12px] font-semibold text-gray-900 dark:text-slate-100">{savedSummary.label}</p>
              )}
              <p className="text-[12px] text-gray-600 dark:text-slate-300">
                {savedSummary?.formatted || point.address || 'No address yet'}
              </p>
            </div>
            <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${locationState.tone}`}>
              {locationState.label}
            </span>
          </div>
        </div>
      ) : (
      /* Custom mode — shared address input: autocomplete + pin button +
          collapsible structured fields. The wizard's side-map still picks
          up the coords once they're set. `hidePreview` drops the embedded
          mini map because the side panel already shows pickup/dropoff
          pins on the main map. A "Save to customer's address book" row is
          appended when the parent supplies `onSaveCustomAddress`. */
      <>
      <AddressInput
        required={required}
        structuredFieldsCollapsible
        // A wizard-dropped anchor is a handle to drag, not a location anyone
        // chose — the field must offer "Pin on map", not claim "Pinned ✓".
        pinIsPlaceholder={point.locationSource === 'anchor'}
        value={addr}
        onChange={(v) => {
          // Keep the full structured value locally so the city / state /
          // postal / country fields persist, and push only the formatted
          // single-line + coords back into the wizard's address state. The
          // wizard's own debounced geocode hook on `point.address` still
          // runs, keeping the existing pin-sync behaviour unchanged.
          setAddr(v);
          const formatted = [v.street, v.city, v.state, v.postalCode, v.country]
            .filter((s) => s && s.trim())
            .join(', ');
          const nextAddress = formatted || v.street;
          lastEmittedRef.current = nextAddress;
          onAddressChange(nextAddress);
          if (isUsableCoordinate(v.latitude, v.longitude)) {
            onUpdate('coords', { lat: v.latitude!, lng: v.longitude! });
            // First time coords attach (or they moved) → let the parent
            // persist them back to the matching saved address. Guard against
            // re-firing on every later keystroke that leaves coords untouched.
            const pinKey = `${v.latitude},${v.longitude}`;
            if (pinKey !== lastPinRef.current) {
              lastPinRef.current = pinKey;
              // Only a genuine move counts as choosing a location. This used to
              // fire on every change, so typing a single character while a
              // placeholder anchor sat on the map promoted that anchor to a
              // real pin without it having moved an inch.
              onUpdate('locationSource', 'geocoded');
              onPin?.(v);
            }
          } else {
            lastPinRef.current = null;
          }
        }}
        pinType={kind === 'pickup' ? 'pickup' : 'dropoff'}
        hidePreview
        onClearPin={point.coords ? onClearExactPin : undefined}
      />
      {onSaveCustomAddress && (
        <SaveAddressRow
          canSave={!!addr.street.trim() || isUsableCoordinate(addr.latitude, addr.longitude)}
          onSave={(label) => onSaveCustomAddress(label, addr)}
          title="Save to customer's address book (optional)"
        />
      )}
      </>
      )}

      {/* Recipient block header — a section label with the one-tap quick-fill
          aligned right, mirroring the customer wizard's "Use my info" row. The
          action copies the selected customer's name AND phone into both fields
          at once, and flips to a confirmed state while they match. */}
      {kind === 'dropoff' && (() => {
        const fillName = (recipientPlaceholder ?? '').trim();
        const fillPhone = (phonePlaceholder ?? '').trim();
        const usingCustomer = !!(fillName || fillPhone)
          && point.fullName.trim() === fillName
          && (fillPhone ? point.phone === fillPhone : true);
        return (
          <div className="mt-3 mb-1 flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Recipient</span>
            {(fillName || fillPhone) && (usingCustomer ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                Using customer info
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (fillName) onUpdate('fullName', fillName);
                  if (fillPhone) onUpdate('phone', fillPhone);
                }}
                className="shrink-0 text-[11px] font-semibold text-[#2548AB] transition-colors hover:underline dark:text-blue-300"
              >
                Use customer info
              </button>
            ))}
          </div>
        );
      })()}

      <div className={`${kind === 'dropoff' ? '' : 'mt-3'} grid gap-2.5 ${
        kind === 'dropoff'
          ? stackedLayout
            ? 'md:grid-cols-2'
            : 'lg:grid-cols-12'
          : stackedLayout
            ? 'md:grid-cols-2'
            : 'lg:grid-cols-8'
      }`}>
        <div className={kind === 'dropoff' ? (stackedLayout ? '' : 'lg:col-span-4') : stackedLayout ? '' : 'lg:col-span-5'}>
          {/* "Contact name", not "Contact" — the bare noun reads as "put the
              contact number here" when the field beside it is the phone, so
              merchants typed a number into the name. Mirrors "Recipient name". */}
          <label className={labelClass}>{kind === 'pickup' ? 'Pickup contact name' : 'Recipient name'}</label>
          <input
            type="text"
            value={point.fullName}
            onChange={(event) => onUpdate('fullName', event.target.value)}
            placeholder={kind === 'pickup' ? 'Store or sender contact' : 'e.g. Jane Doe'}
            className={inputClass}
          />
        </div>
        <div className={kind === 'dropoff' ? (stackedLayout ? '' : 'lg:col-span-3') : stackedLayout ? '' : 'lg:col-span-3'}>
          <label className={labelClass}>{kind === 'pickup' ? 'Phone' : 'Recipient phone'}</label>
          <CountryPhoneInput
            value={point.phone}
            onChange={(v) => onUpdate('phone', v)}
            defaultCountryIso2={phoneCountry?.iso2}
            lockCountry={!!phoneCountry}
            compact
          />
        </div>

        {kind === 'dropoff' ? (
          <>
            {showDropoffWorkflow && (
              <div className={stackedLayout ? '' : 'lg:col-span-2'}>
                <label className={labelClass}>Drop-off workflow</label>
                <div className="relative">
                  <select value={point.dropoffType} onChange={(event) => onUpdate('dropoffType', event.target.value as DropoffType)} className={selectClass}>
                    {Object.entries(dropoffTypeLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <SelectChevron />
                </div>
              </div>
            )}
            {showPriority && (
              <div className={stackedLayout ? '' : 'lg:col-span-2'}>
                <label className={labelClass}>Destination priority</label>
                <div className="relative">
                  <select
                    value={point.priority ?? ''}
                    onChange={(event) => {
                      const v = event.target.value;
                      onUpdate('priority', (v === '' ? undefined : Number(v)) as AddressPoint['priority']);
                    }}
                    className={selectClass}
                  >
                    {/* Auto = let the route optimiser place this stop. A number
                        pins its visit order (Priority 1 first, then 2, 3…). */}
                    <option value="">Auto</option>
                    {Array.from({ length: Math.max(1, priorityCount) }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>Priority {n}</option>
                    ))}
                  </select>
                  <SelectChevron />
                </div>
              </div>
            )}
            {showProof && (
              <div className={stackedLayout ? '' : 'lg:col-span-2'}>
                <label className={labelClass}>Proof</label>
                <div className="flex min-h-[38px] items-center justify-between rounded-lg border border-gray-200 bg-white px-3 py-2 dark:border-slate-600 dark:bg-slate-800">
                  <p className="text-[13px] text-gray-900 dark:text-slate-100">Required</p>
                  <ToggleSwitch checked={point.proofRequired} onChange={(checked) => onUpdate('proofRequired', checked)} />
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>

      <div className="mt-3">
        <label className={labelClass}>Notes for driver</label>
        <textarea
          rows={2}
          value={point.notesForDriver}
          onChange={(event) => onUpdate('notesForDriver', event.target.value)}
          placeholder={kind === 'pickup' ? 'Loading bay, package handoff, store instructions' : 'Unit number, gate code, leave-at-door details, or arrival note'}
          className={`${inputClass} min-h-[56px] resize-none`}
        />
      </div>
    </div>
  );
};

export default AddressSection;
