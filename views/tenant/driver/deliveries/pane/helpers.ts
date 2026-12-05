import type { Delivery } from '../../../../../data/mockDashboardData';
import type { DriverOrder } from '../../../../../services/driverApp';
import { normalizeOrderNumber, buildTrackingUrl, resolvePodPhotoUrl } from '../../../../../services/orders';
import { orderStatusBadge } from '../../../../../services/orderStatus';
import type { DriverPanelOrder } from '../detailPanel/types';
import { formatInMerchantTz } from '../../../../../utils/date';
import type { RouteEtaOrder } from '../../../../../utils/useOrderRouteEta';

// These two helpers read from the canonical ORDER_STATUS_BADGE palette (via
// orderStatusBadge) so every delivery surface shows the same hue per status
// (e.g. `in_transit` blue, `assigned` amber) instead of a driver-local switch
// that could drift. The pills here render without an outline, so the canonical
// `border-*` token is stripped from the combined class string.
const stripBorder = (cls: string) => cls.replace(/\bborder-\S+/g, '').replace(/\s+/g, ' ').trim();

export const getStatusDot = (status: string) => orderStatusBadge(status).dot;

export const getStatusBadge = (status: string) => {
  const badge = orderStatusBadge(status);
  return `${badge.text} ${stripBorder(badge.bg)}`;
};

export const formatTime = (date: Date) =>
  formatInMerchantTz(date, { hour: '2-digit', minute: '2-digit' });

/**
 * Opens Google Maps with the full order route. Same logic as
 * detailPanel/helpers openFullRouteInGoogleMaps - always uses driving mode,
 * adds pickup as a waypoint when status is 'assigned' so the driver gets the
 * complete two-stop journey in one tap.
 */
export const openFullRoute = (delivery: Delivery) => {
  const { pickup, dropoff, status } = delivery;
  const base = 'https://www.google.com/maps/dir/?api=1';
  const mode = 'travelmode=driving';
  const url =
    status === 'assigned'
      ? `${base}&waypoints=${pickup.lat},${pickup.lng}&destination=${dropoff.lat},${dropoff.lng}&${mode}`
      : `${base}&destination=${dropoff.lat},${dropoff.lng}&${mode}`;
  window.open(url, '_blank', 'noopener,noreferrer');
};

/**
 * Best-effort device handoff to the platform-native maps app. On iOS we
 * deep-link Apple Maps via the `maps:` scheme; on Android the `geo:` URI
 * lets the system picker pop the user's preferred maps app; on everything
 * else (desktop, unknown UA) we open Google Maps in a new tab. The
 * detection is intentionally userAgent-sniffing (good enough for this
 * surface - no platform-detection util exists in this codebase yet).
 */
export const openInMaps = (lat: number, lng: number, label?: string) => {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isIOS = /iPad|iPhone|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  if (isIOS) {
    window.location.href = `maps://?daddr=${lat},${lng}`;
    return;
  }
  if (isAndroid) {
    const q = label ? encodeURIComponent(label) : `${lat},${lng}`;
    window.location.href = `geo:${lat},${lng}?q=${lat},${lng}(${q})`;
    return;
  }
  window.open(
    `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
    '_blank',
    'noopener,noreferrer',
  );
};

/**
 * Best-effort transform from the backend DriverOrder shape into the Delivery
 * shape the existing pane/markers render. Fields the API does not carry yet
 * (driver vehicle, photos, estimated duration) fall back to the mock driver
 * record so the UI keeps rendering without null checks everywhere.
 */
export const toDelivery = (o: DriverOrder, fallbackDriver: Delivery['driver']): Delivery => {
  const statusMap: Record<DriverOrder['status'], Delivery['status']> = {
    assigned: 'assigned',
    picked_up: 'picked_up',
    in_transit: 'in_transit',
    delivered: 'delivered',
    // Terminal-negative states stay distinct: a cancelled order was called off,
    // a failed one was attempted and didn't complete. They used to both project
    // to 'failed', which made every cancelled order read "Failed" on the
    // driver's cards, table detail panel and stats.
    cancelled: 'cancelled',
    failed: 'failed',
  };
  return {
    id: `api-${o.id}`,
    orderId: normalizeOrderNumber(o.order_number) || String(o.id),
    driver: fallbackDriver,
    // Real creation stamp for the elapsed-time chip — `pickup.time` below
    // moves to the picked-up instant once the run starts, so it can't answer
    // "how long has this order been open?".
    createdAt: o.created_at ?? null,
    pickup: {
      // `stops` are the customer DROPOFFS — the pickup origin is its own
      // field. Reading stops[0] here labelled the first dropoff as the
      // pickup on every order.
      address: o.pickup_address || '',
      lat: Number(o.pickup_latitude ?? 0),
      lng: Number(o.pickup_longitude ?? 0),
      time: o.picked_up_at ? new Date(o.picked_up_at) : (o.created_at ? new Date(o.created_at) : new Date()),
      notes: o.pickup_notes?.trim() || undefined,
    },
    dropoff: {
      address: o.stops?.[o.stops.length - 1]?.address || o.customer.address || '',
      lat: Number(o.dropoff_latitude ?? 0),
      lng: Number(o.dropoff_longitude ?? 0),
      // Collapsed single-dropoff note — the last stop carries the customer's
      // per-dropoff "Notes for driver".
      notes: o.stops?.[o.stops.length - 1]?.notes?.trim() || undefined,
      // Real timestamps only — the delivered instant for ended runs. Active
      // runs get a live route-based arrival from the useOrderRouteEta
      // enrichment in DriverDeliveriesPane; the old fabricated `now + 30 min`
      // (which re-slid forward on every refetch) is gone.
      estimatedTime: o.delivered_at
        ? new Date(o.delivered_at)
        : (o.created_at ? new Date(o.created_at) : new Date()),
    },
    // Full geocoded stop list so the selected-delivery map renders one
    // numbered pin per stop (with completed ticks) on a multi-stop run —
    // matching the merchant dispatch map for the same order.
    stops: (() => {
      const stops = (o.stops ?? [])
        .filter((s) => s.latitude != null && s.longitude != null)
        .map((s) => ({
          lat: s.latitude as number,
          lng: s.longitude as number,
          name: s.customer_name ?? undefined,
          address: s.address,
          isCompleted: s.status === 'completed',
        }));
      return stops.length > 1 ? stops : undefined;
    })(),
    status: statusMap[o.status] ?? 'assigned',
    // Filled by the useOrderRouteEta enrichment; 0 = not yet known, and the
    // cards/panel/filters treat <= 0 as unknown rather than rendering "0 km".
    distance: 0,
    duration: 0,
    trackingUrl: buildTrackingUrl(o.tracking_token),
  };
};

/**
 * Minimal projection for the shared per-order distance/ETA hook
 * (`useOrderRouteEta`) — the same hook the merchant Orders table and
 * dispatcher board use, so the driver's numbers match what the merchant
 * sees for the same order. Keyed by the projected `api-<id>`. `driver`
 * is the synthetic 'self' entry — the signed-in driver's own position is
 * supplied as the matching RouteEtaDriver by the pane.
 */
export const driverOrderToRouteEtaOrder = (o: DriverOrder): RouteEtaOrder => ({
  id: `api-${o.id}`,
  status: o.status,
  pickup: { lat: o.pickup_latitude, lng: o.pickup_longitude },
  dropoff: { lat: o.dropoff_latitude, lng: o.dropoff_longitude },
  stops: (o.stops ?? []).map((s) => ({ lat: s.latitude ?? null, lng: s.longitude ?? null })),
  driver: { id: 'self' },
});

const PM_MAP: Record<string, 'cash' | 'card' | 'online' | 'other' | 'wallet'> = {
  cash: 'cash', card: 'card', online: 'online', other: 'other', wallet: 'wallet',
};

const DT_MAP: Record<string, 'standard' | 'express' | 'scheduled' | 'food' | 'grocery' | 'parcel' | 'documents'> = {
  standard: 'standard', express: 'express', scheduled: 'scheduled',
  food: 'food', grocery: 'grocery', parcel: 'parcel', documents: 'documents',
};

const STATUS_MAP_PANEL: Record<DriverOrder['status'], DriverPanelOrder['status']> = {
  assigned: 'assigned', picked_up: 'assigned', in_transit: 'in_transit',
  // Both terminal-negative states are carried through as themselves — the
  // panel's Order shape now has 'failed' alongside 'cancelled'.
  delivered: 'delivered', cancelled: 'cancelled', failed: 'failed',
};

/**
 * Converts a live DriverOrder into the DriverPanelOrder shape that
 * DriverDeliveryDetailPanel and its sub-components expect. Maps snake_case
 * API fields to the camelCase mock-data interface and fills in sane
 * defaults for optional fields.
 */
export const driverOrderToPanelOrder = (o: DriverOrder, deliveryId: string): DriverPanelOrder => ({
  id: deliveryId,
  orderNumber: normalizeOrderNumber(o.order_number) || `#${o.id}`,
  customer: {
    id: String(o.id),
    name: o.customer.name,
    email: o.customer.email ?? '',
    phone: o.customer.phone ?? '',
    address: o.customer.address ?? '',
    // Profile photo when the customer has one; ProfileAvatar falls back to
    // initials when null. Feeds the delivery card + expanded customer card.
    // Resolved to an absolute URL here — the backend emits a relative
    // `/storage/...` path, which raw would 404 against the SPA origin and
    // silently drop every card/panel avatar to initials while the map pin
    // (which resolves) shows the photo.
    avatar: resolvePodPhotoUrl(o.customer.avatar),
  },
  // Order manifest — the same item lines the merchant entered at creation,
  // so the Parcel section's "N items" chip and any manifest render match the
  // merchant + customer receipts. Empty on legacy payloads.
  items: (o.items ?? []).map((it) => ({
    name: it.name ?? '',
    quantity: Number(it.quantity) || 1,
    price: Number(it.price) || 0,
  })),
  total: o.total,
  // Per-order currency so the detail panel (EarningsBreakdown / PaymentCallout)
  // renders the driver's take + cash-to-collect in the tenant currency, matching
  // the delivery-history surface. Undefined → USD default in the money helpers.
  currency: o.currency ?? undefined,
  status: STATUS_MAP_PANEL[o.status] ?? 'assigned',
  createdAt: o.created_at ? new Date(o.created_at) : new Date(),
  paymentMethod: PM_MAP[o.payment_method] ?? 'other',
  deliveryType: DT_MAP[o.delivery_type] ?? 'standard',
  notes: o.notes ?? undefined,
  priority: o.priority ?? undefined,
  package_details: o.package_details ?? undefined,
  tags: o.tags ?? undefined,
  fee_components: o.fee_components ?? undefined,
  delivered_at: o.delivered_at ?? undefined,
  // Per-stage lifecycle strings for the Time-tracking timeline. Without these
  // the panel's `orderData?.created_at` gate never opened and the timeline
  // was silently hidden on every real order (`createdAt` above is the Date
  // form the mock shape wants; the timeline reads the ISO strings).
  created_at: o.created_at ?? undefined,
  assigned_at: o.assigned_at ?? undefined,
  picked_up_at: o.picked_up_at ?? undefined,
  in_transit_at: o.in_transit_at ?? undefined,
  // Scheduled window + payment specifics so the driver sees the same figures
  // the merchant set: the COD amount can differ from the order total, and
  // 'other'-method orders carry free-text payment instructions.
  scheduled_at: o.scheduled_at ?? undefined,
  cod_amount: o.cod_amount ?? undefined,
  payment_details: o.payment_details ?? undefined,
  // Final-dropoff handoff instructions (safe drop / reception / call ahead)
  // + whether proof of delivery is required there.
  dropoff_type: o.stops?.[o.stops.length - 1]?.dropoff_type ?? undefined,
  proof_required: o.stops?.[o.stops.length - 1]?.proof_required ?? undefined,
  // Full stop list + multi-stop flag so the panel can render the per-stop
  // run sheet (contact, notes, handoff, completion) the merchant sees.
  is_multi_stop: o.is_multi_stop,
  stops: o.stops ?? undefined,
  // Proof-of-delivery evidence for the post-delivery section — raw backend
  // path, resolved at render time via resolvePodPhotoUrl.
  pod_photo_url: o.pod_photo_url ?? undefined,
  pod_completed_at: o.pod_completed_at ?? undefined,
  // Rate-customer plumbing: the real backend id for the POST, the customer's
  // reputation chip value, and whether this driver already rated this order's
  // customer. All absent on mock rows, which keeps the CTA API-only.
  api_order_id: o.id,
  customer_rating: o.customer.rating ?? null,
  customer_rating_count: o.customer.rating_count ?? null,
  customer_order_count: o.customer.order_count ?? null,
  has_rated_customer: o.has_rated_customer ?? false,
  my_customer_rating: o.my_customer_rating ?? null,
  delivery_review: o.delivery_review ?? null,
  // Driver instructions + handling toggles — the merchant's "Notes &
  // instructions" blocks a courier has to act on (dispatch notes stay ops-only
  // and never reach this payload).
  special_instructions: o.special_instructions ?? undefined,
  delivery_options: o.delivery_options ?? null,
  // Ended-run context for the history detail: why / when / by whom a run was
  // cancelled or failed — the same facts the merchant banners paint.
  cancellation_reason: o.cancellation_reason ?? null,
  cancelled_by: o.cancelled_by ?? null,
  cancelled_at: o.cancelled_at ?? null,
  failure_reason: o.failure_reason ?? null,
  failure_notes: o.failure_notes ?? null,
  failed_at: o.failed_at ?? null,
});

/**
 * Stitch the OSRM road geometry together with its before/after walking-
 * tail endpoints into one continuous polyline per leg. Solid color, no
 * dotted dots - matches what the merchant view does so the driver sees
 * the exact same line styling.
 */
export const stitchPoints = (leg: {
  geometry: Array<{ lat: number; lng: number }>;
  walkingSegments: Array<{ from: { lat: number; lng: number }; to: { lat: number; lng: number } }>;
}) => {
  const head = leg.walkingSegments.find((s) => leg.geometry.length > 0
    && Math.abs(s.to.lat - leg.geometry[0].lat) < 1e-6
    && Math.abs(s.to.lng - leg.geometry[0].lng) < 1e-6);
  const tail = leg.walkingSegments.find((s) => leg.geometry.length > 0
    && Math.abs(s.from.lat - leg.geometry[leg.geometry.length - 1].lat) < 1e-6
    && Math.abs(s.from.lng - leg.geometry[leg.geometry.length - 1].lng) < 1e-6);
  const points: Array<{ lat: number; lng: number }> = [];
  if (head) points.push(head.from);
  points.push(...leg.geometry);
  if (tail) points.push(tail.to);
  return points;
};
