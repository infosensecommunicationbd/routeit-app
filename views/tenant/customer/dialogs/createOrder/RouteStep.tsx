import React from 'react';
import type { AddressData } from '../../../../../components/common/AddressFields';
import type { CoveringBranch } from '../../../../../services/orders';
import { SelectChevron } from '../../../../../components/common/SelectChevron';
import { LABEL_CLASS, MAX_DROPOFFS, SELECT_CLASS } from './constants';
import DropoffStopCard from './DropoffStopCard';
import PickupSection from './PickupSection';
import PickupBranchCard from './PickupBranchCard';
import type { DropoffStop, MapSelectionTarget, SavedAddressOption, ServiceConfig } from './types';

interface RouteStepProps {
  currentService: ServiceConfig;
  savedAddresses: SavedAddressOption[];
  addressesLoaded: boolean;
  pickupSavedId: number | null;
  pickupLat: number | null;
  pickupLng: number | null;
  setPickupLat: (lat: number | null) => void;
  setPickupLng: (lng: number | null) => void;
  pickupAddress: AddressData;
  setPickupAddress: (a: AddressData) => void;
  pickupNotes: string;
  setPickupNotes: (v: string) => void;
  selectPickupSaved: (id: number) => void;
  onUsePickupCustom: () => void;
  onSavePickupCustom: (label: string) => Promise<void>;
  onSaveDropoffCustom: (index: number, label: string) => Promise<void>;
  dropoffs: DropoffStop[];
  recentDestinations: string[];
  /** Hide one / all "Recent" destination chips (per-user dismissal only). */
  onDismissRecentDestination?: (address: string) => void;
  onClearRecentDestinations?: () => void;
  updateDropoff: (index: number, patch: Partial<DropoffStop>) => void;
  selectDropoffSaved: (index: number, id: number) => void;
  selectRecentDropoff: (index: number, raw: string) => void;
  moveDropoffStop: (index: number, direction: -1 | 1) => void;
  removeDropoffStop: (index: number) => void;
  addDropoffStop: () => void;
  toggleDropoffExpanded: (index: number) => void;
  selfContact: { name: string; phone: string };
  /** Store pickup — the customer collects at the store, so the pickup /
   *  dropoff address entry is replaced by a "collect at the store" banner. */
  isStorePickup: boolean;
  /** The branch the order ships from (auto-selected: first branch). When set,
   *  the pickup is LOCKED to this branch (a read-only card) — the customer picks
   *  a different store from the dropdown but never edits the address. Null only
   *  for merchants with no branch records (legacy editable pickup). */
  selectedBranch: CoveringBranch | null;
  /** Every active branch — powers the read-only "Pickup location" dropdown
   *  (rendered only when there's more than one store to choose from). */
  branches: CoveringBranch[];
  selectedBranchId: number | null;
  onSelectBranch: (id: number) => void;
  /** Open the live in-map pin session for the pickup / a dropoff. */
  startMapSelection: (target: MapSelectionTarget) => void;
  mapSelectionTarget: MapSelectionTarget | null;
}

const RouteStep: React.FC<RouteStepProps> = ({
  currentService,
  savedAddresses,
  addressesLoaded,
  pickupSavedId,
  pickupLat,
  pickupLng,
  setPickupLat,
  setPickupLng,
  pickupAddress,
  setPickupAddress,
  pickupNotes,
  setPickupNotes,
  selectPickupSaved,
  onUsePickupCustom,
  onSavePickupCustom,
  onSaveDropoffCustom,
  dropoffs,
  recentDestinations,
  onDismissRecentDestination,
  onClearRecentDestinations,
  updateDropoff,
  selectDropoffSaved,
  selectRecentDropoff,
  moveDropoffStop,
  removeDropoffStop,
  addDropoffStop,
  toggleDropoffExpanded,
  selfContact,
  isStorePickup,
  selectedBranch,
  branches,
  selectedBranchId,
  onSelectBranch,
  startMapSelection,
  mapSelectionTarget,
}) => {
  // Store pickup — no delivery address; show a "collect at the store" banner
  // in place of the pickup + dropoff cards (mirrors the merchant store-pickup
  // route section).
  if (isStorePickup) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="mb-1 text-lg font-bold text-gray-900 dark:text-slate-100">Store pickup</h2>
          <p className="text-[13px] text-gray-500 dark:text-slate-400">
            You'll collect this order at the store — no delivery address needed.
          </p>
        </div>
        {/* Multi-branch merchants: a read-only store picker so the customer can
            choose which store to collect from (the address itself is fixed). */}
        {branches.length > 1 && (
          <div>
            <label className={LABEL_CLASS}>Collect from</label>
            <div className="relative">
              <select
                value={selectedBranchId != null ? String(selectedBranchId) : ''}
                onChange={(event) => {
                  const id = Number(event.target.value);
                  if (Number.isFinite(id)) onSelectBranch(id);
                }}
                className={SELECT_CLASS}
              >
                {branches.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.name || 'Store'}{b.address ? ` - ${b.address}` : ''}
                  </option>
                ))}
              </select>
              <SelectChevron />
            </div>
          </div>
        )}
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-700/40 dark:bg-emerald-900/20">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 9l1-4h14l1 4M4 9v10a1 1 0 001 1h14a1 1 0 001-1V9M4 9h16" />
            </svg>
          </div>
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold text-gray-900 dark:text-slate-100">
              {selectedBranch?.name ? `Collect at ${selectedBranch.name}` : 'Collect at the store'}
            </h3>
            {selectedBranch?.address ? (
              <p className="mt-0.5 text-[12px] font-medium text-gray-700 dark:text-slate-200">{selectedBranch.address}</p>
            ) : null}
            <p className="mt-0.5 text-[12px] text-gray-600 dark:text-slate-300">
              Your order waits at the store for you to pick up. We'll let you know when it's ready — no driver and no delivery fee.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="mb-1 text-lg font-bold text-gray-900">Pickup & destination</h2>
        <p className="text-[13px] text-gray-500">
          {currentService.routesTo === 'merchant'
            ? 'The merchant will receive your order at the pickup address.'
            : 'A driver will collect from pickup and drop at your destination.'}
        </p>
      </div>

      {/* Pickup — locked to the selected branch (read-only). A "Pickup
          location" dropdown lets multi-branch customers switch stores without
          ever editing the address. Merchants with no branch records fall back
          to the legacy editable pickup. */}
      {selectedBranch ? (
        <PickupBranchCard
          branch={selectedBranch}
          branches={branches}
          selectedBranchId={selectedBranchId}
          onSelectBranch={onSelectBranch}
        />
      ) : (
        <PickupSection
          savedAddresses={savedAddresses}
          addressesLoaded={addressesLoaded}
          pickupSavedId={pickupSavedId}
          pickupAddress={pickupAddress}
          setPickupAddress={setPickupAddress}
          selectPickupSaved={selectPickupSaved}
          onUsePickupCustom={onUsePickupCustom}
          pickupLat={pickupLat}
          pickupLng={pickupLng}
          setPickupLat={setPickupLat}
          setPickupLng={setPickupLng}
          pickupNotes={pickupNotes}
          setPickupNotes={setPickupNotes}
          onSavePickupCustom={onSavePickupCustom}
          onSetOnMap={() => startMapSelection({ kind: 'pickup' })}
          isPinning={mapSelectionTarget?.kind === 'pickup'}
        />
      )}

      {/* Dropoff stops — one card per stop, merchant-pattern layout. */}
      <div className="space-y-3">
        {dropoffs.map((stop, idx) => {
          const isFirst = idx === 0;
          const isLast = idx === dropoffs.length - 1;
          return (
            <DropoffStopCard
              key={stop.id}
              stop={stop}
              index={idx}
              isFirst={isFirst}
              isLast={isLast}
              totalStops={dropoffs.length}
              savedAddresses={savedAddresses}
              recentDestinations={recentDestinations}
              onDismissRecentDestination={onDismissRecentDestination}
              onClearRecentDestinations={onClearRecentDestinations}
              selfContact={selfContact}
              updateDropoff={updateDropoff}
              selectDropoffSaved={selectDropoffSaved}
              selectRecentDropoff={selectRecentDropoff}
              moveDropoffStop={moveDropoffStop}
              removeDropoffStop={removeDropoffStop}
              onToggleExpanded={() => toggleDropoffExpanded(idx)}
              onSaveCustom={(label) => onSaveDropoffCustom(idx, label)}
              onSetOnMap={() => startMapSelection({ kind: 'dropoff', index: idx })}
              isPinning={mapSelectionTarget?.kind === 'dropoff' && mapSelectionTarget.index === idx}
            />
          );
        })}
      </div>

      {/* Add-stop row — helper text on the left, the action parked on the
          RIGHT (ml-auto keeps it right-aligned even when no helper renders). */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {/* Only the at-capacity notice remains — it explains why the add
            button is disabled. The running "N / 10 drop offs · fee
            recalculated…" line was noise on every multi-stop order. */}
        {dropoffs.length >= MAX_DROPOFFS && (
          <p className="text-[11px] text-gray-500">Max {MAX_DROPOFFS} drop offs per order.</p>
        )}
        <button
          type="button"
          onClick={addDropoffStop}
          disabled={dropoffs.length >= MAX_DROPOFFS}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-gray-300 px-4 py-2 text-[12px] font-semibold text-[#2548AB] transition-colors hover:border-[#2548AB]/40 hover:bg-[#2548AB]/5 disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-300 disabled:hover:bg-transparent sm:ml-auto"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Add another drop off
        </button>
      </div>
    </div>
  );
};

export default RouteStep;
