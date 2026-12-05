/**
 * Canonical order / delivery status vocabulary — the single source of truth
 * for how a backend order status is WORDED and STEPPED across every surface
 * (merchant dashboard, customer portal, driver app, public tracking page).
 *
 * Why this module exists: each surface used to keep its own STATUS_CONFIG with
 * divergent wording for the same backend status ("In Transit" vs "Out for
 * delivery" vs "On the way"), so the same order read differently depending on
 * who was looking. This centralises the DISPLAY so a given order reads
 * identically everywhere. Raw lowercase keys remain the comparison values
 * (see the docs/DEVELOPMENT_RULES.md "enum vs display" rule) — only the label is unified here.
 *
 * Backend status set (orders.status): pending → assigned → picked_up →
 * in_transit → delivered, with `failed` / `cancelled` as terminal off-track
 * states. Mirrors the driver state machine in routeit-api.
 */

export type OrderStatus =
  | 'draft'
  | 'pending'
  | 'assigned'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'failed'
  | 'cancelled';

/** One display label per backend status — used for badges AND timeline steps
 *  on every surface. Sentence case + proper-noun rules per docs/DEVELOPMENT_RULES.md. */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  draft: 'Draft',
  pending: 'Pending',
  assigned: 'Driver assigned',
  picked_up: 'Picked up',
  in_transit: 'On the way',
  delivered: 'Delivered',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

/** Semantic colour tone per status. Surfaces map these to their own Tailwind
 *  classes (pill, dot, timeline node) so each keeps its palette while the
 *  meaning stays shared. */
export type StatusTone = 'neutral' | 'progress' | 'success' | 'danger';

export const ORDER_STATUS_TONE: Record<OrderStatus, StatusTone> = {
  draft: 'neutral',
  pending: 'neutral',
  assigned: 'progress',
  picked_up: 'progress',
  in_transit: 'progress',
  delivered: 'success',
  failed: 'danger',
  cancelled: 'danger',
};

/** The happy-path progress sequence used by every tracking timeline / stepper.
 *  `failed` and `cancelled` are terminal off-track states rendered separately
 *  (an X badge), so they are intentionally absent from this list. */
export const TRACKING_STEPS: ReadonlyArray<{ key: OrderStatus; label: string }> = [
  { key: 'pending', label: ORDER_STATUS_LABELS.pending },
  { key: 'assigned', label: ORDER_STATUS_LABELS.assigned },
  { key: 'picked_up', label: ORDER_STATUS_LABELS.picked_up },
  { key: 'in_transit', label: ORDER_STATUS_LABELS.in_transit },
  { key: 'delivered', label: ORDER_STATUS_LABELS.delivered },
];

const STEP_ORDER: OrderStatus[] = TRACKING_STEPS.map((s) => s.key);

const TERMINAL_STATUSES = new Set<OrderStatus>(['delivered', 'failed', 'cancelled']);

/** Index of a status within TRACKING_STEPS, or -1 for off-track / terminal
 *  (failed, cancelled) and unknown values. */
export function statusToStepIndex(status: string | null | undefined): number {
  if (!status) return -1;
  return STEP_ORDER.indexOf(status as OrderStatus);
}

/** True for delivered / failed / cancelled — the states where live polling
 *  stops and the timeline is finished. */
export function isTerminalStatus(status: string | null | undefined): boolean {
  return !!status && TERMINAL_STATUSES.has(status as OrderStatus);
}

/** Display label for any backend status string, with a humanised fallback for
 *  unexpected values (e.g. a future `returned`) so the UI never shows a raw
 *  snake_case token. */
export function orderStatusLabel(status: string | null | undefined): string {
  if (!status) return '';
  if (status in ORDER_STATUS_LABELS) return ORDER_STATUS_LABELS[status as OrderStatus];
  const s = status.replace(/[_-]+/g, ' ').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '';
}

/** Display overrides for store-pickup orders — no delivery leg exists, so
 *  driver-flavoured wording ("Driver assigned", "On the way") would describe
 *  a journey that never happens. The pickup lifecycle reuses the existing
 *  status tokens (display-only per the docs/DEVELOPMENT_RULES.md enum-vs-display rule):
 *
 *    pending    → "Preparing"         (order received, being prepared)
 *    picked_up  → "Ready for pickup"  (picked_up_at = when it became ready)
 *    delivered  → "Collected"         (delivered_at = when collected)
 *
 *  Note: the completed stage is "Collected", NOT "Picked up" — "Picked up" is
 *  the courier in-progress stage (violet) on a delivery order, so reusing it
 *  here would show two different-coloured pills under the same word. "Collected"
 *  keeps the completed store-pickup order its own green done-state.
 *
 *  `assigned` / `in_transit` never occur on a pickup order (no dispatch),
 *  but are mapped defensively to the nearest stage. */
const STORE_PICKUP_LABELS: Partial<Record<OrderStatus, string>> = {
  pending: 'Preparing',
  assigned: 'Preparing',
  picked_up: 'Ready for pickup',
  in_transit: 'Ready for pickup',
  delivered: 'Collected',
};

/** Like {@link orderStatusLabel}, but store-pickup aware: pass
 *  `{ storePickup: true }` for orders with `fulfillment_type ===
 *  'store_pickup'` and the delivery-flavoured labels are swapped for
 *  pickup wording. Every other status (and every delivered order) keeps
 *  the canonical label. */
export function orderStatusLabelFor(
  status: string | null | undefined,
  opts?: { storePickup?: boolean },
): string {
  if (opts?.storePickup && status && status in STORE_PICKUP_LABELS) {
    return STORE_PICKUP_LABELS[status as OrderStatus] as string;
  }
  return orderStatusLabel(status);
}

/** Heading for the photo taken when an order changes hands. A delivery has
 *  "Proof of delivery"; a store pickup was collected, not delivered, so the
 *  same photo is "Proof of collection" — matching its "Collected" status.
 *  One wording for every surface that shows the photo to the customer. */
export function proofOfHandoverLabel(opts?: { storePickup?: boolean }): string {
  return opts?.storePickup ? 'Proof of collection' : 'Proof of delivery';
}

/** Happy-path stepper for store-pickup orders — no driver leg, so the
 *  lifecycle is Preparing → Ready for pickup → Picked up. Same shape as
 *  {@link TRACKING_STEPS} so steppers can swap the array in. Keys are the
 *  real backend tokens each stage maps to. */
export const STORE_PICKUP_TRACKING_STEPS: ReadonlyArray<{ key: OrderStatus; label: string }> = [
  { key: 'pending', label: STORE_PICKUP_LABELS.pending as string },
  { key: 'picked_up', label: STORE_PICKUP_LABELS.picked_up as string },
  { key: 'delivered', label: STORE_PICKUP_LABELS.delivered as string },
];

/** Index of a status within {@link STORE_PICKUP_TRACKING_STEPS}, or -1 for
 *  off-track (failed / cancelled / draft) values. The defensive driver-stage
 *  tokens collapse onto their nearest pickup stage, mirroring
 *  STORE_PICKUP_LABELS. */
export function storePickupStepIndex(status: string | null | undefined): number {
  switch (status) {
    case 'pending':
    case 'assigned':
      return 0;
    case 'picked_up':
    case 'in_transit':
      return 1;
    case 'delivered':
      return 2;
    default:
      return -1;
  }
}

/** Semantic tone for any backend status string (unknown → neutral). */
export function orderStatusTone(status: string | null | undefined): StatusTone {
  if (status && status in ORDER_STATUS_TONE) return ORDER_STATUS_TONE[status as OrderStatus];
  return 'neutral';
}

/** Per-status badge colour classes — the canonical palette shared by every
 *  status pill / dot across the app (merchant, customer, driver, public
 *  tracker). Each status owns a distinct hue so two different statuses never
 *  read as the same colour. Includes `dark:` variants so the pill works on
 *  both themes. `text`/`bg` are the pill classes, `dot` is the leading dot. */
export interface OrderStatusBadgeClasses {
  text: string;
  bg: string;
  dot: string;
}

export const ORDER_STATUS_BADGE: Record<OrderStatus, OrderStatusBadgeClasses> = {
  draft:      { text: 'text-slate-600 dark:text-slate-300',     bg: 'bg-slate-100 border-slate-200 dark:bg-slate-500/20',     dot: 'bg-slate-400' },
  pending:    { text: 'text-orange-700 dark:text-orange-200',   bg: 'bg-orange-50 border-orange-200 dark:bg-orange-500/20',   dot: 'bg-orange-500' },
  assigned:   { text: 'text-amber-700 dark:text-amber-200',     bg: 'bg-amber-50 border-amber-200 dark:bg-amber-500/20',      dot: 'bg-amber-500' },
  picked_up:  { text: 'text-violet-700 dark:text-violet-200',   bg: 'bg-violet-50 border-violet-200 dark:bg-violet-500/20',   dot: 'bg-violet-500' },
  in_transit: { text: 'text-blue-700 dark:text-blue-200',       bg: 'bg-blue-50 border-blue-200 dark:bg-blue-500/20',         dot: 'bg-blue-500' },
  delivered:  { text: 'text-emerald-700 dark:text-emerald-200', bg: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-500/20', dot: 'bg-emerald-500' },
  failed:     { text: 'text-rose-700 dark:text-rose-200',       bg: 'bg-rose-50 border-rose-200 dark:bg-rose-500/20',         dot: 'bg-rose-500' },
  cancelled:  { text: 'text-red-700 dark:text-red-200',         bg: 'bg-red-50 border-red-200 dark:bg-red-500/20',            dot: 'bg-red-500' },
};

const NEUTRAL_BADGE: OrderStatusBadgeClasses = {
  text: 'text-gray-700 dark:text-gray-200',
  bg: 'bg-gray-100 border-gray-200 dark:bg-gray-500/25',
  dot: 'bg-gray-400',
};

/** Badge colour classes for any backend status string (unknown → neutral
 *  gray) so callers never have to guard against an unexpected value. */
export function orderStatusBadge(status: string | null | undefined): OrderStatusBadgeClasses {
  if (status && status in ORDER_STATUS_BADGE) return ORDER_STATUS_BADGE[status as OrderStatus];
  return NEUTRAL_BADGE;
}

/** Statuses an order can be archived from — the client-side mirror of the
 *  backend rule in `OrderService::archive`.
 *
 *  Archiving is deliberately restricted to finished work: a live order
 *  vanishing from the customer's and driver's lists mid-delivery is
 *  indistinguishable from a scam, so the merchant must cancel first (a
 *  cancellation stays visible to every party). Drafts stay archivable because
 *  with hard-delete removed that is the only way to discard one, and no other
 *  party ever saw it. */
export const ARCHIVABLE_ORDER_STATUSES: readonly OrderStatus[] = [
  'delivered',
  'cancelled',
  'failed',
  'draft',
];

/** Whether the Archive action applies to this order. Every surface that offers
 *  archiving asks this, so the button is absent rather than present-and-broken:
 *  offering it on a live order only produced a 409 from the API. */
export function canArchiveOrder(status: string | null | undefined): boolean {
  return !!status && (ARCHIVABLE_ORDER_STATUSES as readonly string[]).includes(status);
}

/** Statuses where the order's content is frozen because a driver is already
 *  carrying the parcel — the client-side mirror of the backend guard in
 *  `OrderService::assertOrderContentIsEditable`.
 *
 *  `failed` is deliberately absent: fixing what caused the failure (usually a
 *  bad dropoff address) and reattempting is a normal flow, so a failed order
 *  must stay editable. */
const CONTENT_LOCKED_STATUSES = new Set<OrderStatus>(['picked_up', 'in_transit', 'delivered']);

/** Whether the merchant may still change an order's items, addresses, charges
 *  and package details.
 *
 *  Notes, dispatch notes and tags are NOT covered — those stay editable through
 *  the detail modal for the whole life of the order, because they're the live
 *  instruction channel to the driver and change nothing about what was
 *  collected or charged. */
export function canEditOrderContent(status: string | null | undefined): boolean {
  if (!status) return false;
  if (status === 'cancelled') return false;
  return !CONTENT_LOCKED_STATUSES.has(status as OrderStatus);
}

/** Why the Edit action is unavailable, for a tooltip / inline explanation. */
export function orderContentLockReason(status: string | null | undefined): string | null {
  if (canEditOrderContent(status)) return null;
  if (status === 'cancelled') return 'Cancelled orders can no longer be edited.';
  if (status === 'delivered') return 'Delivered orders can no longer be edited.';
  return 'This order has been picked up — its items, addresses and charges are locked. Cancel it if the delivery needs to change.';
}
