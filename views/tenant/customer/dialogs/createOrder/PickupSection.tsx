import React from 'react';
import AddressInput, { emptyAddressInputValue } from '../../../../../components/common/AddressInput';
import { formatAddressString, type AddressData } from '../../../../../components/common/AddressFields';
import { CompactSectionHeader } from '../../../../../components/common/CompactSectionHeader';
import { SelectChevron } from '../../../../../components/common/SelectChevron';
import { SaveAddressRow } from '../../../../../components/common/SaveAddressRow';
import { INPUT_CLASS, LABEL_CLASS, SECTION_CARD_CLASS, SELECT_CLASS } from './constants';
import type { SavedAddressOption } from './types';

interface PickupSectionProps {
  savedAddresses: SavedAddressOption[];
  addressesLoaded: boolean;
  pickupSavedId: number | null;
  pickupAddress: AddressData;
  setPickupAddress: (a: AddressData) => void;
  selectPickupSaved: (id: number) => void;
  /** Switch to the "custom address" path — clears the saved-address
   *  selection and any previously stamped pin so the editor opens on a
   *  clean slate. The parent's `createPickupHandlers` owns the state
   *  reset; this prop is the trigger. */
  onUsePickupCustom: () => void;
  pickupLat: number | null;
  pickupLng: number | null;
  setPickupLat: (lat: number | null) => void;
  setPickupLng: (lng: number | null) => void;
  /** Order-level pickup notes for the driver (e.g. "Ring the bell",
   *  "Leave keys with concierge"). Persisted on `pickup_notes`. */
  pickupNotes: string;
  setPickupNotes: (v: string) => void;
  /** Persist the current custom pickup address to the customer's address
   *  book under `label`, then anchor the pickup to it (flipping this card
   *  into saved mode). Resolves on success / rejects with a message. */
  onSavePickupCustom: (label: string) => Promise<void>;
  /** Open the live in-map pin session for this pickup (drag the side map +
   *  confirm). Mirrors the merchant "pin on the map" flow. */
  onSetOnMap: () => void;
  /** True while this pickup is the active pin target — shows the "move the
   *  map, then confirm" hint instead of the button. */
  isPinning: boolean;
}

const pickupIcon = (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 21s-7-6.5-7-12a7 7 0 1 1 14 0c0 5.5-7 12-7 12z" />
    <circle cx="12" cy="9" r="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} />
  </svg>
);

/**
 * Customer pickup card. Mirrors the merchant Add Order pickup section
 * (AddressSection): a single inline card with a CompactSectionHeader, a
 * saved-address dropdown, the shared AddressInput autocomplete + map-pin
 * component, and a driver-notes textarea. No tabs, no separate "Pin on map"
 * surface; the pin lives inside AddressInput so the merchant and customer
 * flows feel identical.
 */
const PickupSection: React.FC<PickupSectionProps> = ({
  savedAddresses,
  addressesLoaded,
  pickupSavedId,
  pickupAddress,
  setPickupAddress,
  selectPickupSaved,
  onUsePickupCustom,
  pickupLat,
  pickupLng,
  setPickupLat,
  setPickupLng,
  pickupNotes,
  setPickupNotes,
  onSavePickupCustom,
  onSetOnMap,
  isPinning,
}) => {
  const savedOption = pickupSavedId != null ? savedAddresses.find((a) => a.id === pickupSavedId) : undefined;
  const isSaved = !!savedOption;
  const selectValue = isSaved ? String(pickupSavedId) : '__custom__';

  return (
    <div className={SECTION_CARD_CLASS}>
      <CompactSectionHeader
        title="Pickup"
        required
        info="Where the driver should collect from."
        iconTone="bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300"
        icon={pickupIcon}
      />

      {/* Saved-address selector — mirrors the merchant's "Pickup location"
          dropdown. Falls through to the "Custom address" option so a one-off
          pickup can be typed below. */}
      {savedAddresses.length > 0 && (
        <div className="mb-3">
          <label className={LABEL_CLASS}>Pickup location</label>
          <div className="relative">
            <select
              value={selectValue}
              onChange={(event) => {
                const raw = event.target.value;
                if (raw === '__custom__') {
                  onUsePickupCustom();
                  return;
                }
                const id = Number(raw);
                if (Number.isFinite(id)) selectPickupSaved(id);
              }}
              className={SELECT_CLASS}
            >
              {savedAddresses.map((opt) => (
                <option key={opt.id} value={String(opt.id)}>
                  {opt.label}{opt.isDefault ? ' (default)' : ''} - {opt.formatted}
                </option>
              ))}
              <option value="__custom__">Custom address - enter manually</option>
            </select>
            <SelectChevron />
          </div>
        </div>
      )}

      {/* Saved mode — the dropdown is anchored to a saved address that
          already carries the full address + pin. Show a compact read-only
          summary instead of the editable input + structured boxes. Picking
          "Custom address" flips back to the editable AddressInput below. */}
      {addressesLoaded && isSaved && savedOption && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 dark:border-slate-600 dark:bg-slate-900/40">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-gray-900 dark:text-slate-100">{savedOption.label}</p>
              <p className="text-[12px] text-gray-600 dark:text-slate-300">{savedOption.formatted || formatAddressString(pickupAddress)}</p>
            </div>
            <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
              pickupLat != null && pickupLng != null
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700/40 dark:bg-emerald-900/20 dark:text-emerald-300'
                : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
            }`}>
              {pickupLat != null && pickupLng != null ? 'Pinned' : 'Will be matched on map'}
            </span>
          </div>
        </div>
      )}

      {/* Custom mode — shared AddressInput (autocomplete + pin) with the
          structured boxes collapsed behind an "Enter address details
          manually" disclosure, plus a "Save this address" row that adds it
          to the customer's address book for next time. */}
      {addressesLoaded && !isSaved && (
        <>
          <AddressInput
            required
            structuredFieldsCollapsible
            value={{
              ...emptyAddressInputValue(),
              ...pickupAddress,
              latitude: pickupLat,
              longitude: pickupLng,
            }}
            onChange={(v) => {
              setPickupAddress({
                street: v.street,
                city: v.city,
                state: v.state,
                postalCode: v.postalCode,
                country: v.country,
                country_id: v.country_id ?? null,
                state_id: v.state_id ?? null,
                city_id: v.city_id ?? null,
              });
              setPickupLat(v.latitude);
              setPickupLng(v.longitude);
            }}
            onClearPin={pickupLat !== null || pickupLng !== null
              ? () => { setPickupLat(null); setPickupLng(null); }
              : undefined}
          />
          <SaveAddressRow
            canSave={!!pickupAddress.street.trim() || (pickupLat != null && pickupLng != null)}
            onSave={onSavePickupCustom}
          />
        </>
      )}

      {/* Set on map — open the live pin session so the customer can drag the
          side map to their exact pickup and confirm (same as the merchant). */}
      {isPinning ? (
        <div className="mt-2 rounded-lg border border-[#2548AB]/20 bg-[#2548AB]/5 px-2.5 py-2 text-[11px] text-[#2548AB]">
          Move the map to your pickup, then confirm at the bottom of the map.
        </div>
      ) : (
        <button
          type="button"
          onClick={onSetOnMap}
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#2548AB] transition-colors hover:border-[#2548AB]/40 hover:bg-[#2548AB]/5 dark:border-slate-600 dark:bg-slate-800"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 21s-7-6.5-7-12a7 7 0 1 1 14 0c0 5.5-7 12-7 12z" /><circle cx="12" cy="9" r="2.5" strokeWidth={2} /></svg>
          Set on map
        </button>
      )}

      {/* Pickup notes — parity with the merchant pickup section's "Notes for
          driver" textarea. Persisted on `pickup_notes` server-side. */}
      <div className="mt-3">
        <label className={LABEL_CLASS}>Notes for driver</label>
        <textarea
          rows={2}
          value={pickupNotes}
          onChange={(e) => setPickupNotes(e.target.value)}
          placeholder="e.g. Ring the bell, leave keys with concierge"
          className={`${INPUT_CLASS} resize-none`}
        />
      </div>
    </div>
  );
};

export default PickupSection;
