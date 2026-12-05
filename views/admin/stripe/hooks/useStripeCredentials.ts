import React from 'react';
import {
  fetchStripeCredentials,
  saveStripeCredentials,
  setStripeMode,
  verifyStripeCredentials,
  StripeCredentialError,
  type ModeSwitchResult,
  type SaveCredentialsInput,
  type StripeCredentialsPayload,
  type StripeMode,
} from '../../../../services/platformStripeCredentials';

/**
 * Loading, saving and switching — everything the Stripe keys page does that
 * is not rendering.
 *
 * The page below it is an assembly of cards; this owns the one piece of state
 * they all read and the four calls that change it.
 */
export interface UseStripeCredentials {
  payload: StripeCredentialsPayload | null;
  loading: boolean;
  /** A whole-page failure: the load did not complete. */
  error: string;
  toast: string;
  /** Which mode has a request in flight, so only that card disables. */
  busyMode: StripeMode | null;
  switching: boolean;
  /** Server-side field errors, keyed by mode then field name. */
  fieldErrors: Partial<Record<StripeMode, Record<string, string[]>>>;
  lastSwitch: ModeSwitchResult | null;
  save: (mode: StripeMode, input: SaveCredentialsInput) => Promise<boolean>;
  verify: (mode: StripeMode) => Promise<void>;
  switchMode: (mode: StripeMode, confirm?: string) => Promise<boolean>;
  dismissToast: () => void;
}

export function useStripeCredentials(): UseStripeCredentials {
  const [payload, setPayload] = React.useState<StripeCredentialsPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [toast, setToast] = React.useState('');
  const [busyMode, setBusyMode] = React.useState<StripeMode | null>(null);
  const [switching, setSwitching] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<Partial<Record<StripeMode, Record<string, string[]>>>>({});
  const [lastSwitch, setLastSwitch] = React.useState<ModeSwitchResult | null>(null);

  const load = React.useCallback(async () => {
    try {
      setError('');
      setPayload(await fetchStripeCredentials());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load the Stripe keys');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  /**
   * Reloads the whole payload rather than merging the saved slot in.
   *
   * A save can change more than the slot it touched — the active source flips
   * from environment to database the first time a key lands, and a mode switch
   * moves the plan sync. Re-reading is one request and cannot drift.
   */
  const refresh = React.useCallback(async () => {
    try {
      setPayload(await fetchStripeCredentials());
    } catch {
      // The write already succeeded and said so. Failing the refresh should
      // not turn a successful save into an error message.
    }
  }, []);

  const save = React.useCallback(
    async (mode: StripeMode, input: SaveCredentialsInput): Promise<boolean> => {
      setBusyMode(mode);
      setToast('');
      setFieldErrors((prev) => ({ ...prev, [mode]: {} }));

      try {
        await saveStripeCredentials(mode, input);
        await refresh();
        setToast(`Stripe ${mode} keys saved`);
        return true;
      } catch (err) {
        if (err instanceof StripeCredentialError && Object.keys(err.fieldErrors).length > 0) {
          // Field-level messages go under their field, not into the banner —
          // "this is a live key" belongs next to the key it describes.
          setFieldErrors((prev) => ({ ...prev, [mode]: err.fieldErrors }));
        } else {
          setFieldErrors((prev) => ({
            ...prev,
            [mode]: { _form: [err instanceof Error ? err.message : 'Failed to save'] },
          }));
        }
        return false;
      } finally {
        setBusyMode(null);
      }
    },
    [refresh],
  );

  const verify = React.useCallback(
    async (mode: StripeMode) => {
      setBusyMode(mode);
      setToast('');
      setFieldErrors((prev) => ({ ...prev, [mode]: {} }));

      try {
        await verifyStripeCredentials(mode);
        setToast(`Stripe ${mode} key is working`);
      } catch (err) {
        // A failed check is information, not a broken page: the key was rolled
        // in Stripe, or the account was closed. It belongs on the card.
        setFieldErrors((prev) => ({
          ...prev,
          [mode]: { _form: [err instanceof Error ? err.message : 'Could not check this key'] },
        }));
      } finally {
        await refresh();
        setBusyMode(null);
      }
    },
    [refresh],
  );

  const switchMode = React.useCallback(
    async (mode: StripeMode, confirm?: string): Promise<boolean> => {
      setSwitching(true);
      setToast('');
      setError('');

      try {
        const result = await setStripeMode(mode, confirm);
        setLastSwitch(result);
        await refresh();
        setToast(`Stripe is now in ${mode} mode`);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to switch mode');
        return false;
      } finally {
        setSwitching(false);
      }
    },
    [refresh],
  );

  return {
    payload,
    loading,
    error,
    toast,
    busyMode,
    switching,
    fieldErrors,
    lastSwitch,
    save,
    verify,
    switchMode,
    dismissToast: () => setToast(''),
  };
}
