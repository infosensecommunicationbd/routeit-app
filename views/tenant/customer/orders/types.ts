import type { CustomerRefundRow } from '../../../../services/orders';

/**
 * Side-channel for driver fields that aren't part of the local
 * `CustomerOrder` UI shape (avatar URL, contact phone, vehicle, plate,
 * rating). Populated from the `driver` object the customer-orders list
 * endpoint emits — vehicle + plate + rating are always set when a driver
 * is assigned; phone is server-scoped to in-flight orders only so it
 * lands null once the run completes. Keyed by order id so the detail
 * modal can look up the assigned driver's extras without threading
 * them through the whole table column pipeline.
 */
export interface DriverExtras {
  avatarUrl: string | null;
  phone: string | null;
  vehicle: string | null;
  plate: string | null;
  rating: number | null;
}

/**
 * Side-channel for the tip + refund + receipt fields the list payload
 * carries but the local `CustomerOrder` UI shape doesn't. Keyed by id so
 * the inline detail modal can render the "You tipped $X" badge, refund
 * pill, and an authoritative receipt without changing the table column
 * pipeline.
 */
export interface OrderExtras {
  tipCents: number | null;
  feeComponents: { subtotal_cents: number; delivery_fee_cents: number; tip_cents: number; total_cents: number } | null;
  deliveredAt: string | null;
  refund: CustomerRefundRow | null;
  /** Resolved absolute URL for the proof-of-delivery photo (the
   *  backend may emit either an absolute URL or a `/storage/...`
   *  relative path; `resolvePodPhotoUrl` handles both). Null when
   *  the driver hasn't attached a photo yet. */
  podPhotoUrl: string | null;
}

export type QuickFilterKey = 'all' | 'active' | 'delivered' | 'failed' | 'drafts';
