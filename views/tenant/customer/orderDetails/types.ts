import type { CustomerOrder } from '../orderData';
import type { CustomerRefundRow } from '../../../../services/orders';

/**
 * Local-only fields layered on top of the storefront `CustomerOrder`
 * shape so the receipt + tip/refund CTAs can read them without us having
 * to thread the full `CustomerOrderDetail` through every render. Populated
 * by `detailToLocal` from the backend payload.
 */
export interface CustomerOrderWithExtras extends CustomerOrder {
  /** Raw merchant-set delivery type (free-form, e.g. food/grocery/parcel/
   *  documents or a custom key). Carried through verbatim so the detail
   *  page can show the actual type instead of collapsing to "Standard". */
  deliveryTypeRaw: string | null;
  /** Raw backend order status (e.g. `pending`, `assigned`, `picked_up`)
   *  preserved before the storefront UI collapse, so cancel gating can
   *  mirror the backend's allowed statuses. */
  rawStatus: string;
  tipCents: number | null;
  feeComponents: { subtotal_cents: number; delivery_fee_cents: number; discount_cents?: number; tip_cents: number; total_cents: number } | null;
  /** Coupon discount applied at creation (dollars) + its code — rendered
   *  as its own receipt row. Null when no coupon was used. */
  discountAmount: number | null;
  discountCode: string | null;
  deliveredAt: string | null;
  refund: CustomerRefundRow | null;
  /** Resolved absolute URL for the proof-of-delivery photo (the
   *  backend may emit either an absolute URL or a `/storage/...`
   *  relative path; `resolvePodPhotoUrl` handles both). Null when the
   *  driver hasn't attached a photo yet. */
  podPhotoUrl: string | null;
}

/**
 * Privacy-respecting driver subset surfaced to the customer on the order
 * detail page. The CustomerOrderDetail endpoint exposes the driver's
 * display name, avatar, vehicle type + plate, and aggregate rating; the
 * personal contact channels (phone, email) are server-scoped to in-flight
 * orders so the values land here null once delivery completes.
 */
export interface CustomerDriverInfo {
  /** Driver id (assigned_driver_id) — drives the clickable link to the
   *  customer driver-profile page. Null until a driver is assigned. */
  id: number | string | null;
  name: string;
  avatarUrl: string | null;
  phone: string | null;
  vehicle: string | null;
  plate: string | null;
  rating: number | null;
}
