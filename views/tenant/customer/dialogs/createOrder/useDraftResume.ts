import { useCallback, useEffect, useState } from 'react';
import { fetchMyCustomerOrder } from '../../../../../services/orders';
import { getMerchantTimezone } from '../../../../../utils/date';
import { draftToPrefill, type DraftPrefill } from './draftPrefill';
import { reorderToPrefill } from './reorderPrefill';

export type DraftResumeState =
  /** A blank new order — nothing to read. */
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; prefill: DraftPrefill }
  /** `retryable` is false when reading again cannot help (the draft has been
   *  placed since the list was drawn). */
  | { status: 'error'; message: string; retryable: boolean };

/** What the wizard was opened on: one of the customer's saved drafts, to be
 *  finished, or a finished order, to be repeated as a new one. */
export type DraftResumeMode = 'draft' | 'reorder';

interface Args {
  show: boolean;
  /** What the orders service looks the saved order up by; null for a blank
   *  new order. */
  draftKey: string | number | null;
  mode?: DraftResumeMode;
}

/**
 * Reads the order the wizard was opened on and maps it to wizard state —
 * `draftToPrefill` for a saved draft, `reorderToPrefill` for a finished order
 * being repeated. The wizard applies that state itself — this hook only owns
 * the read: its loading and error states, and a way to try again.
 */
export const useDraftResume = ({ show, draftKey, mode = 'draft' }: Args) => {
  const [state, setState] = useState<DraftResumeState>(
    draftKey == null ? { status: 'idle' } : { status: 'loading' },
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!show || draftKey == null) {
      setState({ status: 'idle' });
      return;
    }
    let cancelled = false;
    setState({ status: 'loading' });
    fetchMyCustomerOrder(draftKey)
      .then(({ order }) => {
        if (cancelled) return;
        if (mode === 'reorder') {
          setState({ status: 'ready', prefill: reorderToPrefill(order, getMerchantTimezone()) });
          return;
        }
        if (order.status !== 'draft') {
          // Placed from another tab or device since the list was drawn.
          setState({
            status: 'error',
            message: 'This order has already been placed, so it can no longer be edited.',
            retryable: false,
          });
          return;
        }
        setState({ status: 'ready', prefill: draftToPrefill(order, getMerchantTimezone()) });
      })
      .catch((err) => {
        if (cancelled) return;
        setState({
          status: 'error',
          message: err instanceof Error && err.message ? err.message : 'Check your connection and try again.',
          retryable: true,
        });
      });
    return () => { cancelled = true; };
  }, [show, draftKey, mode, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { state, retry };
};
