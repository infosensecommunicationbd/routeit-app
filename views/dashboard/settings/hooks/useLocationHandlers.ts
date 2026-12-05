import React, { useCallback, useEffect, useRef } from 'react';
import {
  createMerchantLocation,
  deleteMerchantLocation,
  updateMerchantLocation,
} from '../../../../services/settings';
import type { AddressInputValue } from '../../../../components/common/AddressInput';
import { emptyAddressInputValue } from '../../../../components/common/AddressInput';
import { formatAddressString } from '../../../../components/common/AddressFields';
import { notifyBranchLocationsUpdated } from '../../../../components/common/ActiveBranchProvider';
import { geocodeAddress } from '../../../../services/geocoding';
import { mockBusinessSettings } from '../../../../data/mockDashboardData';
import { getDefaultOperatingHours } from '../constants';
import { apiLocationToUi } from '../helpers';
import type { LocationDraft, UiLocation } from '../types';
import { toUsablePoint } from '../../../../utils/coordinates';

type Settings = typeof mockBusinessSettings;

interface Params {
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
  newLocationName: string;
  setNewLocationName: React.Dispatch<React.SetStateAction<string>>;
  newLocationPhone: string;
  setNewLocationPhone: React.Dispatch<React.SetStateAction<string>>;
  newLocationAddressValue: AddressInputValue;
  setNewLocationAddressValue: React.Dispatch<React.SetStateAction<AddressInputValue>>;
  setIsCreatingLocation: React.Dispatch<React.SetStateAction<boolean>>;
  setShowCreateLocationForm: React.Dispatch<React.SetStateAction<boolean>>;
  setLocationMessage: React.Dispatch<React.SetStateAction<string>>;
  // Explicit banner tone: the LocationsTab colours the status line off this flag
  // instead of string-matching a fragile allowlist of success copy.
  setLocationMessageIsError: React.Dispatch<React.SetStateAction<boolean>>;
  cloneSource: UiLocation | null;
  cloneName: string;
  setCloneSource: React.Dispatch<React.SetStateAction<UiLocation | null>>;
  setCloneName: React.Dispatch<React.SetStateAction<string>>;
  setIsCloning: React.Dispatch<React.SetStateAction<boolean>>;
  setCloneError: React.Dispatch<React.SetStateAction<string>>;
  editingLocationId: string | null;
  setEditingLocationId: React.Dispatch<React.SetStateAction<string | null>>;
  locationDraft: LocationDraft | null;
  setLocationDraft: React.Dispatch<React.SetStateAction<LocationDraft | null>>;
  setIsSavingLocation: React.Dispatch<React.SetStateAction<boolean>>;
  setDeletingLocationId: React.Dispatch<React.SetStateAction<string | null>>;
  setShowHolidayForm: React.Dispatch<React.SetStateAction<boolean>>;
  setNewDriverName: React.Dispatch<React.SetStateAction<string>>;
}

export function useLocationHandlers(p: Params) {
  const lastGeocodedAddressRef = useRef<string>('');
  const locationGeoRequestRef = useRef(0);
  // Synchronous double-submit guard for the clone dialog: state updates are
  // async, so two rapid Enter presses could both see `isCloning === false`.
  const cloningRef = useRef(false);

  const handleCreateLocation = useCallback(async () => {
    const formattedAddress = formatAddressString(p.newLocationAddressValue) || p.newLocationAddressValue.street.trim();
    if (!p.newLocationName.trim() || !formattedAddress) {
      p.setLocationMessageIsError(true);
      p.setLocationMessage('Location name and address are required.');
      return;
    }
    p.setIsCreatingLocation(true);
    // AddressInput already returns lat/lng. Fall back to a fresh forward
    // geocode only if the user pasted a string and never picked a
    // suggestion / pinned the map.
    // 0,0 means the pin never resolved — fall through to the geocode below
    // rather than saving a branch that sits in the Gulf of Guinea.
    let coordinates: { lat: number; lng: number } | null =
      toUsablePoint(p.newLocationAddressValue.latitude, p.newLocationAddressValue.longitude);
    if (!coordinates) {
      try {
        const result = await geocodeAddress(formattedAddress);
        if (result) coordinates = { lat: result.lat, lng: result.lng };
      } catch {
        // Best-effort: keep coords null and let the user pin on the map after.
      }
    }
    // First location the merchant creates becomes the company default, the
    // Add Order view pre-selects whichever location is_default to seed the
    // pickup field, so without this, fresh tenants would see the dropdown
    // pick whatever happened to come back first from the API.
    const isFirstLocation = p.settings.locations.length === 0;
    try {
      const created = await createMerchantLocation({
        name: p.newLocationName.trim(),
        address: formattedAddress,
        phone: p.newLocationPhone.trim() || null,
        location_type: 'delivery_hub',
        latitude: coordinates?.lat ?? null,
        longitude: coordinates?.lng ?? null,
        is_active: true,
        is_default: isFirstLocation,
        operating_hours: getDefaultOperatingHours(),
      });
      const newLoc = apiLocationToUi(created);
      p.setSettings((prev) => ({ ...prev, locations: [...prev.locations, newLoc] }));
      p.setNewLocationName('');
      p.setNewLocationAddressValue(emptyAddressInputValue());
      p.setNewLocationPhone('');
      p.setShowCreateLocationForm(false);
      p.setLocationMessageIsError(false);
      p.setLocationMessage('Location created.');
      notifyBranchLocationsUpdated();
    } catch (err) {
      p.setLocationMessageIsError(true);
      p.setLocationMessage(err instanceof Error ? err.message : 'Failed to create location.');
    } finally {
      p.setIsCreatingLocation(false);
    }
  }, [p]);

  const handleCloneLocation = useCallback(async () => {
    if (!p.cloneSource || !p.cloneName.trim()) return;
    // Ignore re-entrant calls while a clone POST is already in flight.
    if (cloningRef.current) return;
    cloningRef.current = true;
    p.setIsCloning(true);
    p.setCloneError('');
    try {
      const created = await createMerchantLocation({
        name: p.cloneName.trim(),
        address: p.cloneSource.address,
        phone: p.cloneSource.phone === 'N/A' ? null : p.cloneSource.phone,
        location_type: p.cloneSource.locationType,
        latitude: p.cloneSource.coordinates?.lat ?? null,
        longitude: p.cloneSource.coordinates?.lng ?? null,
        delivery_radius: p.cloneSource.deliveryRadius,
        auto_assign: p.cloneSource.autoAssign,
        is_active: p.cloneSource.isActive,
        operating_hours: p.cloneSource.operatingHours,
      });
      const cloned: UiLocation = {
        ...apiLocationToUi(created, p.cloneSource),
        // delivery_radius / auto_assign are persisted by the API now and
        // round-trip through apiLocationToUi. assignedDrivers and holidays
        // are still UI-only, so preserve them from the source so the
        // merchant doesn't have to re-enter them on the clone.
        assignedDrivers: [...p.cloneSource.assignedDrivers],
        holidays: p.cloneSource.holidays.map((h) => ({ ...h })),
      };
      p.setSettings((prev) => ({ ...prev, locations: [...prev.locations, cloned] }));
      p.setCloneSource(null);
      p.setCloneName('');
      p.setLocationMessageIsError(false);
      p.setLocationMessage('Location cloned.');
      notifyBranchLocationsUpdated();
    } catch (err) {
      // Keep the dialog open and surface the failure inside it rather than
      // behind the modal via the tab-level status line.
      p.setCloneError(err instanceof Error ? err.message : 'Failed to clone location.');
    } finally {
      cloningRef.current = false;
      p.setIsCloning(false);
    }
  }, [p]);

  const startEditLocation = useCallback((loc: UiLocation) => {
    p.setEditingLocationId(loc.id);
    p.setLocationDraft({
      ...loc,
      assignedDrivers: [...loc.assignedDrivers],
      holidays: loc.holidays.map((h) => ({ ...h })),
      coordinates: loc.coordinates ? { ...loc.coordinates } : null,
    });
    p.setShowHolidayForm(false);
    p.setNewDriverName('');
    lastGeocodedAddressRef.current = loc.address.trim().toLowerCase();
  }, [p]);

  const cancelEditLocation = useCallback(() => {
    p.setEditingLocationId(null);
    p.setLocationDraft(null);
    lastGeocodedAddressRef.current = '';
  }, [p]);

  // Geocode the typed address whenever it changes while editing. We debounce
  // so the user isn't hammering Nominatim on every keystroke, and we skip the
  // call if the user already nudged the pin manually for a different address.
  useEffect(() => {
    if (!p.editingLocationId || !p.locationDraft) return;
    const normalized = p.locationDraft.address.trim();
    if (!normalized) return;
    if (normalized.toLowerCase() === lastGeocodedAddressRef.current) return;

    const requestId = ++locationGeoRequestRef.current;
    const timer = setTimeout(async () => {
      try {
        const result = await geocodeAddress(normalized);
        if (locationGeoRequestRef.current !== requestId) return;
        if (!result) return;
        lastGeocodedAddressRef.current = normalized.toLowerCase();
        p.setLocationDraft((prev) =>
          prev && prev.address.trim() === normalized
            ? { ...prev, coordinates: { lat: result.lat, lng: result.lng } }
            : prev,
        );
      } catch {
        // best-effort
      }
    }, 600);
    return () => clearTimeout(timer);
    // Deliberately depend ONLY on the editing id + draft — not the whole `p`
    // object (rebuilt every render). Including `p` re-ran this effect on every
    // unrelated SettingsView render (e.g. feedback toasts),
    // each run bumping `locationGeoRequestRef` and rescheduling the timer, which
    // silently cancelled an in-flight geocode and could leave coordinates unset.
    // `p.setLocationDraft` is a stable useState dispatch, so it's safe to omit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.editingLocationId, p.locationDraft]);

  const handleSaveLocation = useCallback(async () => {
    if (!p.locationDraft) return;
    p.setIsSavingLocation(true);
    const draft = p.locationDraft;
    const numericId = Number(draft.id);
    // The mock-seeded rows (`loc1`, `loc2`) and any locations the merchant
    // added before the API wiring landed (`loc-<timestamp>`) carry a synthetic
    // string id, there's no matching row on the server, so a PATCH would
    // 404. Promote those to real rows by POSTing the draft as a new location,
    // then swap the synthetic-id row in local state for the server-backed one.
    if (!Number.isFinite(numericId)) {
      try {
        const created = await createMerchantLocation({
          name: draft.name,
          address: draft.address,
          phone: draft.phone === 'N/A' ? null : draft.phone,
          location_type: draft.locationType,
          latitude: draft.coordinates?.lat ?? null,
          longitude: draft.coordinates?.lng ?? null,
          delivery_radius: draft.deliveryRadius,
          auto_assign: draft.autoAssign,
          is_active: draft.isActive,
          operating_hours: draft.operatingHours,
        });
        const promoted: UiLocation = {
          ...apiLocationToUi(created, draft),
          // delivery_radius / auto_assign now round-trip via the API; only
          // the UI-only fields need to be carried over from the draft.
          assignedDrivers: [...draft.assignedDrivers],
          holidays: draft.holidays.map((h) => ({ ...h })),
        };
        p.setSettings((prev) => ({
          ...prev,
          locations: prev.locations.map((l) => (l.id === draft.id ? promoted : l)),
        }));
        p.setEditingLocationId(null);
        p.setLocationDraft(null);
        p.setLocationMessageIsError(false);
        p.setLocationMessage('Location updated.');
        notifyBranchLocationsUpdated();
      } catch (err) {
        p.setLocationMessageIsError(true);
        p.setLocationMessage(err instanceof Error ? err.message : 'Failed to update location.');
      } finally {
        p.setIsSavingLocation(false);
      }
      return;
    }
    try {
      const updated = await updateMerchantLocation(numericId, {
        name: draft.name,
        address: draft.address,
        phone: draft.phone === 'N/A' ? null : draft.phone,
        location_type: draft.locationType,
        latitude: draft.coordinates?.lat ?? null,
        longitude: draft.coordinates?.lng ?? null,
        delivery_radius: draft.deliveryRadius,
        auto_assign: draft.autoAssign,
        is_active: draft.isActive,
        operating_hours: draft.operatingHours,
      });
      const merged = apiLocationToUi(updated, draft);
      p.setSettings((prev) => ({
        ...prev,
        locations: prev.locations.map((l) => (l.id === draft.id ? merged : l)),
      }));
      p.setEditingLocationId(null);
      p.setLocationDraft(null);
      p.setLocationMessageIsError(false);
      p.setLocationMessage('Location updated.');
      notifyBranchLocationsUpdated();
    } catch (err) {
      p.setLocationMessageIsError(true);
      p.setLocationMessage(err instanceof Error ? err.message : 'Failed to update location.');
    } finally {
      p.setIsSavingLocation(false);
    }
  }, [p]);

  const handleDeleteLocation = useCallback(async (id: string, _name: string) => {
    p.setDeletingLocationId(id);
    const numericId = Number(id);
    // Synthetic ids (`loc-<timestamp>`) belong to rows that were never
    // POSTed to the API. Just drop them locally.
    if (!Number.isFinite(numericId)) {
      p.setSettings((prev) => ({ ...prev, locations: prev.locations.filter((l) => l.id !== id) }));
      p.setDeletingLocationId(null);
      p.setLocationMessageIsError(false);
      p.setLocationMessage('Location removed.');
      return;
    }
    try {
      await deleteMerchantLocation(numericId);
      p.setSettings((prev) => ({ ...prev, locations: prev.locations.filter((l) => l.id !== id) }));
      p.setLocationMessageIsError(false);
      p.setLocationMessage('Location deleted.');
      notifyBranchLocationsUpdated();
    } catch (err) {
      p.setLocationMessageIsError(true);
      p.setLocationMessage(err instanceof Error ? err.message : 'Failed to delete location.');
    } finally {
      p.setDeletingLocationId(null);
    }
  }, [p]);

  const handleLocationHourChange = useCallback((day: string, field: string, value: string | boolean) => {
    p.setLocationDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        operatingHours: {
          ...prev.operatingHours,
          [day]: { ...prev.operatingHours[day], [field]: value },
        },
      };
    });
  }, [p]);

  return {
    handleCreateLocation,
    handleCloneLocation,
    startEditLocation,
    cancelEditLocation,
    handleSaveLocation,
    handleDeleteLocation,
    handleLocationHourChange,
  };
}
