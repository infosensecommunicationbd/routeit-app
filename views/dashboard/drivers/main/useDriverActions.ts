import React, { useCallback } from 'react';
import { type Driver } from '../../../../data/mockDashboardData';
import {
  createDriver as apiCreateDriver,
  updateDriverStatus as apiUpdateDriverStatus,
  suspendDriver as apiSuspendDriver,
  reinstateDriver as apiReinstateDriver,
  deleteDriver as apiDeleteDriver,
  bulkDeleteDrivers as apiBulkDeleteDrivers,
  restoreDriver as apiRestoreDriver,
  forceDeleteDriver as apiForceDeleteDriver,
  uploadDriverAvatar as apiUploadAvatar,
  updateDispatchSettings,
} from '../../../../services/drivers';
import { type AddDriverPayload } from '../dialogs/AddDriverModal';
import { apiToLocal } from './helpers';

interface AssignmentRules {
  autoAssignNearest: boolean;
  prioritizeHighestRated: boolean;
  roundRobin: boolean;
  respectZoneRestrictions: boolean;
}

interface UseDriverActionsArgs {
  drivers: Driver[];
  setDrivers: React.Dispatch<React.SetStateAction<Driver[]>>;
  loadStats: () => void;
  navigate: (path: string, opts?: any) => void;
  setActionFeedback: (msg: string | null) => void;
  setShowAddDriver: (v: boolean) => void;
  setIsSubmittingDriver: (v: boolean) => void;
  setAddError: (msg: string | null) => void;
  setListRefreshKey: React.Dispatch<React.SetStateAction<number>>;
  setIsRestoring: (v: boolean) => void;
  setIsForceDeleting: (v: boolean) => void;
  setDriverToRestore: (d: Driver | null) => void;
  setDriverToForceDelete: (d: Driver | null) => void;
  driverToRestore: Driver | null;
  driverToForceDelete: Driver | null;
  setAssignmentRules: React.Dispatch<React.SetStateAction<AssignmentRules>>;
  setSelectedDriverIds: React.Dispatch<React.SetStateAction<string[]>>;
  driverTableApiRef: React.MutableRefObject<{ deselectAll: () => void } | any>;
}

/**
 * Bundles together every async/imperative handler the page uses so the
 * main component stays focused on state + composition. State that the
 * handlers need to read or write is passed in - keeping React state owned
 * by the main component (which is required for hook ordering correctness).
 */
export function useDriverActions(args: UseDriverActionsArgs) {
  const {
    drivers, setDrivers, loadStats, navigate,
    setActionFeedback, setShowAddDriver, setIsSubmittingDriver, setAddError,
    setListRefreshKey, setIsRestoring, setIsForceDeleting,
    setDriverToRestore, setDriverToForceDelete, driverToRestore, driverToForceDelete,
    setAssignmentRules, setSelectedDriverIds, driverTableApiRef,
  } = args;

  /* ---------- create driver ---------- */
  const handleCreateDriver = useCallback(async (payload: AddDriverPayload) => {
    setIsSubmittingDriver(true);
    setAddError(null);
    try {
      const merchantPassword = payload.password;
      const merchantPasswordConfirmation = payload.password_confirmation;
      const buildBody = (withPassword: boolean) => ({
        first_name: payload.first_name,
        last_name: payload.last_name,
        email: payload.email,
        phone: payload.phone,
        password: withPassword ? merchantPassword : undefined,
        password_confirmation: withPassword ? merchantPasswordConfirmation : undefined,
        vehicle_type: payload.vehicle_type,
        vehicle_model: payload.vehicle_model,
        vehicle_plate: payload.vehicle_plate,
        location_id: payload.location_id,
        home_address: payload.home_address,
        home_latitude: payload.home_latitude,
        home_longitude: payload.home_longitude,
        referral_code: payload.referral_code,
      });

      let apiDriver: Awaited<ReturnType<typeof apiCreateDriver>>['driver'];
      let attachedExistingAccount = false;
      try {
        ({ driver: apiDriver } = await apiCreateDriver(buildBody(true)));
      } catch (firstErr) {
        // Round 3, #53: the email already belongs to a claimed RouteIt
        // account and the merchant typed a password for it. The API
        // refuses that combination (a merchant must not overwrite
        // someone else's credentials), and its message tells the
        // merchant to add the driver WITHOUT a password — but the form
        // gave them no way to act on that, so creation dead-ended on
        // the error banner. Retry once with the password stripped: the
        // driver attaches to their existing account and keeps their
        // own sign-in, which is what the API's message prescribes.
        if (!merchantPassword
          || !(firstErr instanceof Error)
          || !/already has a Routeit account/i.test(firstErr.message)) {
          throw firstErr;
        }
        ({ driver: apiDriver } = await apiCreateDriver(buildBody(false)));
        attachedExistingAccount = true;
      }

      // If the merchant attached a photo in the modal, upload it after the
      // driver row exists. We surface the second-call result so the row
      // shows up in the table with the photo already in place.
      let finalApiDriver = apiDriver;
      let photoUploadFailed = false;
      if (payload.photoFile) {
        try {
          const { driver: withPhoto } = await apiUploadAvatar(apiDriver.id, payload.photoFile);
          finalApiDriver = withPhoto;
        } catch (uploadErr) {
          // Non-fatal - the driver still got created, the photo just didn't.
          // Surface it so the merchant knows to re-add the photo from edit.
          photoUploadFailed = true;
          console.error('Driver created but photo upload failed', uploadErr);
        }
      }

      setDrivers(prev => [apiToLocal(finalApiDriver), ...prev]);
      loadStats();
      setActionFeedback(photoUploadFailed
        ? 'Driver added - photo upload failed, add it from the edit page'
        : attachedExistingAccount
          ? 'Driver added — they already had a RouteIt account, so they keep their existing sign-in'
          : 'Driver added successfully');
      // When the API issued a temporary password (create response carries
      // it once), keep the modal open and hand the password back: the
      // modal swaps to the show-once panel and closes via its Done
      // button. Read it off the CREATE response — the avatar-upload
      // response that produced finalApiDriver never carries it.
      if (apiDriver.temporary_password) {
        return {
          temporaryPassword: apiDriver.temporary_password,
          tempPasswordExpiresAt: apiDriver.temp_password_expires_at ?? null,
        };
      }
      setShowAddDriver(false);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Failed to create driver. Please try again.');
    } finally {
      setIsSubmittingDriver(false);
    }
  }, [loadStats, setDrivers, setShowAddDriver, setActionFeedback, setAddError, setIsSubmittingDriver]);

  /* ---------- bulk actions ---------- */
  const performDriverAction = useCallback(async (action: 'assign' | 'message' | 'block' | 'unblock' | 'call', driverIds: string[]) => {
    if (driverIds.length === 0) return;
    const targets = drivers.filter(d => driverIds.includes(d.id));

    if (action === 'block' || action === 'unblock') {
      const blocking = action === 'block';
      // Optimistic flip; revert only the ids whose API call rejects so a
      // single failure doesn't blow away the successful ones. Blocking a
      // driver = server-side suspension (is_suspended): they go hard-offline,
      // off dispatch, off the map. Unblocking = reinstate.
      const prevById = new Map(targets.map(d => [d.id, { status: d.status, isBlocked: d.isBlocked }]));
      setDrivers(prev => prev.map(d => driverIds.includes(d.id)
        ? { ...d, isBlocked: blocking, ...(blocking ? { status: 'offline' as Driver['status'] } : {}) }
        : d));
      // Per-id settle so one rejection doesn't fail the whole batch
      // (mirrors bulkForceDeleteDrivers' allSettled handling).
      const results = await Promise.allSettled(driverIds.map(id =>
        blocking ? apiSuspendDriver(Number(id)) : apiReinstateDriver(Number(id))));
      const failedIds = driverIds.filter((_, i) => results[i].status === 'rejected');
      if (failedIds.length > 0) {
        console.error(`Failed to ${action} drivers`, results.filter(r => r.status === 'rejected'));
        // Revert the optimistic flip for the ids that did not persist.
        setDrivers(prev => prev.map(d => failedIds.includes(d.id)
          ? { ...d, status: prevById.get(d.id)?.status ?? d.status, isBlocked: prevById.get(d.id)?.isBlocked }
          : d));
      }
      loadStats();
      const succeeded = driverIds.length - failedIds.length;
      const verbed = blocking ? 'blocked' : 'unblocked';
      if (failedIds.length === 0) {
        setActionFeedback(`${driverIds.length} driver${driverIds.length === 1 ? '' : 's'} ${verbed}.`);
      } else if (succeeded === 0) {
        setActionFeedback(blocking ? 'Failed to block drivers' : 'Failed to unblock drivers');
      } else {
        setActionFeedback(`${failedIds.length} of ${driverIds.length} drivers could not be ${verbed}`);
      }
      return;
    }

    if (action === 'call') {
      const first = targets.find(d => d.phone);
      if (first) {
        window.location.href = `tel:${first.phone}`;
      } else {
        setActionFeedback(targets.length === 1 ? 'No phone number on the selected driver' : 'No phone number on the selected drivers');
      }
      return;
    }

    if (action === 'message') {
      const phones = targets.map(d => d.phone).filter(Boolean);
      if (phones.length === 0) {
        setActionFeedback(targets.length === 1 ? 'No phone number on the selected driver' : 'No phone numbers on the selected drivers');
        return;
      }
      window.location.href = `sms:${phones.join(',')}`;
      return;
    }

    if (action === 'assign') {
      if (driverIds.length === 1) {
        navigate('/dashboard/orders', { state: { assignDriverId: driverIds[0], assignDriverName: targets[0]?.name } });
      } else {
        navigate('/dashboard/orders', { state: { assignDriverIds: driverIds } });
      }
      return;
    }
  }, [drivers, loadStats, navigate, setDrivers, setActionFeedback]);

  /* ---------- inline single-driver status change (Status column dropdown) ----------
   * Mirrors the Customers list inline Status pill: optimistically flip the row,
   * persist via updateDriverStatus, and revert on failure. This is a plain
   * manual status override (online/available/busy/idle/offline) — it is NOT a
   * block. Blocking is a separate action backed by driver suspension. */
  const updateSingleDriverStatus = useCallback(async (driverId: string, status: Driver['status']) => {
    const prevStatus = drivers.find(d => d.id === driverId)?.status;
    if (prevStatus === status) return;
    setDrivers(list => list.map(d => (d.id === driverId ? { ...d, status } : d)));
    try {
      await apiUpdateDriverStatus(Number(driverId), status);
      loadStats();
    } catch (err) {
      console.error('Failed to update driver status', err);
      setDrivers(list => list.map(d => (d.id === driverId ? { ...d, status: prevStatus ?? d.status } : d)));
      setActionFeedback('Failed to update status');
    }
  }, [drivers, loadStats, setDrivers, setActionFeedback]);

  const clearDriverSelection = useCallback(() => {
    driverTableApiRef.current?.deselectAll();
    setSelectedDriverIds([]);
  }, [driverTableApiRef, setSelectedDriverIds]);

  const moveDriversToTrash = useCallback(async (driverIds: string[]) => {
    if (driverIds.length === 0) return;
    const ids = [...driverIds];
    try {
      if (ids.length === 1) {
        await apiDeleteDriver(Number(ids[0]));
      } else {
        await apiBulkDeleteDrivers(ids.map(id => Number(id)));
      }
      setDrivers(prev => prev.filter(d => !ids.includes(d.id)));
      clearDriverSelection();
      setListRefreshKey(k => k + 1);
      loadStats();
      setActionFeedback(`${ids.length} driver${ids.length === 1 ? '' : 's'} moved to trash`);
    } catch (err) {
      console.error('Failed to move drivers to trash', err);
      setActionFeedback('Failed to move drivers to trash');
    }
  }, [clearDriverSelection, loadStats, setDrivers, setListRefreshKey, setActionFeedback]);

  const handleConfirmRestore = useCallback(async () => {
    if (!driverToRestore) return;
    setIsRestoring(true);
    try {
      await apiRestoreDriver(Number(driverToRestore.id));
      setDrivers(prev => prev.filter(d => d.id !== driverToRestore.id));
      setDriverToRestore(null);
      setListRefreshKey(k => k + 1);
      loadStats();
      setActionFeedback('Driver restored');
    } catch (err) {
      console.error('Failed to restore driver', err);
      setActionFeedback('Failed to restore driver');
    } finally {
      setIsRestoring(false);
    }
  }, [driverToRestore, loadStats, setDrivers, setDriverToRestore, setListRefreshKey, setActionFeedback, setIsRestoring]);

  const handleConfirmForceDelete = useCallback(async () => {
    if (!driverToForceDelete) return;
    setIsForceDeleting(true);
    try {
      await apiForceDeleteDriver(Number(driverToForceDelete.id));
      setDrivers(prev => prev.filter(d => d.id !== driverToForceDelete.id));
      setDriverToForceDelete(null);
      setListRefreshKey(k => k + 1);
      loadStats();
      setActionFeedback('Driver permanently deleted');
    } catch (err) {
      console.error('Failed to permanently delete driver', err);
      setActionFeedback('Failed to delete driver');
    } finally {
      setIsForceDeleting(false);
    }
  }, [driverToForceDelete, loadStats, setDrivers, setDriverToForceDelete, setListRefreshKey, setActionFeedback, setIsForceDeleting]);

  /** Bulk permanent delete (used from the trash view). */
  const bulkForceDeleteDrivers = useCallback(async (driverIds: string[]) => {
    if (driverIds.length === 0) return;
    const ids = [...driverIds];
    const results = await Promise.allSettled(ids.map(id => apiForceDeleteDriver(Number(id))));
    const succeededIds = ids.filter((_, i) => results[i].status === 'fulfilled');
    const failed = ids.length - succeededIds.length;
    if (succeededIds.length > 0) setDrivers(prev => prev.filter(d => !succeededIds.includes(d.id)));
    clearDriverSelection();
    setListRefreshKey(k => k + 1);
    loadStats();
    if (failed === 0) {
      setActionFeedback(`${ids.length} driver${ids.length === 1 ? '' : 's'} deleted permanently`);
    } else if (succeededIds.length === 0) {
      setActionFeedback('Failed to delete drivers');
    } else {
      setActionFeedback(`${failed} of ${ids.length} drivers could not be deleted`);
    }
  }, [clearDriverSelection, loadStats, setDrivers, setListRefreshKey, setActionFeedback]);

  const toggleAutoDispatch = useCallback(() => {
    setAssignmentRules((prev) => {
      const nextEnabled = !prev.autoAssignNearest;
      updateDispatchSettings({ auto_assign_nearest: nextEnabled }).catch((err) =>
        console.error('Failed to save dispatch settings', err)
      );
      setActionFeedback(nextEnabled ? 'Auto-assign enabled' : 'Auto-assign disabled');
      return { ...prev, autoAssignNearest: nextEnabled };
    });
  }, [setAssignmentRules, setActionFeedback]);

  return {
    handleCreateDriver,
    performDriverAction,
    updateSingleDriverStatus,
    clearDriverSelection,
    moveDriversToTrash,
    handleConfirmRestore,
    handleConfirmForceDelete,
    bulkForceDeleteDrivers,
    toggleAutoDispatch,
  };
}
