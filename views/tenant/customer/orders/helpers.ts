import type { CustomerDeliveryType, CustomerOrder } from '../orderData';
import { toCustomerOrderStatus } from '../orderData';
import type { CustomerOrderDraft } from '../dialogs/CustomerCreateOrderModal';
import {
  normalizeOrderNumber,
  buildTrackingUrl,
  type CustomerOrder as ApiCustomerOrder,
} from '../../../../services/orders';
import { resolveDriverAvatarUrl } from '../../../../services/drivers';
import { formatInMerchantTz, formatOrderStamp } from '../../../../utils/date';
import type { RouteEtaDriver, RouteEtaOrder } from '../../../../utils/useOrderRouteEta';
import { PENDING_ADDRESS } from './constants';

/**
 * Minimal projection for the shared per-order distance/ETA hook
 * (`useOrderRouteEta`) — the same hook the merchant Orders table, the
 * dispatcher board, and the driver app use, so the customer's list ETA
 * can never disagree with what the merchant sees for the same order.
 * Keyed by the numeric order id (stringified) to match the local
 * `CustomerOrder.id`. Coordinates are the ones the customer set in the
 * wizard, surfaced by the customer orders endpoint.
 */
export function apiCustomerOrderToRouteEtaOrder(o: ApiCustomerOrder): RouteEtaOrder {
  const d = o.driver;
  const hasDriverCoords = !!d && d.id != null && d.current_lat != null && d.current_lng != null;
  return {
    id: String(o.id),
    status: o.status,
    pickup: { lat: o.pickup_lat ?? null, lng: o.pickup_lng ?? null },
    dropoff: { lat: o.dropoff_lat ?? null, lng: o.dropoff_lng ?? null },
    stops: (o.stops ?? []).map((s) => ({ lat: s.lat ?? null, lng: s.lng ?? null })),
    // Reference the assigned driver ONLY when the in-flight payload carries
    // its live coords — the hook then plans driver → pickup → dropoff before
    // pickup and driver → dropoff after, exactly like the merchant table.
    // Without coords (pending, or a driver not yet broadcasting) we leave
    // driver null so the hook falls back to the full pickup → dropoff route.
    driver: hasDriverCoords ? { id: String(d!.id) } : null,
  };
}

/**
 * Deduped `RouteEtaDriver[]` from the customer orders payload. Each in-flight
 * order now carries the assigned driver's live position (`current_lat/lng` —
 * real GPS ping or pinned-home fallback), so the shared `useOrderRouteEta`
 * hook can produce the combined driver→pickup→dropoff distance/ETA before
 * pickup and the driver→dropoff remainder after — the SAME numbers the
 * merchant table and driver app show, instead of the pickup→dropoff-only
 * figure the customer saw before. Coordinates are rounded to ~110 m so GPS
 * jitter doesn't re-key the route fetch on every 20 s poll.
 */
export function apiCustomerOrdersToRouteEtaDrivers(
  rows: readonly ApiCustomerOrder[],
): RouteEtaDriver[] {
  const byId = new Map<string, RouteEtaDriver>();
  for (const o of rows) {
    const d = o.driver;
    if (!d || d.id == null || d.current_lat == null || d.current_lng == null) continue;
    const id = String(d.id);
    if (byId.has(id)) continue;
    byId.set(id, {
      id,
      currentLat: Math.round(d.current_lat * 1000) / 1000,
      currentLng: Math.round(d.current_lng * 1000) / 1000,
      defaultLat: null,
      defaultLng: null,
    });
  }
  return [...byId.values()];
}

/**
 * Map a backend `CustomerOrder` row into the local UI shape the existing
 * JSX/columns/filters were written against. Keeps the table rendering
 * code untouched while letting the data come from the real
 * `/customer/orders` endpoint.
 */
export function apiOrderToLocal(o: ApiCustomerOrder): CustomerOrder {
  // Carry the granular backend status straight through so the customer list
  // shows the same 5-step lifecycle (Pending → Driver assigned → Picked up →
  // On the way → Delivered) as the merchant / driver / public tracker.
  const status = toCustomerOrderStatus(o.status);

  // Backend also emits food/grocery/parcel/documents — fold non-speed
  // service types into 'standard' so the existing filter chips still work.
  const deliveryType: CustomerDeliveryType =
    o.delivery_type === 'express' || o.delivery_type === 'scheduled' || o.delivery_type === 'standard'
      ? (o.delivery_type as CustomerDeliveryType)
      : 'standard';

  const payment: CustomerOrder['paymentMethod'] =
    o.payment_method === 'card' || o.payment_method === 'cash' || o.payment_method === 'online' || o.payment_method === 'wallet'
      ? o.payment_method
      : 'online';

  const priority: CustomerOrder['priority'] =
    o.priority === 'high' || o.priority === 'urgent' || o.priority === 'normal'
      ? o.priority
      : 'normal';

  // Forward each item with name + quantity (and any description / image
  // the merchant attached). The list shape used by table/card views still
  // only needs the count, but the detail modal renders per-item rows from
  // `itemsList` so it doesn't have to round-trip through a detail fetch.
  const itemsList = Array.isArray(o.items)
    ? o.items.map((it) => ({
        name: String(it.name ?? ''),
        quantity: Number(it.quantity) || 0,
        price: Number(it.price) || 0,
        description: it.description ?? null,
        image: it.image ?? null,
      }))
    : [];

  const stops = Array.isArray(o.stops)
    ? o.stops.map((s) => ({
        address: String(s.address ?? ''),
        fullName: s.full_name ?? null,
        phone: s.phone ?? null,
        notes: s.notes ?? null,
        scheduledAt: s.scheduled_at ?? null,
      }))
    : [];

  // Backend ships snake_case delivery_options; rename to camelCase the
  // UI components expect. Null when no options were set.
  const deliveryOptions = o.delivery_options
    ? {
        fragile: o.delivery_options.fragile,
        contactlessDropoff: o.delivery_options.contactless_dropoff,
        notifyCustomer: o.delivery_options.notify_customer,
        returnIfUnavailable: o.delivery_options.return_if_unavailable,
      }
    : null;

  const row: CustomerOrder & { dateIso?: string } = {
    id: o.id,
    orderNumber: normalizeOrderNumber(o.order_number),
    // The table just shows this string — keep ISO trimmed to "YYYY-MM-DD HH:mm".
    // Only safe for lexical sort + the date-range filter; the raw instant lives
    // in `dateIso` below so the Date column can render in the merchant timezone.
    date: (o.created_at || '').replace('T', ' ').slice(0, 16),
    // Raw ISO instant (keeps the trailing Z). The Date column parses THIS via
    // formatInMerchantTz — parsing the trimmed, tz-stripped `date` above misread
    // on Chrome (browser-local) and returned blank on Safari.
    dateIso: o.created_at || undefined,
    status,
    items: itemsList.reduce((sum, it) => sum + it.quantity, 0),
    itemsList,
    total: Number(o.total) || 0,
    deliveryFee: typeof o.delivery_fee === 'number' ? o.delivery_fee : undefined,
    address: o.dropoff_address || '',
    pickupAddress: o.pickup_address || null,
    stops,
    specialInstructions: o.special_instructions ?? null,
    notes: o.notes ?? null,
    // Parse the customer:<service> prefix the wizard stamps. Anything
    // else (merchant-set 'web' / 'phone' / unprefixed legacy values)
    // leaves serviceType null so we don't accidentally render a badge
    // for an order the customer didn't pick via the wizard.
    serviceType: typeof o.order_origin === 'string' && o.order_origin.startsWith('customer:')
      ? o.order_origin.slice('customer:'.length) || null
      : null,
    tags: Array.isArray(o.tags) ? o.tags.filter((t): t is string => typeof t === 'string') : [],
    // One-time rating gate — hides "Rate driver" in the list/cards once a
    // review exists (the detail page + backend enforce it too).
    hasReview: o.has_reviewed ?? false,
    fulfillmentType: o.fulfillment_type === 'store_pickup' ? 'store_pickup' : 'takeaway',
    deliveryOptions,
    driver: o.driver?.name ?? null,
    // Carry the full driver subset the API already returns (avatar, vehicle,
    // plate, rating, phone) so the list/cards can render a rich driver cell
    // instead of just the name. Same shape `extractDriverInfo` builds for the
    // detail card. Null until a driver is assigned.
    driverInfo: o.driver && o.driver.name
      ? {
          id: o.driver.id ?? null,
          name: o.driver.name,
          // Backend ships a relative `/storage/...` path; resolve it to the
          // browser-reachable API host (same helper the merchant roster uses).
          avatarUrl: resolveDriverAvatarUrl(o.driver.avatar_url ?? null),
          phone: o.driver.phone ?? null,
          vehicle: o.driver.vehicle_type ?? null,
          plate: o.driver.vehicle_plate ?? null,
          rating: typeof o.driver.rating === 'number' ? o.driver.rating : null,
        }
      : null,
    eta: null,
    deliveryType,
    // Order-level scheduled instant (ISO) for "Scheduled" orders, so the
    // list/card/detail can show WHEN it's scheduled rather than a bare
    // "Scheduled" label. Null for on-demand orders.
    scheduledAt: o.scheduled_at ?? null,
    paymentMethod: payment,
    priority,
    tipCents: typeof o.tip_cents === 'number' ? o.tip_cents : null,
    refundStatus: o.refund?.status ?? null,
    trackingUrl: buildTrackingUrl(o.tracking_token),
    isStorePickup: o.fulfillment_type === 'store_pickup',
    placedByStore: o.placed_by_store === true,
    draftHasDeliveryAddress: o.draft ? o.draft.has_delivery_address : null,
  };
  return row;
}

export const formatDateTime = (raw: string) => {
  if (!raw) return '-';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return formatInMerchantTz(d, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
};

export const formatShortDate = (raw: string) => {
  if (!raw) return '-';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return formatInMerchantTz(d, { month: 'short', day: 'numeric', year: 'numeric' });
};

/**
 * Per-step subtitle formatter for the order progress timeline. Renders
 * a relative label ("2 min ago", "1 h ago") while the timestamp is
 * within the last 24 h, and an absolute date+time ("May 17 · 3:42 PM")
 * for anything older. Returns an empty string for missing or malformed
 * input so the caller can gracefully omit the line entirely.
 */
export const formatStepTime = (raw: string | null | undefined): string => {
  if (!raw) return '';
  const d = new Date(raw);
  const t = d.getTime();
  if (Number.isNaN(t)) return '';
  const diffMs = Date.now() - t;
  if (diffMs >= 0 && diffMs < 60_000) return 'Just now';
  if (diffMs >= 60_000 && diffMs < 3_600_000) {
    const mins = Math.floor(diffMs / 60_000);
    return `${mins} min ago`;
  }
  if (diffMs >= 3_600_000 && diffMs < 86_400_000) {
    const hours = Math.floor(diffMs / 3_600_000);
    return `${hours} h ago`;
  }
  // Same stamp every order page prints ("Dec 5, 09:00 am").
  return formatOrderStamp(d);
};

/**
 * The confirmation shown once an order has been placed — the same words
 * whether it was placed straight from the wizard or was a saved draft the
 * customer finished and placed.
 */
export const placedOrderMessage = (
  draft: Pick<CustomerOrderDraft, 'scheduled_at' | 'routed_to' | 'assigned_driver'>,
  orderNumber: string,
): string => {
  // Scheduled orders are held for later — they don't dispatch a driver now.
  if (draft.scheduled_at) return `Order ${orderNumber} scheduled`;
  if (draft.routed_to !== 'driver') return `Order ${orderNumber} sent to merchant for review`;
  // Name a driver only when one is known. Otherwise the order is still
  // looking for one (nobody may be on duty), so nothing is promised: the
  // success screen says a driver will be found.
  return draft.assigned_driver
    ? `Order ${orderNumber} placed · driver ${draft.assigned_driver}`
    : `Order ${orderNumber} placed`;
};

/**
 * Map the customer create-order modal draft into the backend payload
 * shape. The backend accepts a wider service_type union and a
 * `dropoffs[]` array of up to 10 stops; pass through whatever the modal
 * collected. The legacy single-stop fields (dropoff_address /
 * recipient_name / recipient_phone) are mirrors of dropoffs[0] kept for
 * backwards compat — used only as a fallback if a caller submitted
 * without populating the array.
 */
export const draftToCreatePayload = (draft: CustomerOrderDraft) => {
  // The wizard normalizes the delivery type before it builds the draft
  // (legacy 'same_day' maps to 'express' ONLY when the merchant has no
  // real 'same_day' type configured), so the key here is already the
  // backend key — merchant-configured keys pass through verbatim.
  const backendDeliveryType = draft.delivery_type;

  const stops = (draft.dropoffs && draft.dropoffs.length > 0)
    ? draft.dropoffs.map((d) => ({
        address: d.address || PENDING_ADDRESS,
        lat: typeof d.lat === 'number' ? d.lat : undefined,
        lng: typeof d.lng === 'number' ? d.lng : undefined,
        full_name: d.full_name || undefined,
        phone: d.phone || undefined,
        notes: d.notes || undefined,
        scheduled_at: d.scheduled_at || undefined,
        dropoff_type: d.dropoff_type || undefined,
        proof_required: d.proof_required ?? undefined,
      }))
    : [{
        address: draft.dropoff_address || PENDING_ADDRESS,
        full_name: draft.recipient_name || undefined,
        phone: draft.recipient_phone || undefined,
      }];

  return {
    payment_method: draft.payment_method,
    payment_method_id: draft.payment_method === 'card' ? draft.payment_method_id : undefined,
    payment_details: draft.payment_details || undefined,
    payment_intent_id: draft.payment_method === 'card' ? draft.payment_intent_id : undefined,
    delivery_type: backendDeliveryType,
    notes: draft.notes,
    items: draft.items.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      price: i.price,
      // Forward the catalog linkage so the backend can re-derive the
      // authoritative price for billing (customer items are catalog-only now).
      product_id: i.product_id,
      product_variant_id: i.product_variant_id,
      sku: i.sku,
    })),
    priority: draft.priority,
    special_instructions: draft.description || undefined,
    scheduled_at: draft.scheduled_at || undefined,
    pickup_address: draft.pickup_address || undefined,
    pickup_lat: typeof draft.pickup_lat === 'number' ? draft.pickup_lat : undefined,
    pickup_lng: typeof draft.pickup_lng === 'number' ? draft.pickup_lng : undefined,
    pickup_notes: draft.pickup_notes ? draft.pickup_notes : undefined,
    // Branch the order ships from (resolved from the dropoff address). Null/
    // undefined lets the backend auto-resolve the nearest covering branch.
    pickup_location_id: draft.pickup_location_id ?? undefined,
    // Carry the customer's first-step pick (food / parcel / etc.) through to
    // the backend so it doesn't get lost. The merchant detail view + analytics
    // need to know which service the order came from, and the customer wizard
    // is currently the only flow that captures it. Prefixed with `customer:`
    // so it's distinguishable from merchant-set origins (`web`, `phone`, etc.).
    order_origin: `customer:${draft.service_type}`,
    coupon_code: draft.coupon_code || undefined,
    // Tags picked on the Review step (handling + reporting + custom). The
    // customer create endpoint accepts them verbatim; without this they'd be
    // collected by the wizard but never persisted.
    tags: draft.tags && draft.tags.length > 0 ? draft.tags : undefined,
    // Fulfillment mode + package metrics — parity with the merchant wizard.
    // Undefined values are dropped by JSON.stringify, so an unset dimension
    // never reaches the backend as null.
    fulfillment_type: draft.fulfillment_type,
    weight_kg: draft.weight_kg,
    volume_l: draft.volume_l,
    length_cm: draft.length_cm,
    width_cm: draft.width_cm,
    height_cm: draft.height_cm,
    package_type: draft.package_type,
    // Store pickup has no delivery address — omit dropoffs so the backend's
    // `required_unless` rule stands down; takeaway sends the full stop list.
    dropoffs: draft.fulfillment_type === 'store_pickup' ? undefined : stops,
  };
};
