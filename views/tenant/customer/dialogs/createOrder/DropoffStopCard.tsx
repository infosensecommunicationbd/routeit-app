import React, { useState } from 'react';
import AddressInput, { emptyAddressInputValue } from '../../../../../components/common/AddressInput';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import CountryPhoneInput from '../../../../../components/common/CountryPhoneInput';
import { emptyAddress, formatAddressString } from '../../../../../components/common/AddressFields';
import RequiredMark from '../../../../../components/common/RequiredMark';
import { SelectChevron } from '../../../../../components/common/SelectChevron';
import { SaveAddressRow } from '../../../../../components/common/SaveAddressRow';
import { useMerchantPhoneCountryIso2 } from '../../../../../utils/useMerchantCountry';
import { INPUT_CLASS, LABEL_CLASS, SECTION_CARD_CLASS, SELECT_CLASS } from './constants';
// Shared vocabulary with the merchant wizard so both offer the same handoff
// workflows (customer / reception / safe drop / call before arrival).
import { dropoffTypeLabels } from '../../../../dashboard/orders/advancedCreate/constants';
import type { DropoffType } from '../../../../dashboard/orders/advancedCreate/types';
import type { DropoffStop, SavedAddressOption } from './types';

interface DropoffStopCardProps {
  stop: DropoffStop;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  savedAddresses: SavedAddressOption[];
  recentDestinations: string[];
  /** Hide one / all "Recent" destination chips. Per-user dismissal only —
   *  the chips derive from order history, which is never modified. Omit to
   *  render the chips without remove controls. */
  onDismissRecentDestination?: (address: string) => void;
  onClearRecentDestinations?: () => void;
  updateDropoff: (index: number, patch: Partial<DropoffStop>) => void;
  selectDropoffSaved: (index: number, id: number) => void;
  selectRecentDropoff: (index: number, raw: string) => void;
  moveDropoffStop: (index: number, direction: -1 | 1) => void;
  removeDropoffStop: (index: number) => void;
  /** Total stops on the order — drives the "Drop off N" vs "Drop off" title. */
  totalStops: number;
  /** Signed-in customer's own contact for the "Use my info" quick-fill. */
  selfContact: { name: string; phone: string };
  /** Toggle this card's collapsed/expanded state. */
  onToggleExpanded: () => void;
  /** Persist this stop's current custom address to the customer's address
   *  book under `label`, then anchor the stop to it (saved mode). Resolves
   *  on success / rejects with a message. */
  onSaveCustom: (label: string) => Promise<void>;
  /** Open the live in-map pin session for this dropoff (drag the side map +
   *  confirm). Mirrors the merchant "pin on the map" flow. */
  onSetOnMap: () => void;
  /** True while this dropoff is the active pin target — shows the "move the
   *  map, then confirm" hint instead of the button. */
  isPinning: boolean;
}

/**
 * Customer per-stop dropoff card. Mirrors the merchant Add Order dropoff
 * section (AdvancedCreateOrderView → AddressSection) — single inline
 * card, saved-address dropdown (when the customer has any), shared
 * AddressInput autocomplete + map-pin, recipient name + phone (always
 * shown, not behind a toggle), notes textarea, and optional scheduled
 * time. Collapses to a one-line summary (badge + recipient/address) when
 * it isn't the active stop, so a multi-stop order stays scannable.
 */
const DropoffStopCard: React.FC<DropoffStopCardProps> = ({
  stop,
  index,
  isFirst,
  isLast,
  savedAddresses,
  recentDestinations,
  onDismissRecentDestination,
  onClearRecentDestinations,
  updateDropoff,
  selectDropoffSaved,
  selectRecentDropoff,
  moveDropoffStop,
  removeDropoffStop,
  totalStops,
  selfContact,
  onToggleExpanded,
  onSaveCustom,
  onSetOnMap,
  isPinning,
}) => {
  const idx = index;
  // Recipient numbers are almost always in the merchant's country — open the
  // dial-code picker there instead of on a blank "Code".
  const phoneCountryIso2 = useMerchantPhoneCountryIso2();
  // "Clear all" recent destinations is permanent (localStorage-persisted
  // dismissal), so it's gated behind the shared ConfirmDialog. The single-chip
  // dismiss stays one-click — losing one suggestion is low-stakes.
  const [confirmClearRecent, setConfirmClearRecent] = useState(false);
  const stopAddressStr = formatAddressString(stop.address);
  // Saved when the stop is anchored to a saved address still in the list;
  // otherwise the customer is entering a one-off (custom) address.
  const savedOption = stop.savedId != null ? savedAddresses.find((a) => a.id === stop.savedId) : undefined;
  const isSaved = !!savedOption;

  // "Use my info" quick-fill — most customer deliveries are to themselves,
  // so one tap copies the signed-in customer's name + phone into the
  // recipient fields. `usingSelf` flips the control to a confirmed state.
  const hasSelf = !!(selfContact.name || selfContact.phone);
  const usingSelf = hasSelf
    && stop.recipientName.trim() === selfContact.name
    && (selfContact.phone ? stop.recipientPhone === selfContact.phone : true);
  const useMyInfo = () => updateDropoff(idx, {
    recipientName: selfContact.name,
    recipientPhone: selfContact.phone,
  });

  // Drive the saved-address dropdown from the stop's savedId — falling
  // through to "Custom address" when the customer is typing freely or
  // pinned on the map.
  const selectValue = stop.savedId != null && savedAddresses.some((a) => a.id === stop.savedId)
    ? String(stop.savedId)
    : '__custom__';

  return (
    <div className={SECTION_CARD_CLASS}>
      {/* Card header — number badge + stop title + summary + reorder /
          remove actions. Matches the merchant dropoff card shape. */}
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[13px] font-bold text-rose-600">
          {idx + 1}
        </span>
        <button type="button" onClick={onToggleExpanded} className="min-w-0 flex-1 text-left">
          <h3 className="text-[15px] font-bold text-gray-900 dark:text-slate-100">
            {/* Single-stop orders just say "Drop off"; multi-stop cards
                show their ordinal so the user can tell them apart. */}
            {totalStops <= 1 ? 'Drop off' : `Drop off ${idx + 1}`}<RequiredMark />
          </h3>
          {stopAddressStr ? (
            <p className="truncate text-[11px] text-gray-500 dark:text-slate-400">{stopAddressStr}</p>
          ) : (
            <p className="text-[11px] italic text-gray-400">No address yet</p>
          )}
        </button>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => moveDropoffStop(idx, -1)}
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-400 dark:hover:bg-slate-800"
            aria-label={`Move drop off ${idx + 1} up`}
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" /></svg>
          </button>
          <button
            type="button"
            disabled={isLast}
            onClick={() => moveDropoffStop(idx, 1)}
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-400 dark:hover:bg-slate-800"
            aria-label={`Move drop off ${idx + 1} down`}
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </button>
          {!isFirst && (
            <button
              type="button"
              onClick={() => removeDropoffStop(idx)}
              className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40"
              aria-label={`Remove drop off ${idx + 1}`}
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            </button>
          )}
          {/* Labelled collapse toggle — "Hide"/"Show" beside the chevron, so
              the affordance reads the same as the merchant drop-off card
              instead of a bare unlabelled arrow. */}
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-label={stop.expanded ? `Collapse drop off ${idx + 1}` : `Expand drop off ${idx + 1}`}
            aria-expanded={stop.expanded}
            className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1.5 text-[12px] font-semibold text-[#2548AB] transition-colors hover:bg-[#2548AB]/5"
          >
            {stop.expanded ? 'Hide' : 'Show'}
            <svg className={`h-4 w-4 transition-transform ${stop.expanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </button>
        </div>
      </div>

      {stop.expanded && (
        <>
      {/* Saved-address dropdown — only when the customer actually has
          any. Mirrors the merchant's per-customer saved-address selector
          on the merchant dropoff section. */}
      {savedAddresses.length > 0 && (
        <div className="mb-3">
          <label className={LABEL_CLASS}>Drop off location</label>
          <div className="relative">
            <select
              value={selectValue}
              onChange={(event) => {
                const raw = event.target.value;
                if (raw === '__custom__') {
                  // Clear the saved address AND its pin/coords so the custom
                  // entry starts clean — otherwise the AddressInput keeps the
                  // saved address's stale "Pinned ✓" coords.
                  updateDropoff(idx, { savedId: null, address: emptyAddress(), lat: null, lng: null });
                  return;
                }
                const id = Number(raw);
                if (Number.isFinite(id)) selectDropoffSaved(idx, id);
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

      {/* Recent destinations — small chip row beneath the dropdown when
          present. Cheaper than the old dedicated "Recent" tab and keeps
          the merchant-style flat layout. */}
      {recentDestinations.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 self-center mr-1">Recent</span>
          {recentDestinations.slice(0, 5).map((dest, dIdx) => {
            const isActive = stopAddressStr === dest;
            return (
              // Chip is a span wrapping two buttons (pick / remove) — a nested
              // <button> inside a <button> is invalid HTML.
              <span
                key={`${dest}-${dIdx}`}
                className={`inline-flex max-w-[220px] items-center rounded-full border transition-colors ${
                  isActive
                    ? 'border-[#2548AB]/40 bg-[#2548AB]/5 text-[#2548AB]'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectRecentDropoff(idx, dest)}
                  className="max-w-[180px] truncate px-2.5 py-1 text-[11px]"
                  title={dest}
                >
                  {dest}
                </button>
                {onDismissRecentDestination && (
                  <button
                    type="button"
                    onClick={() => onDismissRecentDestination(dest)}
                    aria-label={`Remove ${dest} from recent destinations`}
                    title="Remove from recent"
                    className="mr-1 rounded-full p-0.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
                  >
                    <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </span>
            );
          })}
          {onClearRecentDestinations && (
            <button
              type="button"
              onClick={() => setConfirmClearRecent(true)}
              className="self-center px-1 text-[11px] font-semibold text-gray-500 underline-offset-2 transition-colors hover:text-gray-700 hover:underline"
            >
              Clear all
            </button>
          )}
        </div>
      )}

      {/* Saved mode — anchored to a saved address that already carries the
          full address + pin. Show a read-only summary instead of the
          editable input + structured boxes. Switching the dropdown to
          "Custom address" flips back to the editable AddressInput below. */}
      {isSaved && savedOption ? (
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 dark:border-slate-600 dark:bg-slate-900/40">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-gray-900 dark:text-slate-100">{savedOption.label}</p>
              <p className="text-[12px] text-gray-600 dark:text-slate-300">{savedOption.formatted || stopAddressStr}</p>
            </div>
            <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
              stop.lat != null && stop.lng != null
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700/40 dark:bg-emerald-900/20 dark:text-emerald-300'
                : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
            }`}>
              {stop.lat != null && stop.lng != null ? 'Pinned' : 'Will be matched on map'}
            </span>
          </div>
        </div>
      ) : (
        /* Custom mode — autocomplete + map-pin with the structured boxes
            collapsed behind a disclosure, plus a "Save this address" row. */
        <>
          <AddressInput
            required
            structuredFieldsCollapsible
            value={{
              ...emptyAddressInputValue(),
              ...stop.address,
              latitude: stop.lat,
              longitude: stop.lng,
            }}
            onChange={(v) => {
              updateDropoff(idx, {
                address: {
                  street: v.street,
                  city: v.city,
                  state: v.state,
                  postalCode: v.postalCode,
                  country: v.country,
                  country_id: v.country_id ?? null,
                  state_id: v.state_id ?? null,
                  city_id: v.city_id ?? null,
                },
                lat: v.latitude,
                lng: v.longitude,
                // Address edit clears any saved-address pin — the user is now
                // describing a new place.
                savedId: null,
              });
            }}
            onClearPin={stop.lat !== null || stop.lng !== null
              ? () => updateDropoff(idx, { lat: null, lng: null })
              : undefined}
          />
          <SaveAddressRow
            canSave={!!stop.address.street.trim() || (stop.lat != null && stop.lng != null)}
            onSave={onSaveCustom}
          />
        </>
      )}

      {/* Set on map — open the live pin session so the customer can drag the
          side map to the exact drop-off and confirm (same as the merchant). */}
      {isPinning ? (
        <div className="mt-2 rounded-lg border border-[#2548AB]/20 bg-[#2548AB]/5 px-2.5 py-2 text-[11px] text-[#2548AB]">
          Move the map to the drop-off, then confirm at the bottom of the map.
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

      {/* Recipient name + phone, with a one-tap "Use my info" quick-fill
          (most customer deliveries are to oneself). */}
      <div className="mt-3 mb-1 flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Recipient</span>
        {hasSelf && (
          usingSelf ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
              <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              Using your info
            </span>
          ) : (
            <button
              type="button"
              onClick={useMyInfo}
              className="text-[11px] font-semibold text-[#2548AB] transition-colors hover:underline"
            >
              Use my info
            </button>
          )
        )}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={LABEL_CLASS}>Recipient name</label>
          <input
            type="text"
            value={stop.recipientName}
            onChange={(e) => updateDropoff(idx, { recipientName: e.target.value })}
            placeholder="e.g. Jane Doe"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Recipient phone</label>
          <CountryPhoneInput
            value={stop.recipientPhone}
            onChange={(v) => updateDropoff(idx, { recipientPhone: v })}
            defaultCountryIso2={phoneCountryIso2}
            compact
          />
        </div>
      </div>

      {/* Dropoff workflow + proof — the same two handoff controls the merchant
          dropoff card carries, so a customer can say how they want the parcel
          handed over and whether proof of delivery is captured. Both ride the
          create payload as dropoff_type / proof_required. */}
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={LABEL_CLASS}>Dropoff workflow</label>
          <div className="relative">
            <select
              value={stop.dropoffType}
              onChange={(e) => updateDropoff(idx, { dropoffType: e.target.value as DropoffType })}
              className={SELECT_CLASS}
            >
              {(Object.keys(dropoffTypeLabels) as DropoffType[]).map((key) => (
                <option key={key} value={key}>{dropoffTypeLabels[key]}</option>
              ))}
            </select>
            <SelectChevron />
          </div>
        </div>
        <div>
          <label className={LABEL_CLASS}>Proof</label>
          <div className="flex min-h-[40px] items-center justify-between rounded-lg border border-gray-200 bg-white px-3 dark:border-slate-600 dark:bg-slate-800">
            <span className="text-[13px] text-gray-700 dark:text-slate-200">Required</span>
            <button
              type="button"
              role="switch"
              aria-checked={stop.proofRequired}
              aria-label="Proof of delivery required"
              onClick={() => updateDropoff(idx, { proofRequired: !stop.proofRequired })}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                stop.proofRequired ? 'bg-[#2548AB]' : 'bg-gray-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  stop.proofRequired ? 'translate-x-4' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Notes for driver — same field the merchant pickup/dropoff cards
          carry. */}
      <div className="mt-3">
        <label className={LABEL_CLASS}>Notes for driver</label>
        <textarea
          rows={2}
          value={stop.notes}
          onChange={(e) => updateDropoff(idx, { notes: e.target.value })}
          placeholder="e.g. Leave at the front desk"
          className={`${INPUT_CLASS} resize-none`}
        />
      </div>
        </>
      )}

      {/* Clear-all confirmation — the dismissal list is persisted, so a stray
          click would permanently hide every suggestion. z-[200] sits above the
          create-order wizard dialog. */}
      <ConfirmDialog
        open={confirmClearRecent}
        title="Clear all recent destinations?"
        message="They are hidden permanently and won't be suggested again."
        confirmLabel="Clear all"
        variant="danger"
        onConfirm={() => {
          setConfirmClearRecent(false);
          onClearRecentDestinations?.();
        }}
        onCancel={() => setConfirmClearRecent(false)}
      />
    </div>
  );
};

export default DropoffStopCard;
