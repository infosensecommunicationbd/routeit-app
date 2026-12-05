import type { ApiAddress } from '../../../../services/addresses';

/**
 * SavedAddress is the lightweight UI shape the list cards / table render
 * with. We keep the full ApiAddress around as well so the new two-column
 * detail modal can read lat/lng + structured fields straight off the
 * API record without re-parsing them out of the flattened strings.
 */
export interface SavedAddress {
  id: number;
  label: string;
  line1: string;
  city: string;
  phone: string;
  isDefault: boolean;
  /** ISO timestamp when the address was moved to trash (soft-deleted);
   *  null for active addresses. Drives the "Deleted on …" subtitle in
   *  the Addresses trash view. */
  deletedAt?: string | null;
}

export type { ApiAddress };
