import React from 'react';
import RequiredMark from '../../../../../components/common/RequiredMark';
import { formatRouteDistance, formatRouteDuration } from '../../../../../utils/formatRouteSummary';
import { FALLBACK_ETA_MIN_PER_KM } from '../../../../../services/routing';
import { labelClass, selectClass, dashedAccentButtonClass } from '../constants';
import { createIdleLocationSyncState } from '../helpers';
import { InfoHint } from './InfoHint';
import { SelectChevron } from './SelectChevron';
import { AddressSection } from './AddressSection';
import type { useAdvancedCreateOrder } from '../hooks/useAdvancedCreateOrder';

type WizardGroups = ReturnType<typeof useAdvancedCreateOrder>;

// Route section — pickup card with the saved-location select, the stop
// optimizer + out-of-zone banners, the store-pickup banner, and the dropoff
// cards (saved vs custom address modes) with add/remove. Shown on the
// Customer step once a customer is chosen.
export const RouteSection: React.FC<{
  modeGates: WizardGroups['modeGates'];
  wizard: WizardGroups['wizard'];
  route: WizardGroups['route'];
  customer: WizardGroups['customer'];
  map: WizardGroups['map'];
}> = ({ modeGates, wizard, route, customer, map }) => {
  const { isStorePickup } = modeGates;
  const { mapSelectionTarget } = wizard;
  const {
    collectionFrom, setCollectionFrom,
    tenantLocations,
    pickupLocationId, setPickupLocationId,
    deliverTo,
    pickupExpanded, setPickupExpanded,
    pickupLocationSync,
    dropoffLocationSync, setDropoffLocationSyncState,
    bumpDropoffSyncRequest,
    updateCollectionFrom, updateDeliverTo,
    addDropoff, removeDropoff, moveDropoff,
    handlePickupAddressChange, handleDropoffAddressChange,
    clearPickupExactPin, clearDropoffExactPin,
    syncPickupAddressToMap, syncDropoffAddressToMap,
    optimizerSummary, handleOptimizeStops,
  } = route;
  const { selectedCustomer, persistPinToSavedAddress, saveDropoffToCustomerBook } = customer;
  const { startMapSelection, pickupOutOfZone, dropoffOutOfZone, totalOutOfZone } = map;

  // Per-dropoff collapse — mirrors the pickup card's expand/collapse. Tracks the
  // COLLAPSED stop ids (by point.id) so every stop defaults to expanded and a
  // freshly-added dropoff opens ready to fill; collapsing hides the address +
  // recipient/workflow/proof body behind a one-line recipient · address summary.
  const [collapsedDropoffs, setCollapsedDropoffs] = React.useState<Set<string>>(() => new Set());
  const toggleDropoff = (id: string) =>
    setCollapsedDropoffs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Drag-to-reorder state. `dragArmed` gates the card's `draggable` flag so a
  // drag only starts from the grip handle — without it, selecting text in the
  // expanded card's inputs would start a drag instead.
  const [dragArmed, setDragArmed] = React.useState(false);
  const [dragIndex, setDragIndex] = React.useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = React.useState<number | null>(null);
  const endDrag = () => { setDragIndex(null); setDragOverIndex(null); setDragArmed(false); };
  // Square icon button shared by the reorder arrows + the remove trash.
  const stopIconButtonClass = 'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-gray-400 transition disabled:cursor-not-allowed disabled:opacity-30';

  return (
    <div className="mt-4 space-y-4">
      <div className="rounded-2xl border border-gray-300 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/60">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-300">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 21s-7-6.5-7-12a7 7 0 1 1 14 0c0 5.5-7 12-7 12z" />
                <circle cx="12" cy="9" r="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-[15px] font-bold text-gray-900 dark:text-slate-100">Pickup<RequiredMark /></h3>
                <InfoHint text="Where the driver picks up the order. Auto-filled from your saved warehouse locations." />
              </div>
              {!pickupExpanded && (
                <p className="truncate text-[12px] text-gray-500 dark:text-slate-400">
                  {collectionFrom.address.trim() || 'No pickup address set'}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPickupExpanded((v) => !v)}
            aria-expanded={pickupExpanded}
            className="inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold text-[#2548AB] hover:text-[#1e3d8f] dark:text-blue-300 dark:hover:text-blue-200"
          >
            {pickupExpanded ? 'Hide' : 'Change'}
            <svg className={`h-3.5 w-3.5 transition-transform ${pickupExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>
        {pickupExpanded && (
        <>
        {tenantLocations.length > 0 && (
          <div className="mb-3 mt-3">
            <label className={labelClass}>Pickup location<RequiredMark /></label>
            <div className="relative">
              <select
                value={pickupLocationId != null ? String(pickupLocationId) : '__custom__'}
                onChange={(event) => {
                  const nextId = event.target.value;
                  if (nextId === '__custom__') {
                    // User wants a one-off pickup address — clear the
                    // saved-location pre-fill so they can type freely.
                    setPickupLocationId(null);
                    setCollectionFrom((prev) => ({
                      ...prev,
                      address: '',
                      fullName: '',
                      phone: '',
                      coords: null,
                      locationSource: null,
                    }));
                    return;
                  }
                  const next = tenantLocations.find((l) => String(l.id) === nextId);
                  if (!next) return;
                  const hasCoords = next.latitude != null && next.longitude != null;
                  setPickupLocationId(next.id);
                  setCollectionFrom((prev) => ({
                    ...prev,
                    address: next.address,
                    fullName: next.name,
                    phone: next.phone ?? prev.phone,
                    coords: hasCoords ? { lat: next.latitude!, lng: next.longitude! } : null,
                    locationSource: hasCoords ? 'geocoded' : null,
                  }));
                  // Saved location was created without lat/lng —
                  // geocode the typed address so the pin appears
                  // on the map without forcing the user to click
                  // "Pin on map" first.
                  if (!hasCoords && next.address.trim()) {
                    void syncPickupAddressToMap(next.address);
                  }
                }}
                className={selectClass}
              >
                {tenantLocations.map((l) => (
                  <option key={l.id} value={String(l.id)}>
                    {l.name}{l.isDefault ? ' (default)' : ''} - {l.address}
                  </option>
                ))}
                <option value="__custom__">Custom address - enter manually</option>
              </select>
              <SelectChevron />
            </div>
          </div>
        )}
        <AddressSection
          kind="pickup"
          title="Pickup"
          subtitle="Where the driver should collect the order."
          point={collectionFrom}
          required
          hideHeader
          addressMode={pickupLocationId != null ? 'saved' : 'custom'}
          savedSummary={
            pickupLocationId != null
              ? (() => {
                  const loc = tenantLocations.find((l) => String(l.id) === String(pickupLocationId));
                  return { label: loc?.name ?? null, formatted: loc?.address ?? collectionFrom.address };
                })()
              : null
          }
          onUpdate={updateCollectionFrom}
          onAddressChange={handlePickupAddressChange}
          onAddressBlur={() => void syncPickupAddressToMap()}
          onClearExactPin={clearPickupExactPin}
          syncState={pickupLocationSync}
          isMapTarget={mapSelectionTarget?.type === 'pickup'}
          onStartMapSelection={() => startMapSelection({ type: 'pickup' })}
          stackedLayout
        />
        </>
        )}
      </div>

      {optimizerSummary && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 dark:border-emerald-700/40 dark:bg-emerald-900/20">
          <div className="flex items-center gap-2">
            <svg className="h-4 w-4 text-emerald-600 dark:text-emerald-300" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 7.5h13.5M3 12h13.5m-13.5 4.5h13.5M19.5 7.5h.008v.008H19.5V7.5Zm0 4.5h.008v.008H19.5V12Zm0 4.5h.008v.008H19.5V16.5Z" />
            </svg>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-emerald-900 dark:text-emerald-200">
                {optimizerSummary.isOptimal ? 'Optimal stop order' : 'Reorder for shorter route'}
              </p>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                {optimizerSummary.isOptimal
                  ? `${formatRouteDistance(optimizerSummary.currentTotalKm)} total - already the shortest sequence.`
                  : `Save ${formatRouteDistance(optimizerSummary.savedKm)} · ${formatRouteDuration(optimizerSummary.savedKm * FALLBACK_ETA_MIN_PER_KM)} by swapping stops.`}
              </p>
            </div>
          </div>
          {!optimizerSummary.isOptimal && (
            <button
              type="button"
              onClick={handleOptimizeStops}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              Optimize order
            </button>
          )}
        </div>
      )}

      {totalOutOfZone > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 dark:border-amber-500/40 dark:bg-amber-500/15">
          <div className="flex items-start gap-2">
            <svg className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m0 3.75h.008v.008H12v-.008zM12 3a9 9 0 100 18 9 9 0 000-18z" />
            </svg>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-amber-900 dark:text-amber-200">
                {totalOutOfZone === 1 ? '1 stop' : `${totalOutOfZone} stops`} outside the delivery zone
              </p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                {pickupOutOfZone && 'Pickup is outside coverage. '}
                {Object.entries(dropoffOutOfZone)
                  .filter(([, out]) => out)
                  .map(([id]) => {
                    const idx = deliverTo.findIndex((s) => s.id === id);
                    if (idx < 0) return null;
                    // Drop the index suffix when the order has a
                    // single drop off — same rule the dropoff
                    // card heading already uses above.
                    return deliverTo.length > 1 ? `Drop-off ${idx + 1}` : 'Drop-off';
                  })
                  .filter(Boolean)
                  .join(', ')}
                {Object.values(dropoffOutOfZone).some(Boolean) ? ' falls outside the zone.' : ''}
                {' '}
                You can still create the order; the dispatcher should confirm before assigning.
              </p>
            </div>
          </div>
        </div>
      )}

      {isStorePickup ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm dark:border-emerald-700/40 dark:bg-emerald-900/20">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 9.5L12 3l9 6.5M5 10v9a1 1 0 001 1h12a1 1 0 001-1v-9" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 21v-6h6v6" /></svg>
            </div>
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold text-gray-900 dark:text-slate-100">Customer pickup</h3>
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">Collected at the store</p>
            </div>
          </div>
          <div className="mt-3 rounded-xl border border-emerald-100 bg-white/70 p-3 dark:border-emerald-800/40 dark:bg-slate-800/40">
            <p className="text-[13px] font-semibold text-gray-900 dark:text-slate-100">{collectionFrom.fullName || 'Store'}</p>
            <p className="mt-0.5 text-[12px] text-gray-600 dark:text-slate-300">{collectionFrom.address.trim() || 'Set your store location on the pickup card above.'}</p>
          </div>
          <p className="mt-2.5 text-[12px] leading-relaxed text-gray-500 dark:text-slate-400">
            The customer collects this order at the store, so there's no delivery address and no driver to assign.
          </p>
        </div>
      ) : (
      <div className="space-y-3">
        {deliverTo.map((point, index) => {
          const isExpanded = !collapsedDropoffs.has(point.id);
          return (
          <div
            key={point.id}
            draggable={dragArmed && deliverTo.length > 1}
            onDragStart={(e) => { setDragIndex(index); e.dataTransfer.effectAllowed = 'move'; }}
            onDragEnd={endDrag}
            onDragOver={(e) => {
              if (dragIndex === null || dragIndex === index) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              setDragOverIndex(index);
            }}
            onDragLeave={() => setDragOverIndex((cur) => (cur === index ? null : cur))}
            onDrop={(e) => {
              e.preventDefault();
              if (dragIndex !== null && dragIndex !== index) moveDropoff(dragIndex, index);
              endDrag();
            }}
            className={`rounded-2xl border bg-white p-4 shadow-sm transition dark:bg-slate-800/60 ${
              dragIndex === index ? 'opacity-50' : ''
            } ${
              dragOverIndex === index
                ? 'border-[#2548AB] ring-2 ring-[#2548AB]/20 dark:border-blue-400'
                : 'border-gray-300 dark:border-slate-700'
            }`}
          >
            <div className={`flex items-center justify-between gap-3 ${isExpanded ? 'mb-3' : ''}`}>
              <div className="flex min-w-0 items-center gap-3">
                {/* Grip — press it to arm the card's draggable flag, then drag
                    the stop anywhere in the list to renumber the route. */}
                {deliverTo.length > 1 && (
                  <span
                    role="button"
                    tabIndex={-1}
                    aria-label={`Drag to reorder drop-off ${index + 1}`}
                    title="Drag to reorder"
                    onMouseDown={() => setDragArmed(true)}
                    onMouseUp={() => setDragArmed(false)}
                    className="-ml-1 shrink-0 cursor-grab text-gray-300 transition hover:text-gray-500 active:cursor-grabbing dark:text-slate-600 dark:hover:text-slate-400"
                  >
                    <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                      <circle cx="7.5" cy="4.5" r="1.4" /><circle cx="12.5" cy="4.5" r="1.4" />
                      <circle cx="7.5" cy="10" r="1.4" /><circle cx="12.5" cy="10" r="1.4" />
                      <circle cx="7.5" cy="15.5" r="1.4" /><circle cx="12.5" cy="15.5" r="1.4" />
                    </svg>
                  </span>
                )}
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19V5m0 14-5-5m5 5 5-5" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-[15px] font-bold text-gray-900 dark:text-slate-100">
                      {deliverTo.length > 1 ? `Drop-off ${index + 1}` : 'Drop-off'}<RequiredMark />
                    </h3>
                    <InfoHint text="Destination, recipient, handoff workflow, and proof settings." />
                  </div>
                  {!isExpanded && (
                    <p className="truncate text-[12px] text-gray-500 dark:text-slate-400">
                      {point.fullName.trim() ? `${point.fullName.trim()} · ` : ''}
                      {point.address.trim() || 'No delivery address set'}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {deliverTo.length > 1 && (
                  <>
                    {/* Move up / down — the stop's position in the list IS its
                        visit order, so these renumber the route directly. */}
                    <button
                      type="button"
                      onClick={() => moveDropoff(index, index - 1)}
                      disabled={index === 0}
                      aria-label={`Move drop-off ${index + 1} up`}
                      title="Move up"
                      className={`${stopIconButtonClass} hover:bg-gray-100 hover:text-gray-700 disabled:hover:bg-transparent disabled:hover:text-gray-400 dark:hover:bg-slate-700 dark:hover:text-slate-200`}
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => moveDropoff(index, index + 1)}
                      disabled={index === deliverTo.length - 1}
                      aria-label={`Move drop-off ${index + 1} down`}
                      title="Move down"
                      className={`${stopIconButtonClass} hover:bg-gray-100 hover:text-gray-700 disabled:hover:bg-transparent disabled:hover:text-gray-400 dark:hover:bg-slate-700 dark:hover:text-slate-200`}
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeDropoff(index)}
                      aria-label={`Remove drop-off ${index + 1}`}
                      title="Remove drop-off"
                      className={`${stopIconButtonClass} hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 dark:hover:text-red-300`}
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M14.5 11v6m-5-6v6M4 7h16M10 7V5a1 1 0 011-1h2a1 1 0 011 1v2m4 0v12a1 1 0 01-1 1H7a1 1 0 01-1-1V7" />
                      </svg>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => toggleDropoff(point.id)}
                  aria-expanded={isExpanded}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2548AB] hover:text-[#1e3d8f] dark:text-blue-300 dark:hover:text-blue-200"
                >
                  {isExpanded ? 'Hide' : 'Change'}
                  <svg className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>
            </div>
            {isExpanded && (<>
            {index === 0 && selectedCustomer && selectedCustomer.addresses.length > 0 && (
              <div className="mb-3">
                <label className={labelClass}>Delivery address<RequiredMark /></label>
                <div className="relative">
                  <select
                    value={(() => {
                      const matchIdx = selectedCustomer.addresses.findIndex((a) => a.address.trim() === point.address.trim());
                      return matchIdx >= 0 ? String(matchIdx) : '__custom__';
                    })()}
                    onChange={(event) => {
                      const raw = event.target.value;
                      if (raw === '__custom__') {
                        // Clear the pre-filled saved address AND its
                        // pin/coords + sync state so the custom entry
                        // starts on a clean slate. Without clearing
                        // coords the AddressInput would keep showing
                        // the previously-selected saved address's
                        // stale "Pinned ✓" even though the merchant
                        // hasn't pinned anything yet.
                        updateDeliverTo(index, 'address', '');
                        updateDeliverTo(index, 'coords', null);
                        updateDeliverTo(index, 'locationSource', null);
                        bumpDropoffSyncRequest(point.id);
                        setDropoffLocationSyncState(point.id, createIdleLocationSyncState());
                        return;
                      }
                      const idx = Number(raw);
                      if (Number.isNaN(idx) || idx < 0) return;
                      const addr = selectedCustomer.addresses[idx];
                      if (!addr) return;
                      updateDeliverTo(index, 'address', addr.address);
                      updateDeliverTo(index, 'fullName', selectedCustomer.name);
                      updateDeliverTo(index, 'phone', addr.phone || selectedCustomer.phone || '');
                      if (addr.latitude != null && addr.longitude != null) {
                        // Saved address is already pinned — carry
                        // its coords forward as-is. No geocode, no
                        // suggestions, no "Map updated…" hint; the
                        // structured fields seed from the saved row
                        // via `seedStructured` below.
                        updateDeliverTo(index, 'coords', { lat: addr.latitude, lng: addr.longitude });
                        updateDeliverTo(index, 'locationSource', 'map');
                        bumpDropoffSyncRequest(point.id);
                        setDropoffLocationSyncState(point.id, createIdleLocationSyncState());
                      } else if (addr.address.trim()) {
                        // No saved coords — geocode so the dropoff
                        // pin appears on the map without forcing a
                        // manual "Pin on map". A later manual pin is
                        // persisted back to this saved address.
                        void syncDropoffAddressToMap(point.id, addr.address);
                      }
                    }}
                    className={selectClass}
                  >
                    {selectedCustomer.addresses.map((addr, i) => (
                      <option key={`${addr.label}-${addr.address}`} value={i}>
                        {addr.label}{addr.isDefault ? ' (default)' : ''} - {addr.address}
                      </option>
                    ))}
                    <option value="__custom__">Custom address - enter manually</option>
                  </select>
                  <SelectChevron />
                </div>
              </div>
            )}
            {(() => {
            // The saved customer address this stop is anchored to,
            // if any — matched on the single-line address exactly
            // like the dropdown value + seedStructured below. Drives
            // the saved (read-only summary) vs custom (editable
            // AddressInput) mode. Only the first stop has the saved
            // dropdown, so later stops always fall through to custom.
            const dropoffSaved = index === 0 && selectedCustomer
              ? selectedCustomer.addresses.find((a) => a.address.trim() === point.address.trim())
              : undefined;
            return (
            <AddressSection
              kind="dropoff"
              title={deliverTo.length > 1 ? `Drop-off ${index + 1}` : 'Drop-off'}
              subtitle="Delivery address, handoff workflow, timing, and proof settings."
              point={point}
              required
              hideHeader
              // Destination priority is gone — a stop's position in the list
              // (Drop-off 1, 2, …) is its visit order now, reordered with the
              // arrows / drag handle on the card header above.
              showPriority={false}
              // Blank recipient/phone fall back to the selected customer at
              // submit time, so show their name + phone as the placeholder.
              recipientPlaceholder={selectedCustomer?.name ?? null}
              phonePlaceholder={selectedCustomer?.phone ?? null}
              showRemove={false}
              addressMode={dropoffSaved ? 'saved' : 'custom'}
              savedSummary={dropoffSaved ? { label: dropoffSaved.label, formatted: dropoffSaved.address } : null}
              onSaveCustomAddress={
                selectedCustomer
                  ? (label, v) => saveDropoffToCustomerBook(index, label, v)
                  : undefined
              }
              onRemove={() => removeDropoff(index)}
              onUpdate={(field, value) => updateDeliverTo(index, field, value)}
              onAddressChange={(value) => handleDropoffAddressChange(point.id, value)}
              onAddressBlur={() => void syncDropoffAddressToMap(point.id)}
              onClearExactPin={() => clearDropoffExactPin(point.id)}
              syncState={dropoffLocationSync[point.id] ?? createIdleLocationSyncState()}
              isMapTarget={mapSelectionTarget?.type === 'dropoff' && mapSelectionTarget.index === index}
              onStartMapSelection={() => startMapSelection({ type: 'dropoff', index })}
              stackedLayout
              seedStructured={(() => {
                // Structured parts of the saved address this stop
                // currently maps to (matched on the single line),
                // so the city/state/postal/country fields + a
                // saved pin carry through into the AddressInput.
                const match = selectedCustomer?.addresses.find((a) => a.address.trim() === point.address.trim());
                return match
                  ? {
                      street: match.street ?? null,
                      city: match.city ?? null,
                      state: match.state ?? null,
                      postalCode: match.postalCode ?? null,
                      country: match.country ?? null,
                      countryId: match.countryId ?? null,
                      stateId: match.stateId ?? null,
                      cityId: match.cityId ?? null,
                    }
                  : null;
              })()}
              onPin={(v) => void persistPinToSavedAddress(point.address, v)}
            />
            );
            })()}
            </>)}
          </div>
          );
        })}
        <div className="flex justify-end">
          <button type="button" onClick={addDropoff} className={dashedAccentButtonClass}>
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add drop-off
          </button>
        </div>
      </div>
      )}
    </div>
  );
};

export default RouteSection;
