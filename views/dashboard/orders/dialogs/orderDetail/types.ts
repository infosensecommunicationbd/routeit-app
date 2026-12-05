import type { DummyOrder, OrderStatus, AvailableDriver } from '../../types';

export interface OrderDetailModalProps {
  order: DummyOrder;
  dummyDrivers: AvailableDriver[];
  /** 'modal' (default) renders the fixed-overlay backdrop + rounded shell.
   *  'page' renders the same content inside the normal dashboard layout
   *  (no backdrop, no rounded shell) so the sidebar stays visible and the
   *  URL acts as a bookmarkable route. */
  variant?: 'modal' | 'page';
  onClose: () => void;
  /** Open the full edit wizard for this order. */
  /* The action callbacks below are omitted when the member's role cannot
     perform them — the matching control is hidden. */
  onEdit?: () => void;
  onStatusUpdate?: (orderId: string, status: OrderStatus) => void;
  onAssignDriver?: (order: DummyOrder) => void;
  onFailOrder?: (order: DummyOrder) => void;
  onDuplicate?: (order: DummyOrder) => void;
  /** Publish a draft order (make it live). Only rendered for status='draft';
   *  optional because the list-modal caller routes publish through its own
   *  row action instead. */
  onPublish?: () => void;
  onPrint: (order: DummyOrder) => void;
  /**
   * Print the shipping label via the canonical API-backed flow shared with
   * the Labels tab. The parent owns this so it can also drive the toast,
   * track the in-flight order id, and refresh state after marking printed.
   */
  onPrintLabel?: (order: DummyOrder) => void;
  onTagUpdate: (orderId: string, tags: string[]) => void;
  /** Re-fetch the order from the backend. Used by the pending-only
   *  fulfillment editor so the detail re-renders off authoritative state
   *  after a change. Optional — surfaces that don't own a reload omit it. */
  onReload?: () => void | Promise<void>;
  /** Surface a transient message (success / error) in the parent's toast.
   *  Optional for the same reason as `onReload`. */
  onToast?: (message: string) => void;
}
