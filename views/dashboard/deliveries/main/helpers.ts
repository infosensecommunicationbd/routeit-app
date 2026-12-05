import type { Delivery } from '../../../../data/mockDashboardData';
import { normalizeOrderNumber, buildTrackingUrl, type Order as ApiOrder } from '../../../../services/orders';
import { orderStatusBadge } from '../../../../services/orderStatus';
import { formatInMerchantTz, formatOrderStamp, parseServerDate } from '../../../../utils/date';
import type { RouteEtaOrder } from '../../../../utils/useOrderRouteEta';
import { isUsableCoordinate } from '../../../../utils/coordinates';
import type { BoardDelivery } from './types';

// These two helpers now read from the canonical ORDER_STATUS_BADGE palette so
// every delivery surface shows the same hue per status (e.g. `in_transit` blue,
// `assigned` amber). The pill here renders without an outline, so the canonical
// `border-*` token is stripped from the combined class string.
const stripBorder = (cls: string) => cls.replace(/\bborder-\S+/g, '').replace(/\s+/g, ' ').trim();

export const getStatusDot = (status: string) => orderStatusBadge(status).dot;

export const getStatusBadge = (status: string) => {
  const badge = orderStatusBadge(status);
  return `${badge.text} ${stripBorder(badge.bg)}`;
};

export const formatTime = (date: Date) => {
  return formatInMerchantTz(date, { hour: '2-digit', minute: '2-digit' });
};

/** A live route ETA only means something for an order that is in progress
 *  today. An undelivered order created days ago has no meaningful countdown. */
const LIVE_ETA_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const hasLiveEta = (d: Delivery): boolean => {
  if (d.status === 'delivered' || d.status === 'failed' || d.status === 'cancelled') return false;
  if (d.scheduledAt) return false;
  if (!d.createdAt) return true;
  const created = parseServerDate(d.createdAt).getTime();
  return !Number.isFinite(created) || Date.now() - created <= LIVE_ETA_MAX_AGE_MS;
};

/** "Created Dec 3, 02:06 pm" for an in-progress order too old for a live ETA. */
export const createdStampLabel = (d: Delivery): string | null =>
  d.createdAt ? `Created ${formatOrderStamp(d.createdAt)}` : null;

/** "Scheduled · Jul 1, 9:00 AM" from an ISO instant — shown on the board so a
 *  held future-scheduled order reads as a future slot, not an assign-now
 *  pending one. Falls back to "Scheduled" for an unparseable value. */
export const formatScheduledLabel = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Scheduled';
  const datePart = formatInMerchantTz(d, { month: 'short', day: 'numeric' });
  const timePart = formatInMerchantTz(d, { hour: 'numeric', minute: '2-digit' });
  return `Scheduled · ${datePart}, ${timePart}`;
};

/**
 * Map backend Order rows into the Delivery shape this view already renders.
 * Status is taken straight from the API — never defaulted, never "assigned"
 * for orders without a driver. Driver is null when nobody's been assigned, so
 * the card UI can hide the avatar placeholder for unassigned rows.
 */
export function apiOrderToDelivery(o: ApiOrder): BoardDelivery {
  // Backend → board status. Keyed loosely by string so a backend `failed`
  // (which the ApiOrder union historically omitted) maps to the board's
  // "Failed" bucket instead of falling through the `?? 'pending'` guard and
  // mislabelling an off-track terminal order as brand-new / awaiting-driver.
  // `cancelled` carries through as itself — the two terminal-negative states
  // are different outcomes and must never be worded as each other. (The board
  // only projects active orders today, so this is a correctness guard.)
  const statusMap: Record<string, Delivery['status']> = {
    pending: 'pending',
    assigned: 'assigned',
    picked_up: 'picked_up',
    in_transit: 'in_transit',
    delivered: 'delivered',
    failed: 'failed',
    cancelled: 'cancelled',
  };
  const created = o.created_at ? new Date(o.created_at) : new Date();
  // Pickup coords from the dedicated columns; dropoff from the dedicated columns
  // first (post-geocoding fix), then the stops JSON as a fallback for older rows.
  const pickupLat = o.pickup?.lat ?? null;
  const pickupLng = o.pickup?.lng ?? null;
  const dropoffLat = o.dropoff?.lat ?? o.stops?.[0]?.lat ?? null;
  const dropoffLng = o.dropoff?.lng ?? o.stops?.[0]?.lng ?? null;
  const dropoffAddress = o.dropoff?.address ?? o.customer?.address ?? o.stops?.[0]?.address ?? '';

  // Only build the driver block when the API actually returns one. The card
  // and the detail panel both branch on `driver === null` to suppress the
  // empty avatar placeholder.
  const driver = o.driver?.id != null
    ? {
        id: String(o.driver.id),
        name: o.driver.name ?? '',
        phone: '',
        vehicle: '',
        photo: '',
      }
    : null;

  // Full geocoded stop list so the dispatch map can render one numbered
  // pin per stop on a batched order — matching the card's multi-stop
  // distance/ETA totals from apiOrderToRouteEtaOrder below.
  const stops = (o.stops ?? [])
    .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
    .map((s) => ({
      lat: s.lat as number,
      lng: s.lng as number,
      name: s.full_name ?? undefined,
      address: s.address,
    }));

  return {
    id: `api-${o.id}`,
    orderId: normalizeOrderNumber(o.order_number) || String(o.id),
    proofRequired: (o.stops ?? []).some((s) => Boolean(s.proof_required)),
    driver,
    // Creation stamp for the shared elapsed-time chip. Kept separate from
    // `pickup.time`, which advances to the picked-up instant mid-run.
    createdAt: o.created_at ?? null,
    pickup: {
      address: o.pickup?.address ?? '',
      // Keep `null`-ish data as 0 in the shape (the type requires `number`)
      // but downstream code branches on `> 0` rather than truthy so the
      // distinction between "unknown" and "literal 0,0" is preserved.
      lat: typeof pickupLat === 'number' ? pickupLat : 0,
      lng: typeof pickupLng === 'number' ? pickupLng : 0,
      time: created,
    },
    dropoff: {
      address: dropoffAddress,
      lat: typeof dropoffLat === 'number' ? dropoffLat : 0,
      lng: typeof dropoffLng === 'number' ? dropoffLng : 0,
      // Real timestamps only — delivered orders carry the actual arrival
      // instant, scheduled orders their slot. For an active on-demand order
      // this stays at created; the board overwrites it with the live
      // route ETA (useOrderRouteEta enrichment in useDeliveryResolvers).
      // The old `created + 30 min` fabrication is gone — cards must never
      // show an invented ETA.
      estimatedTime: o.delivered_at
        ? new Date(o.delivered_at)
        : o.scheduled_at ? new Date(o.scheduled_at) : created,
    },
    stops: stops.length > 1 ? stops : undefined,
    status: statusMap[o.status] ?? 'pending',
    scheduledAt: o.scheduled_at ?? null,
    // Filled by the useOrderRouteEta enrichment; 0 = not yet known, and
    // every consumer (cards, panel, filters, CSV) treats <= 0 as unknown.
    distance: 0,
    duration: 0,
    trackingUrl: buildTrackingUrl(o.tracking_token),
  };
}

/**
 * Minimal projection for the shared per-order distance/ETA hook
 * (`useOrderRouteEta`) — the same hook the merchant Orders table uses, so
 * the board's numbers can never disagree with the table for the same
 * order. Keyed by the projected `api-<id>` so `routeInfo[delivery.id]`
 * lookups are direct. Uses the order's FULL stop list (not the collapsed
 * single dropoff) to match the table's multi-stop totals.
 */
export function apiOrderToRouteEtaOrder(o: ApiOrder): RouteEtaOrder {
  return {
    id: `api-${o.id}`,
    status: o.status,
    // Middle anchor for the pre-pickup route: prefer the order's warehouse
    // (what the live tracking map anchors Driver → Warehouse → Customer on), so
    // the board's compact distance routes through the store — not straight to
    // the customer, which read ~the warehouse detour short of the map total.
    warehouse: o.warehouse && isUsableCoordinate(o.warehouse.lat, o.warehouse.lng)
      ? { lat: o.warehouse.lat, lng: o.warehouse.lng }
      : null,
    pickup: o.pickup ? { lat: o.pickup.lat, lng: o.pickup.lng } : null,
    dropoff: o.dropoff ? { lat: o.dropoff.lat, lng: o.dropoff.lng } : null,
    stops: (o.stops ?? []).map((s) => ({ lat: s.lat, lng: s.lng })),
    driver: o.driver?.id != null ? { id: String(o.driver.id) } : null,
  };
}

/**
 * Resolve a Delivery row back to its backend order primary key.
 * Projected API rows carry `id` as `api-<id>`; legacy/mock rows fall back to
 * the digits of the human order number. Returns null when neither yields a
 * usable id (mock-only rows with no server record) so callers can skip the
 * API call and stay local-only.
 */
export function resolveDeliveryOrderId(delivery: Delivery): number | null {
  if (delivery.id.startsWith('api-')) {
    const n = Number(delivery.id.slice(4));
    return Number.isFinite(n) ? n : null;
  }
  const n = Number(delivery.orderId.replace(/\D/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export const csvEscape = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// ETA cell for the CSV — mirrors the card's headerTimeLabel precedence so the
// column never fabricates a clock: a delivered order exports its real delivered
// time, a scheduled order its slot, an active order its measured ETA (only when
// duration > 0, i.e. a route actually resolved), and a failed / unmeasurable
// order exports blank instead of the order's creation timestamp.
const csvEtaCell = (d: Delivery): string => {
  if (d.status === 'delivered') return d.dropoff?.estimatedTime ? formatTime(d.dropoff.estimatedTime) : '';
  if (d.status === 'failed') return '';
  if (d.scheduledAt) return formatTime(new Date(d.scheduledAt));
  return d.duration > 0 && d.dropoff?.estimatedTime ? formatTime(d.dropoff.estimatedTime) : '';
};

export const exportDeliveriesToCsv = (rows: Delivery[]) => {
  if (rows.length === 0) return;
  const header = ['Delivery ID', 'Order ID', 'Driver', 'Vehicle', 'Pickup', 'Dropoff', 'Distance (km)', 'Status', 'ETA'];
  const lines = [header.map(csvEscape).join(',')];
  rows.forEach(d => {
    lines.push([
      d.id,
      d.orderId,
      d.driver?.name,
      d.driver?.vehicle,
      d.pickup?.address,
      d.dropoff?.address,
      d.distance,
      d.status,
      csvEtaCell(d),
    ].map(csvEscape).join(','));
  });
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `deliveries-${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
