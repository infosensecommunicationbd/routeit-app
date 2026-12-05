import { useCallback, useState } from 'react';
import { bulkPublishDrafts } from '../../../../services/orders';
import { errorToast, type ToastState } from './toast';

/** A draft the server could not publish, with the reason in plain words. */
export interface PublishFailure {
  id: string;
  /** Order number shown to the merchant (falls back to the id). */
  label: string;
  reason: string;
}

interface Args {
  setToast: React.Dispatch<React.SetStateAction<ToastState>>;
  /** Reload the lists so published orders move from drafts to the live list. */
  loadOrders: (opts?: { silent?: boolean }) => Promise<void>;
  /** Called after a run so the table selection does not point at moved rows. */
  onDone: () => void;
}

/**
 * Publishes imported drafts in bulk and remembers which ones failed.
 * Each draft is reported on its own (one out-of-stock row must not block the
 * rest), so the failures stay on screen until dismissed or retried.
 */
export function useBulkPublish({ setToast, loadOrders, onDone }: Args) {
  const [publishing, setPublishing] = useState(false);
  const [failures, setFailures] = useState<PublishFailure[]>([]);

  const publish = useCallback(async (orders: { id: string; orderNumber?: string }[]) => {
    if (orders.length === 0 || publishing) return;
    setPublishing(true);
    try {
      const { results, summary } = await bulkPublishDrafts(orders.map((o) => Number(o.id)));
      const byId = new Map(orders.map((o) => [Number(o.id), o]));
      setFailures(
        results
          .filter((r) => !r.published)
          .map((r) => ({
            id: String(r.id),
            label: byId.get(r.id)?.orderNumber || String(r.id),
            reason: r.reason || 'Could not publish this order.',
          })),
      );
      if (summary.published > 0) {
        setToast(
          `${summary.published} order${summary.published === 1 ? '' : 's'} published and routed to dispatch.`
          + (summary.failed > 0 ? ` ${summary.failed} could not be published.` : ''),
        );
      } else {
        setToast(errorToast('No orders were published. See the reasons below.'));
      }
      loadOrders().catch(() => { /* the next poll refreshes */ });
    } catch (err) {
      setToast(errorToast(err instanceof Error ? err.message : 'Could not publish the orders.'));
    } finally {
      setPublishing(false);
      onDone();
    }
  }, [publishing, setToast, loadOrders, onDone]);

  const clearFailures = useCallback(() => setFailures([]), []);

  return { publishing, failures, publish, clearFailures };
}
