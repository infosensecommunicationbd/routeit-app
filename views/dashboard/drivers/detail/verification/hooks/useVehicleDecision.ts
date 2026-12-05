import { useCallback, useState } from 'react';
import { updateDriver as apiUpdateDriver } from '../../../../../../services/drivers';
import type { ReviewStatus } from '../../../components/ReviewStatusPill';
import type { EvidenceNotice } from './useDriverEvidence';

/*
 * The vehicle-level decision: approve, reject with a reason, or reopen the
 * review. It rides the driver update endpoint, and approving cascades
 * server-side (pending vehicle photos stamp verified; the account may
 * auto-verify), so the caller refreshes both the driver and the evidence
 * list afterwards.
 */

interface Options {
  driverId: number;
  announce: (notice: EvidenceNotice) => void;
  /** Fired after a successful save with the new status + reason. */
  onDecided: (status: ReviewStatus, notes: string | null) => void;
}

export function useVehicleDecision({ driverId, announce, onDecided }: Options) {
  const [saving, setSaving] = useState(false);

  const decide = useCallback(async (status: ReviewStatus, reason?: string) => {
    const notes = status === 'rejected' ? (reason ?? '').trim() : '';
    if (status === 'rejected' && !notes) {
      announce({ tone: 'error', text: 'Add a reason so the driver knows what to fix.' });
      return false;
    }
    setSaving(true);
    try {
      await apiUpdateDriver(driverId, { vehicle_status: status, vehicle_review_notes: notes });
      announce({
        tone: status === 'rejected' ? 'info' : 'success',
        text: status === 'verified'
          ? 'Vehicle approved. Its pending photos were verified with it.'
          : status === 'rejected'
          ? 'Vehicle rejected — the driver has been told what to fix.'
          : 'Vehicle review reopened. The driver was not notified.',
      });
      onDecided(status, notes || null);
      return true;
    } catch (err) {
      announce({ tone: 'error', text: err instanceof Error ? err.message : 'Could not save the decision.' });
      return false;
    } finally {
      setSaving(false);
    }
  }, [announce, driverId, onDecided]);

  return { decide, saving };
}
