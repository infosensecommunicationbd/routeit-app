import type { VehicleState } from './types';

/*
 * The verification flow mounts a fresh settings hook per step, so leaving the
 * vehicle step — Continue, Back, the step rail — used to throw away every
 * field typed but not yet saved. The hook parks an unsaved form here as it is
 * typed and takes it back when the step mounts again.
 *
 * Kept in memory AND in sessionStorage: the storage copy is what brings the
 * form back after a page reload (it is per tab and gone when the tab closes,
 * so a draft never leaks to another session). Saving or discarding clears it.
 */

const STORAGE_KEY = 'routeit_driver_vehicle_draft';

interface Parked { userId: string; vehicle: VehicleState }

let parked: Parked | null = null;

const writeStorage = (value: Parked | null): void => {
  try {
    if (value) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage blocked — the in-memory copy still covers step changes */
  }
};

const readStorage = (): Parked | null => {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Parked;
    return value && typeof value.userId === 'string' && value.vehicle ? value : null;
  } catch {
    return null;
  }
};

export function parkUnsavedVehicle(userId: string, vehicle: VehicleState): void {
  parked = { userId, vehicle: { ...vehicle } };
  writeStorage(parked);
}

/** The form this user left unsaved, once — taking it clears it (the hook parks
 *  it again at once if it is still unsaved). */
export function takeUnsavedVehicle(userId: string): VehicleState | null {
  const found = parked ?? readStorage();
  if (!found || found.userId !== userId) return null;
  parked = null;
  writeStorage(null);
  return found.vehicle;
}

/** Forget any parked form — after a save or a discard. */
export function clearUnsavedVehicle(): void {
  parked = null;
  writeStorage(null);
}
