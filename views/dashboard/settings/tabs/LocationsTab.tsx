import React from 'react';
import { Link } from 'react-router-dom';
import { BILLING_SETTINGS_PATH } from '../../../../services/planFeatures';
import { useMapModal } from '../../../../components/common/MapModalProvider';
import AddressInput, { emptyAddressInputValue, type AddressInputValue } from '../../../../components/common/AddressInput';
import { formatAddressString } from '../../../../components/common/AddressFields';
import { IconClock, IconMapPin, IconPhone, IconPlus } from '../components/Icons';
import { formatClock12, isValidTime, summarizeWeeklyHours } from '../helpers';
import { locationTypeLabels, LOCATION_DAY_ORDER } from '../constants';
import type { LocationDraft, OperatingHours, UiLocation } from '../types';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import ModalShell from '../../../../components/common/ModalShell';
import RequiredMark from '../../../../components/common/RequiredMark';
import CountryPhoneInput from '../../../../components/common/CountryPhoneInput';
import { useMerchantLockedPhoneCountry } from '../../../../utils/useMerchantCountry';
import { useLocationDraftAddress } from '../hooks/useLocationDraftAddress';
import { mockBusinessSettings } from '../../../../data/mockDashboardData';
import { usePlanQuota } from '../../../../components/common/usePlanQuota';
import { PlanQuotaChip } from '../../../../components/common/PlanQuotaChip';

type Settings = typeof mockBusinessSettings;

interface Props {
  settings: Settings;
  showCreateLocationForm: boolean;
  setShowCreateLocationForm: React.Dispatch<React.SetStateAction<boolean>>;
  newLocationName: string;
  setNewLocationName: React.Dispatch<React.SetStateAction<string>>;
  newLocationPhone: string;
  setNewLocationPhone: React.Dispatch<React.SetStateAction<string>>;
  newLocationAddressValue: AddressInputValue;
  setNewLocationAddressValue: React.Dispatch<React.SetStateAction<AddressInputValue>>;
  isCreatingLocation: boolean;
  handleCreateLocation: () => void;
  setLocationMessage: React.Dispatch<React.SetStateAction<string>>;
  locationMessage: string;
  locationMessageIsError: boolean;
  editingLocationId: string | null;
  locationDraft: LocationDraft | null;
  setLocationDraft: React.Dispatch<React.SetStateAction<LocationDraft | null>>;
  startEditLocation: (loc: UiLocation) => void;
  cancelEditLocation: () => void;
  handleSaveLocation: () => void;
  isSavingLocation: boolean;
  handleDeleteLocation: (id: string, name: string) => void;
  deletingLocationId: string | null;
  setCloneSource: React.Dispatch<React.SetStateAction<UiLocation | null>>;
  setCloneName: React.Dispatch<React.SetStateAction<string>>;
  newDriverName: string;
  setNewDriverName: React.Dispatch<React.SetStateAction<string>>;
  showHolidayForm: boolean;
  setShowHolidayForm: React.Dispatch<React.SetStateAction<boolean>>;
  newHoliday: { date: string; label: string; closed: boolean; open: string; close: string };
  setNewHoliday: React.Dispatch<React.SetStateAction<{ date: string; label: string; closed: boolean; open: string; close: string }>>;
  handleLocationHourChange: (day: string, field: string, value: string | boolean) => void;
}

export const LocationsTab: React.FC<Props> = ({
  settings,
  showCreateLocationForm,
  setShowCreateLocationForm,
  newLocationName,
  setNewLocationName,
  newLocationPhone,
  setNewLocationPhone,
  newLocationAddressValue,
  setNewLocationAddressValue,
  isCreatingLocation,
  handleCreateLocation,
  setLocationMessage,
  locationMessage,
  locationMessageIsError,
  editingLocationId,
  locationDraft,
  setLocationDraft,
  startEditLocation,
  cancelEditLocation,
  handleSaveLocation,
  isSavingLocation,
  handleDeleteLocation,
  deletingLocationId,
  setCloneSource,
  setCloneName,
  newDriverName,
  setNewDriverName,
  showHolidayForm,
  setShowHolidayForm,
  newHoliday,
  setNewHoliday,
  handleLocationHourChange,
}) => {
  const { openLocationViewer } = useMapModal();
  // Re-read on every add/delete so "N left" follows the list.
  const { quota: locationQuota } = usePlanQuota('locations', settings.locations.length);
  const atLocationLimit = !!locationQuota
    && locationQuota.limit !== null
    && locationQuota.remaining !== null
    && locationQuota.remaining <= 0
    && locationQuota.enforcement !== 'warn'
    && locationQuota.enforcement !== 'off';
  // Confirm before deleting a location — matches the delivery-reset /
  // banner-delete / API-key-regen surfaces that already guard destructive
  // actions. The handler itself lives in useLocationHandlers, so we gate the
  // call here with a controlled ConfirmDialog instead of window.confirm.
  const [pendingDelete, setPendingDelete] = React.useState<{ id: string; name: string } | null>(null);

  // Which location's operating-hours popup is open. The popup reuses the
  // existing edit machinery (startEditLocation → locationDraft →
  // handleSaveLocation) but shows ONLY the weekly hours + holidays, so the
  // schedule is edited in a focused dialog instead of the sprawling inline
  // form. When the save (or cancel) clears `editingLocationId`, the popup
  // follows it closed.
  const [hoursLocId, setHoursLocId] = React.useState<string | null>(null);
  // Every phone on this tab is pinned to the merchant's dial code — a branch
  // is in the merchant's country by definition, so the picker is locked (the
  // number stays editable), same as the merchant's drivers and customers.
  const merchantPhoneCountry = useMerchantLockedPhoneCountry();
  const draftAddress = useLocationDraftAddress(editingLocationId, locationDraft, setLocationDraft);
  React.useEffect(() => {
    if (!editingLocationId) setHoursLocId(null);
  }, [editingLocationId]);

  // Name + address are the two required fields to create a location (phone is
  // optional). Gate the button so an empty submit can't silently no-op, while
  // the handler still surfaces the inline "required" message for edge cases.
  const canCreateLocation =
    newLocationName.trim().length > 0 &&
    (formatAddressString(newLocationAddressValue) || newLocationAddressValue.street.trim()).length > 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <button
          onClick={() => {
            // Closing the form (currently open) should discard the in-progress
            // name/phone so a reopened form starts clean.
            if (showCreateLocationForm) {
              setNewLocationName('');
              setNewLocationPhone('');
            }
            setShowCreateLocationForm((prev) => !prev);
          }}
          // At the plan's cap the API refuses the create with a 402, so don't
          // offer the form at all (an already-open form can still be closed).
          disabled={atLocationLimit && !showCreateLocationForm}
          // Where the setup guide puts the focus for "Add a location".
          data-setup-anchor="add-location"
          className="flex items-center gap-2 px-4 py-2 bg-[#2548AB] text-white rounded-lg hover:bg-[#1a3278] text-[12px] font-medium transition-colors shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          {!showCreateLocationForm && <IconPlus className="w-4 h-4" />}
          {showCreateLocationForm ? 'Close' : 'Add location'}
        </button>
        <div>
          <h3 className="text-[13px] font-semibold text-gray-900">Your locations</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">{settings.locations.length} location{settings.locations.length !== 1 ? 's' : ''} configured</p>
        </div>
        {/* Plan's location allowance — rendered only when the plan caps it. */}
        <PlanQuotaChip quota={locationQuota} noun="locations" className="ml-auto" />
      </div>

      {atLocationLimit && locationQuota?.limit != null && (
        <p className="text-[12px] text-amber-700" role="note">
          <span>Your plan includes {locationQuota.limit} {locationQuota.limit === 1 ? 'location' : 'locations'}.</span>{' '}
          <Link to={BILLING_SETTINGS_PATH} className="font-semibold underline underline-offset-2 hover:no-underline">Go to plan and billing</Link>
          <span> to add more.</span>
        </p>
      )}

      {showCreateLocationForm && (
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm space-y-4">
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-gray-800 mb-1.5">Location name<RequiredMark /></label>
              <input
                type="text"
                value={newLocationName}
                onChange={(e) => setNewLocationName(e.target.value)}
                placeholder="Location name"
                required
                className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2 text-[12px] text-gray-900 focus:border-[#2548AB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-800 mb-1.5">Phone</label>
              {/* Dial code preset to the merchant's country: the API only
                  accepts E.164, and a plain text box here made the merchant
                  type the + and country code by hand. */}
              <CountryPhoneInput
                value={newLocationPhone}
                onChange={setNewLocationPhone}
                {...merchantPhoneCountry}
                placeholder="Phone (optional)"
                compact
              />
            </div>
          </div>

          {/* Shared address input, autocomplete + pin button +
              structured fields + mini preview. Identical to every
              other address surface in the app. */}
          <AddressInput
            required
            value={newLocationAddressValue}
            onChange={setNewLocationAddressValue}
            pinType="pickup"
          />

          <div className="flex items-center gap-2">
            <button
              onClick={handleCreateLocation}
              disabled={isCreatingLocation || !canCreateLocation}
              className="rounded-xl bg-[#2548AB] px-4 py-2 text-[12px] font-medium text-white transition-colors hover:bg-[#1a3278] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isCreatingLocation ? 'Adding…' : 'Create location'}
            </button>
            <button
              onClick={() => {
                setShowCreateLocationForm(false);
                setLocationMessage('');
                setNewLocationName('');
                setNewLocationPhone('');
                setNewLocationAddressValue(emptyAddressInputValue());
              }}
              className="rounded-lg border border-gray-200 px-4 py-2 text-[12px] font-semibold text-gray-900 transition-colors hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {locationMessage && (
        <p className={`text-[12px] font-medium ${locationMessageIsError ? 'text-red-700' : 'text-emerald-700'}`}>
          {locationMessage}
        </p>
      )}

      {settings.locations.map((loc) => (
        <div key={loc.id} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          {/* M12b: per-location `DeliveryMap` previews were removed
              so the Locations tab doesn't mount one Leaflet/Google
              instance per row. Each row exposes a "View on map"
              button next to the address that opens the shared
              MapModalProvider viewer — one heavy map, on demand. */}
          <div className="flex flex-col">
            {/* Location Details */}
            <div className="flex-1 p-5">
              <div className="mb-4 flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-semibold text-gray-900">{loc.name}</h4>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      loc.isActive
                        ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border border-gray-200 bg-gray-100 text-gray-500'
                    }`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${loc.isActive ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                      {loc.isActive ? 'Active' : 'Inactive'}
                    </span>
                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                      {locationTypeLabels[loc.locationType] || 'Delivery hub'}
                    </span>
                    <span className="rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[10px] font-medium text-gray-700">
                      {loc.deliveryRadius} mi radius
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${loc.autoAssign ? 'border border-blue-200 bg-blue-50 text-blue-700' : 'border border-gray-200 bg-gray-50 text-gray-500'}`}>
                      Auto-assign {loc.autoAssign ? 'on' : 'off'}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-gray-500">
                    <IconMapPin className="h-3.5 w-3.5 text-gray-400" />
                    <span>{loc.address}</span>
                    {loc.coordinates ? (
                      <button
                        type="button"
                        onClick={() => openLocationViewer({
                          lat: loc.coordinates!.lat,
                          lng: loc.coordinates!.lng,
                          address: loc.address,
                          title: loc.name || settings.profile.businessName || 'Warehouse',
                        })}
                        className="ml-1 inline-flex items-center rounded-full border border-[#2548AB]/20 bg-[#2548AB]/5 px-2 py-0.5 text-[10px] font-semibold text-[#2548AB] hover:bg-[#2548AB]/10"
                      >
                        View on map
                      </button>
                    ) : (
                      <span className="ml-1 inline-flex items-center rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[10px] font-medium text-gray-500">
                        No pin set
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-gray-500">
                    <IconPhone className="h-3.5 w-3.5 text-gray-400" />
                    {/* "N/A" is the stored placeholder for no phone — keep it as written. */}
                    <span data-no-sentence-case="true">{loc.phone}</span>
                  </div>
                  {loc.assignedDrivers.length > 0 && (
                    <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-medium text-gray-500">Drivers:</span>
                      {loc.assignedDrivers.map((d) => (
                        <span key={d} className="rounded-full bg-[#2548AB]/8 px-2 py-0.5 text-[10px] font-medium text-[#2548AB]">{d}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { setCloneSource(loc); setCloneName(`${loc.name} (copy)`); }}
                    className="rounded-lg border border-gray-200 px-3 py-1.5 text-[12px] font-semibold text-gray-900 transition-colors hover:bg-gray-50"
                  >
                    Clone
                  </button>
                  <button
                    onClick={() => { setHoursLocId(null); startEditLocation(loc); }}
                    className="rounded-lg border border-gray-200 px-3 py-1.5 text-[12px] font-semibold text-gray-900 transition-colors hover:bg-gray-50"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => setPendingDelete({ id: loc.id, name: loc.name })}
                    disabled={deletingLocationId === loc.id}
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-[12px] font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {deletingLocationId === loc.id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </div>

              {editingLocationId === loc.id && locationDraft && hoursLocId !== loc.id ? (
                <div className="space-y-5 rounded-xl border border-gray-200 bg-gray-50 p-5">
                  {/* Name + phone row */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor={`loc-name-${loc.id}`} className="mb-1.5 block text-[11px] font-semibold text-gray-800">Location name<RequiredMark /></label>
                      <input
                        id={`loc-name-${loc.id}`}
                        type="text"
                        required
                        value={locationDraft.name}
                        onChange={(e) => setLocationDraft((prev) => (prev ? { ...prev, name: e.target.value } : prev))}
                        placeholder="e.g. Downtown branch"
                        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[11px] font-semibold text-gray-800">Phone</label>
                      <CountryPhoneInput
                        value={locationDraft.phone}
                        onChange={(v) => setLocationDraft((prev) => (prev ? { ...prev, phone: v } : prev))}
                        {...merchantPhoneCountry}
                        placeholder="Phone"
                        compact
                      />
                    </div>
                  </div>

                  {/* Shared address input, same component used by
                      Add Customer / Edit Customer / Add Driver /
                      Edit Driver / Add Location. The legacy
                      `locationDraft.address` (single-line string)
                      + `coordinates` are kept in sync via the
                      onChange below so the existing API contract
                      still works. */}
                  <AddressInput
                    required
                    // Structured value held for the whole edit (parsed once
                    // from the stored line) — see useLocationDraftAddress for
                    // why re-parsing per render scrambled the dropdowns.
                    value={draftAddress.value}
                    onChange={draftAddress.onChange}
                    pinType="pickup"
                  />

                  {/* Location type & Delivery radius */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-800 mb-1.5">Location type</label>
                      <select
                        value={locationDraft.locationType}
                        onChange={(e) => setLocationDraft((prev) => (prev ? { ...prev, locationType: e.target.value as typeof locationDraft.locationType } : prev))}
                        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 appearance-none cursor-pointer"
                      >
                        <option value="warehouse">Warehouse</option>
                        <option value="delivery_hub">Delivery hub</option>
                        <option value="pickup_point">Pickup point</option>
                        <option value="hub_and_pickup">Hub & pickup</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-800 mb-1.5">Delivery radius</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={1}
                          max={50}
                          value={locationDraft.deliveryRadius}
                          onChange={(e) => setLocationDraft((prev) => (prev ? { ...prev, deliveryRadius: Number(e.target.value) } : prev))}
                          className="flex-1 accent-[#2548AB]"
                        />
                        <span className="w-16 rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-center text-[12px] font-medium text-gray-900">
                          {locationDraft.deliveryRadius} mi
                        </span>
                      </div>
                    </div>
                    <div className="flex items-end gap-4">
                      <label className="flex items-center gap-2 text-[11px] font-semibold text-gray-800">
                        <ToggleSwitch
                          checked={locationDraft.isActive}
                          onChange={(v) => setLocationDraft((prev) => (prev ? { ...prev, isActive: v } : prev))}
                          label="Location active"
                        />
                        Location active
                      </label>
                      <label className="flex items-center gap-2 text-[11px] font-semibold text-gray-800">
                        <ToggleSwitch
                          checked={locationDraft.autoAssign}
                          onChange={(v) => setLocationDraft((prev) => (prev ? { ...prev, autoAssign: v } : prev))}
                          label="Auto-assign"
                        />
                        Auto-assign
                      </label>
                    </div>
                  </div>

                  {/* Assigned drivers */}
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-800 mb-1.5">Assigned drivers</label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {locationDraft.assignedDrivers.map((driver, idx) => (
                        <span key={`${driver}-${idx}`} className="inline-flex items-center gap-1 rounded-full bg-[#2548AB]/10 px-2.5 py-1 text-[11px] font-medium text-[#2548AB]">
                          {driver}
                          <button
                            onClick={() => setLocationDraft((prev) => (prev ? { ...prev, assignedDrivers: prev.assignedDrivers.filter((_, i) => i !== idx) } : prev))}
                            className="ml-0.5 rounded-full p-0.5 hover:bg-[#2548AB]/20 transition-colors"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                          </button>
                        </span>
                      ))}
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="text"
                          value={newDriverName}
                          onChange={(e) => setNewDriverName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newDriverName.trim()) {
                              setLocationDraft((prev) => (prev ? { ...prev, assignedDrivers: [...prev.assignedDrivers, newDriverName.trim()] } : prev));
                              setNewDriverName('');
                            }
                          }}
                          placeholder="Add driver name…"
                          className="w-36 rounded-lg border border-dashed border-gray-300 bg-white px-2.5 py-1 text-[11px] focus:border-[#2548AB] focus:outline-none"
                        />
                        {newDriverName.trim() && (
                          <button
                            onClick={() => {
                              setLocationDraft((prev) => (prev ? { ...prev, assignedDrivers: [...prev.assignedDrivers, newDriverName.trim()] } : prev));
                              setNewDriverName('');
                            }}
                            className="rounded-md bg-[#2548AB] px-2 py-1 text-[10px] font-medium text-white hover:bg-[#1a3278]"
                          >
                            Add
                          </button>
                        )}
                      </div>
                    </div>
                    {locationDraft.assignedDrivers.length === 0 && (
                      <p className="mt-1 text-[10px] text-gray-400">No drivers assigned, all drivers can serve this location</p>
                    )}
                  </div>

                  {/* Operating hours + holidays are edited in their own popup
                      ("Edit hours" on the card) — keeping this form to the
                      location's identity details only. */}
                  <p className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-[11px] text-gray-500">
                    Looking for the schedule? Operating hours and holidays now have their own dialog — save or cancel here, then use <span className="font-semibold text-gray-700">Edit hours</span> on the card.
                  </p>

                  {/* Save / Cancel */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={handleSaveLocation}
                      disabled={isSavingLocation}
                      className="rounded-xl bg-[#2548AB] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#1a3278] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSavingLocation ? 'Saving…' : 'Save location'}
                    </button>
                    <button
                      onClick={cancelEditLocation}
                      className="rounded-lg border border-gray-200 px-4 py-2 text-[12px] font-semibold text-gray-900 hover:bg-gray-100"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                /* Compact hours strip: one grouped-summary line, seven day
                   pills, a holiday count, and the popup trigger — the full
                   weekly editor lives in the "Edit hours" dialog. */
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-gray-100 bg-gray-50/70 px-3 py-2">
                  <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-gray-600">
                    <IconClock className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                    <span data-no-sentence-case="true" className="truncate font-medium">{summarizeWeeklyHours(loc.operatingHours)}</span>
                  </div>
                  <div className="flex items-center gap-1" aria-hidden="true">
                    {LOCATION_DAY_ORDER.map((day) => {
                      const h = loc.operatingHours[day];
                      const open = !!h && !h.closed && isValidTime(h.open) && isValidTime(h.close);
                      return (
                        <span
                          key={day}
                          title={`${day.charAt(0).toUpperCase() + day.slice(1)}: ${open ? `${formatClock12(h!.open)} – ${formatClock12(h!.close)}` : 'Closed'}`}
                          className={`flex h-5 w-5 items-center justify-center rounded-md text-[9px] font-bold uppercase ${
                            open ? 'bg-[#2548AB]/10 text-[#2548AB]' : 'bg-gray-100 text-gray-400'
                          }`}
                        >
                          {day.charAt(0)}
                        </span>
                      );
                    })}
                  </div>
                  {loc.holidays.length > 0 && (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                      {loc.holidays.length} holiday{loc.holidays.length !== 1 ? 's' : ''}
                    </span>
                  )}
                  <button
                    onClick={() => { startEditLocation(loc); setHoursLocId(loc.id); }}
                    className="ml-auto rounded-lg border border-[#2548AB]/20 bg-[#2548AB]/5 px-2.5 py-1 text-[11px] font-semibold text-[#2548AB] transition-colors hover:bg-[#2548AB]/10"
                  >
                    Edit hours
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ))}

      {/* ── Operating-hours popup ─────────────────────────────────────────
          Edits the same locationDraft the inline form uses, but scoped to
          the weekly schedule + holidays. Saving goes through the one
          existing handleSaveLocation path. */}
      <ModalShell
        open={hoursLocId !== null && editingLocationId === hoursLocId && locationDraft !== null}
        title="Operating hours"
        subtitle={locationDraft ? `Weekly schedule and holidays for ${locationDraft.name}` : undefined}
        maxWidthClass="max-w-xl"
        isBusy={isSavingLocation}
        onClose={cancelEditLocation}
        footer={
          <>
            {locationMessage && locationMessageIsError && (
              <p className="mr-auto text-[11px] font-medium text-red-700">{locationMessage}</p>
            )}
            <button
              onClick={cancelEditLocation}
              disabled={isSavingLocation}
              className="rounded-lg border border-gray-200 px-4 py-2 text-[12px] font-semibold text-gray-900 transition-colors hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveLocation}
              disabled={isSavingLocation}
              className="rounded-lg bg-[#2548AB] px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#1a3278] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSavingLocation ? 'Saving…' : 'Save hours'}
            </button>
          </>
        }
      >
        {locationDraft && (
          <div className="space-y-5">
            {/* Weekly schedule */}
            <div>
              <p className="mb-2 text-[11px] font-semibold text-gray-800">Weekly schedule</p>
              <div className="space-y-2">
                {LOCATION_DAY_ORDER.map((day) => {
                  const hours: OperatingHours | undefined = locationDraft.operatingHours[day];
                  if (!hours) return null;
                  return (
                    <div key={day} className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[88px_1fr_1fr_auto_auto]">
                      <span className="text-[11px] font-semibold capitalize text-gray-600">{day}</span>
                      <input
                        type="time"
                        value={hours.open}
                        disabled={hours.closed}
                        aria-label={`${day} opening time`}
                        onChange={(e) => handleLocationHourChange(day, 'open', e.target.value)}
                        className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs focus:border-[#2548AB] focus:outline-none disabled:opacity-40"
                      />
                      <input
                        type="time"
                        value={hours.close}
                        disabled={hours.closed}
                        aria-label={`${day} closing time`}
                        onChange={(e) => handleLocationHourChange(day, 'close', e.target.value)}
                        className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs focus:border-[#2548AB] focus:outline-none disabled:opacity-40"
                      />
                      <label className="flex items-center gap-1 text-[11px] font-medium text-gray-700">
                        <input
                          type="checkbox"
                          checked={hours.closed}
                          onChange={(e) => handleLocationHourChange(day, 'closed', e.target.checked)}
                        />
                        Closed
                      </label>
                      {!hours.closed ? (
                        <button
                          onClick={() => {
                            const otherDays = Object.keys(locationDraft.operatingHours).filter((d) => d !== day);
                            const updated: Record<string, OperatingHours> = { ...locationDraft.operatingHours };
                            for (const d of otherDays) {
                              updated[d] = { open: hours.open, close: hours.close, closed: false };
                            }
                            setLocationDraft((prev) => (prev ? { ...prev, operatingHours: updated } : prev));
                          }}
                          className="whitespace-nowrap text-[10px] font-medium text-[#2548AB] hover:underline"
                          title="Apply this schedule to all other days"
                        >
                          Copy to all
                        </button>
                      ) : (
                        <span />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Holidays */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[11px] font-semibold text-gray-800">Holidays & special days</p>
                <button
                  onClick={() => setShowHolidayForm(!showHolidayForm)}
                  className="text-[11px] font-medium text-[#2548AB] hover:underline"
                >
                  {showHolidayForm ? 'Cancel' : '+ Add holiday'}
                </button>
              </div>
              {showHolidayForm && (
                <div className="mb-3 space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <input
                      type="date"
                      value={newHoliday.date}
                      onChange={(e) => setNewHoliday((prev) => ({ ...prev, date: e.target.value }))}
                      className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[12px] focus:border-[#2548AB] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newHoliday.label}
                      onChange={(e) => setNewHoliday((prev) => ({ ...prev, label: e.target.value }))}
                      placeholder="Label (e.g. Christmas)"
                      className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[12px] focus:border-[#2548AB] focus:outline-none"
                    />
                    <label className="flex items-center gap-1.5 text-[11px] font-medium text-gray-700">
                      <input
                        type="checkbox"
                        checked={newHoliday.closed}
                        onChange={(e) => setNewHoliday((prev) => ({ ...prev, closed: e.target.checked }))}
                      />
                      Closed all day
                    </label>
                  </div>
                  {!newHoliday.closed && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-0.5 block text-[10px] text-gray-500">Opens</label>
                        <input
                          type="time"
                          value={newHoliday.open}
                          onChange={(e) => setNewHoliday((prev) => ({ ...prev, open: e.target.value }))}
                          className="w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs focus:border-[#2548AB] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 block text-[10px] text-gray-500">Closes</label>
                        <input
                          type="time"
                          value={newHoliday.close}
                          onChange={(e) => setNewHoliday((prev) => ({ ...prev, close: e.target.value }))}
                          className="w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs focus:border-[#2548AB] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                  <button
                    onClick={() => {
                      if (!newHoliday.date || !newHoliday.label.trim()) return;
                      const entry: { date: string; label: string; closed: boolean; open?: string; close?: string } = {
                        date: newHoliday.date,
                        label: newHoliday.label.trim(),
                        closed: newHoliday.closed,
                      };
                      if (!newHoliday.closed) {
                        entry.open = newHoliday.open;
                        entry.close = newHoliday.close;
                      }
                      setLocationDraft((prev) => (prev ? { ...prev, holidays: [...prev.holidays, entry] } : prev));
                      setNewHoliday({ date: '', label: '', closed: true, open: '09:00', close: '17:00' });
                      setShowHolidayForm(false);
                    }}
                    disabled={!newHoliday.date || !newHoliday.label.trim()}
                    className="rounded-lg bg-[#2548AB] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#1a3278] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Add holiday
                  </button>
                </div>
              )}
              {locationDraft.holidays.length > 0 ? (
                <div className="space-y-1.5">
                  {locationDraft.holidays.map((h, idx) => (
                    <div key={`${h.date}-${h.label}`} className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-3 py-2">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[12px] text-gray-500">{h.date}</span>
                        <span className="text-[12px] font-medium text-gray-900">{h.label}</span>
                        {h.closed ? (
                          <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-600">Closed</span>
                        ) : (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">{h.open ? formatClock12(h.open) : ''} - {h.close ? formatClock12(h.close) : ''}</span>
                        )}
                      </div>
                      <button
                        aria-label={`Remove ${h.label}`}
                        onClick={() => setLocationDraft((prev) => (prev ? { ...prev, holidays: prev.holidays.filter((_, i) => i !== idx) } : prev))}
                        className="text-gray-400 transition-colors hover:text-red-500"
                      >
                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[10px] text-gray-400">No holidays configured, regular hours apply every day</p>
              )}
            </div>
          </div>
        )}
      </ModalShell>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete location"
        message={pendingDelete ? `Delete "${pendingDelete.name}"? This can't be undone.` : undefined}
        confirmLabel="Delete location"
        isBusy={pendingDelete ? deletingLocationId === pendingDelete.id : false}
        onConfirm={() => {
          if (pendingDelete) handleDeleteLocation(pendingDelete.id, pendingDelete.name);
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
