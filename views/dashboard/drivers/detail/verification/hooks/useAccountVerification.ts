import { useCallback, useState } from 'react';
import {
  unverifyDriver as apiUnverifyDriver,
  verifyDriver as apiVerifyDriver,
  type ApiDriver,
} from '../../../../../../services/drivers';
import type { EvidenceNotice } from './useDriverEvidence';

/*
 * The account-level switch — the one decision that opens the driver app.
 * Both endpoints hand back the refreshed driver, so the page swaps its copy
 * instead of refetching.
 */

interface Options {
  driverId: number;
  announce: (notice: EvidenceNotice) => void;
  onDriverReplaced?: (driver: ApiDriver) => void;
}

export function useAccountVerification({ driverId, announce, onDriverReplaced }: Options) {
  const [busy, setBusy] = useState<null | 'verify' | 'withdraw'>(null);

  const verify = useCallback(async () => {
    setBusy('verify');
    try {
      const { driver } = await apiVerifyDriver(driverId);
      announce({ tone: 'success', text: 'Driver verified — they now have full access to the app.' });
      onDriverReplaced?.(driver);
      return true;
    } catch (err) {
      announce({ tone: 'error', text: err instanceof Error ? err.message : 'Could not verify the driver.' });
      return false;
    } finally {
      setBusy(null);
    }
  }, [announce, driverId, onDriverReplaced]);

  const withdraw = useCallback(async (reason: string) => {
    setBusy('withdraw');
    try {
      const { driver } = await apiUnverifyDriver(driverId, reason || undefined);
      announce({ tone: 'info', text: 'Verification withdrawn — the driver is back to settings and support only.' });
      onDriverReplaced?.(driver);
      return true;
    } catch (err) {
      announce({ tone: 'error', text: err instanceof Error ? err.message : 'Could not withdraw verification.' });
      return false;
    } finally {
      setBusy(null);
    }
  }, [announce, driverId, onDriverReplaced]);

  return { verify, withdraw, busy };
}
