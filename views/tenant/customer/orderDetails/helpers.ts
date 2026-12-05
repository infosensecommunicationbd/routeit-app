import {
  buildTrackingUrl,
  normalizeOrderNumber,
  resolvePodPhotoUrl,
  type CustomerOrderDetail,
} from '../../../../services/orders';
import { resolveDriverAvatarUrl } from '../../../../services/drivers';
import type { CustomerOrder } from '../orderData';
import { toCustomerOrderStatus } from '../orderData';
import type { CustomerDriverInfo, CustomerOrderWithExtras } from './types';
import { formatOrderStamp, parseServerDate } from '../../../../utils/date';
// Shared fulfillment predicate — one source for "is this a store pickup?"
// across the merchant and customer order surfaces.
import { isStorePickupOrder } from '../../../dashboard/orders/fulfillment';

export const extractDriverInfo = (detail: CustomerOrderDetail): CustomerDriverInfo | null => {
  const d = detail.driver;
  if (!d || !d.name) return null;
  return {
    id: d.id ?? null,
    name: d.name,
    // Backend ships a relative `/storage/...` path; resolve it to the
    // browser-reachable API host (same helper the merchant roster uses).
    avatarUrl: resolveDriverAvatarUrl(d.avatar_url ?? null),
    // Prefer the new `driver.phone` field; fall back to the legacy
    // top-level `driver_phone` so older payloads still render the call link.
    phone: d.phone ?? detail.driver_phone ?? null,
    vehicle: d.vehicle_type ?? null,
    plate: d.vehicle_plate ?? null,
    rating: typeof d.rating === 'number' ? d.rating : null,
  };
};

/**
 * Map the backend detail payload into the local `CustomerOrder` UI shape
 * the JSX was written against. Keeps the rendering code untouched.
 */
export function detailToLocal(o: CustomerOrderDetail): CustomerOrderWithExtras {
  // Backend status set is wider than what the storefront UI distinguishes;
  // see the matching comment in CustomerOrdersView for why we string-
  // compare rather than relying on the typed enum.
  // Carry the granular backend status straight through (the detail view also
  // keeps `rawStatus` for the humanised label) so the customer sees the full
  // 5-step lifecycle, matching the merchant / driver / public tracker.
  const raw = String(o.status);
  const status = toCustomerOrderStatus(raw);

  // Carry the raw merchant-set delivery type through (free-form, may be
  // food/grocery/parcel/documents or a custom key) and keep the narrow
  // enum only when it actually matches.
  const rawType = o.delivery_type ? String(o.delivery_type) : null;
  const deliveryType: CustomerOrder['deliveryType'] =
    rawType === 'express' || rawType === 'scheduled' ? rawType : 'standard';

  const payment: CustomerOrder['paymentMethod'] =
    o.payment_method === 'card' || o.payment_method === 'cash' || o.payment_method === 'online' || o.payment_method === 'other' || o.payment_method === 'wallet'
      ? o.payment_method
      : 'online';

  const priority: CustomerOrder['priority'] =
    o.priority === 'high' || o.priority === 'urgent' || o.priority === 'normal'
      ? o.priority
      : 'normal';

  // Per-line items so the detail page can render what was actually ordered
  // (image, name, qty × unit price, description) — mirrors the merchant
  // Items section. The list mapper already does this for table/card rows;
  // the detail payload was previously dropping it.
  const itemsList = Array.isArray(o.items)
    ? o.items.map((it) => ({
        name: String(it.name ?? ''),
        quantity: Number(it.quantity) || 0,
        price: Number(it.price) || 0,
        description: it.description ?? null,
        image: it.image ?? null,
      }))
    : [];

  return {
    id: o.id,
    orderNumber: normalizeOrderNumber(o.order_number),
    date: (o.created_at || '').replace('T', ' ').slice(0, 16),
    status,
    items: itemsList.reduce((sum, it) => sum + it.quantity, 0),
    itemsList,
    total: Number(o.total) || 0,
    deliveryFee: typeof o.delivery_fee === 'number' ? o.delivery_fee : undefined,
    deliveryFeeBreakdown: Array.isArray(o.delivery_fee_breakdown)
      ? o.delivery_fee_breakdown.map((line) => ({
          label: String(line?.label ?? ''),
          amount: Number(line?.amount ?? 0),
        }))
      : undefined,
    subtotal: typeof o.subtotal === 'number' ? o.subtotal : undefined,
    // Coupon discount — its own receipt row (never a fee-breakdown line).
    discountAmount: typeof o.discount_amount === 'number' ? o.discount_amount : null,
    discountCode: o.discount_code ?? null,
    address: o.dropoff_address || '',
    // Real pickup address off the order — the route card's pickup line reads it
    // so the customer sees WHERE the order is collected from, not just the
    // brand name. Null on orders created without a pickup leg.
    pickupAddress: o.pickup_address || null,
    driver: o.driver?.name ?? null,
    // Carry the rich driver subset (resolved avatar, vehicle, plate, rating)
    // so consumers of the detail order — notably the review modal — render the
    // driver card with a photo instead of falling back to initials. Mirrors
    // what apiOrderToLocal does for the list rows.
    driverInfo: extractDriverInfo(o),
    eta: null,
    deliveryType,
    deliveryTypeRaw: rawType,
    fulfillmentType: o.fulfillment_type === 'store_pickup' ? 'store_pickup' : 'takeaway',
    rawStatus: raw,
    paymentMethod: payment,
    priority,
    trackingUrl: buildTrackingUrl(o.tracking_token),
    tipCents: typeof o.tip_cents === 'number' ? o.tip_cents : (o.tip_cents === null ? null : null),
    feeComponents: o.fee_components ?? null,
    deliveredAt: o.delivered_at ?? null,
    scheduledAt: o.scheduled_at ?? null,
    refund: o.refund ?? null,
    podPhotoUrl: resolvePodPhotoUrl(o.pod_photo_url),
    // Same predicate the merchant order surfaces use: the `fulfillment_type`
    // column wins whenever it is set, and legacy rows (NULL column) fall back
    // to the store-pickup marker stamped into their instructions — so one
    // order can never read "store pickup" on one page and "takeaway" on the
    // other.
    isStorePickup: isStorePickupOrder(o),
    placedByStore: o.placed_by_store === true,
  };
}

/* `formatDateTime` used to live here with its own option set (year + numeric
 * hour), so the customer order detail stamped the same instant differently
 * from the merchant one. Every order stamp now goes through the single
 * `formatOrderStamp` in `utils/date.ts`. */

/**
 * Per-step subtitle formatter for the order progress timeline. Renders
 * a relative label ("2 min ago", "1 h ago") while the timestamp is
 * within the last 24 h, and an absolute date+time ("May 17 · 3:42 PM")
 * for anything older. Returns an empty string for missing or malformed
 * input so the caller can gracefully omit the line entirely.
 */
export const formatStepTime = (raw: string | null | undefined): string => {
  if (!raw) return '';
  const d = parseServerDate(raw);
  if (!d) return '';
  const t = d.getTime();
  const diffMs = Date.now() - t;
  // Future-dated (clock skew) — fall through to absolute formatter so
  // we never print "-2 min ago".
  if (diffMs >= 0 && diffMs < 60_000) return 'Just now';
  if (diffMs >= 60_000 && diffMs < 3_600_000) {
    const mins = Math.floor(diffMs / 60_000);
    return `${mins} min ago`;
  }
  if (diffMs >= 3_600_000 && diffMs < 86_400_000) {
    const hours = Math.floor(diffMs / 3_600_000);
    return `${hours} h ago`;
  }
  // Older than a day — the shared order stamp ("May 17, 03:42 pm").
  return formatOrderStamp(d);
};

/* `breakdownFor` is gone. It used to INVENT a receipt when `deliveryFee` was
 * absent — `clamp(total * 0.08, 1.99, 6.99)` for the delivery fee plus a 7%
 * "Tax" line — and the order summary rendered that invented tax as a real row
 * on a customer receipt. `delivery_fee` and `subtotal` are both required on the
 * customer order payload (`CustomerOrder` in services/orders.ts) and always
 * emitted by the backend formatter, so there was nothing to fall back FROM.
 * The order-details view now reads `fee_components` (cents) when present and
 * the persisted `subtotal` / `deliveryFee` columns otherwise — never a
 * percentage of the total. */
