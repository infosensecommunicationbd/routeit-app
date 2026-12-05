export type OrderStatus = 'draft' | 'pending' | 'assigned' | 'picked_up' | 'in_transit' | 'delivered' | 'failed' | 'cancelled';
// Legacy seed keys + free-form. Merchants can rename / add types from
// Settings → Delivery rates so the runtime value can be anything; the
// `(string & {})` branch keeps autocomplete on the seed keys without
// blocking custom ones at the type level.
export type DeliveryType = 'standard' | 'express' | 'scheduled' | 'food' | 'grocery' | 'parcel' | 'documents' | (string & {});
export type PaymentMethod = 'cash' | 'card' | 'online' | 'other' | 'wallet';
export type OrderPriority = 'normal' | 'high' | 'urgent';
export type OrderSource = 'web' | 'api' | 'csv' | 'phone' | 'integration' | 'customer';

export interface OrderItem {
  name: string;
  quantity: number;
  price: number;
  /** Free-form merchant-attached description shown beneath the item name
   *  in the detail modal. Optional for legacy rows. */
  description?: string | null;
  /** Resolved image URL (absolute or `/storage/...`) — rendered as a
   *  thumbnail in the detail modal. Optional. */
  image?: string | null;
  /** Catalog linkage snapshotted at order creation (present only for items
   *  picked from inventory — free-text / CSV lines carry none). `productId`
   *  makes the detail-modal row clickable through to the product's inventory
   *  entry. */
  productId?: number | null;
  productVariantId?: number | null;
  sku?: string | null;
}

export interface DeliveryWindow {
  from: Date;
  to: Date;
}

export interface ProofOfDelivery {
  photos: string[];
  signature: string;
  recipientName: string;
  deliveredAt: Date;
  notes: string;
  scanLocation?: { lat: number; lng: number };
  distanceFromDropoff?: number;
  locationMatch?: 'within_range' | 'outside_range_warning' | 'outside_range_exception' | 'location_denied' | 'location_unavailable';
  driverName?: string;
  driverId?: number;
}

export interface TimelineEvent {
  id: string;
  action: string;
  actor: string;
  timestamp: Date;
  type: 'status' | 'edit' | 'note' | 'assignment' | 'scan';
}

export interface AvailableDriver {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  activeOrders: number;
  rating: number;
  onTimeRate: number;
  status: 'online' | 'available' | 'busy' | 'idle' | 'offline';
  distance: string;
  avatar?: string;
  /** Real GPS coords reported by the driver app — null when the driver has
   *  never reported a position. */
  currentLat?: number | null;
  currentLng?: number | null;
  /** Driver's home / base address recorded when the merchant added them.
   *  Used as a fallback location for the map pin when no live GPS is
   *  available, so the merchant can still see roughly where the driver is
   *  expected to be operating from. */
  defaultAddress?: string | null;
  defaultLat?: number | null;
  defaultLng?: number | null;
  /** Unresolved support tickets attached to the driver — surfaces in the
   *  Tickets filter on the reassign modal. */
  openTickets?: number;
  /** ISO timestamp of the driver's last reported activity. Powers the
   *  Inactivity filter on the reassign modal. */
  lastActiveAt?: string | null;
}

export interface Recipient {
  name: string;
  phone: string;
}

export interface ParcelDimensions {
  weight: number;
  length: number;
  width: number;
  height: number;
  /** Optional package metadata that travels alongside the basic dims.
   *  All optional so legacy rows that pre-date these columns keep
   *  rendering — the detail modal hides any field that's null/empty. */
  volume?: number | null;
  packageType?: string | null;
  handling?: string[] | null;
}

export interface OrderPickup {
  address: string | null;
  lat: number | null;
  lng: number | null;
  notes: string | null;
}

export interface OrderStop {
  fullName: string | null;
  phone: string | null;
  email: string | null;
  address: string;
  lat: number | null;
  lng: number | null;
  notes: string | null;
  dropoffType: string | null;
  proofRequired: boolean;
  scheduledAt: string | null;
}

export interface DummyOrder {
  id: string;
  orderNumber: string;
  /** Unread driver dispatch messages waiting on this order (#49) —
   *  populated from the list payload; the Orders column badges it so a
   *  merchant can spot waiting driver texts without opening the order. */
  driverUnreadMessages?: number;
  customer: {
    /** Linked customer record id (string) — absent for walk-in / unsaved
     *  orders. Drives whether the detail modal's customer card is a
     *  clickable link to the customer profile. */
    id?: string | number;
    name: string;
    email: string;
    phone: string;
    address: string;
    avatar?: string;
    /** Customer reputation rating (0–5, one decimal). Null for a walk-in /
     *  guest order with no linked customer record. Rendered as an amber star
     *  chip beside the customer name, mirroring the driver rating. */
    rating?: number | null;
  };
  /** Reputation ratings left FOR this order's customer, split by rater.
   *  Only populated on the single-order detail payload; null on list rows.
   *  `merchant_rating` gates the merchant rate-customer form vs. a read-only
   *  score. */
  customerRatings?: {
    merchant_rating: { id: number; rating: number; comment: string | null; created_at: string | null } | null;
    driver_rating: { id: number; rating: number; comment: string | null; created_at: string | null } | null;
  } | null;
  /** Numeric linked-customer id (mirrors `customer.id`) — present only when
   *  the order has a saved customer. Gates the merchant rate-customer flow. */
  customerId?: number | null;
  recipient: Recipient | null;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  /** Snapshot of how the delivery fee was composed at creation time —
   *  base + distance + zone + surcharge lines. Older rows that
   *  pre-date this column return undefined; UI falls back to a single
   *  "Delivery fee" line when missing. */
  deliveryFeeBreakdown?: Array<{ label: string; amount: number }>;
  /** Coupon discount applied at creation (dollars) + its code. Rendered
   *  as a separate receipt row — total = subtotal + deliveryFee − discount. */
  discountAmount?: number | null;
  discountCode?: string | null;
  total: number;
  status: OrderStatus;
  deliveryType: DeliveryType;
  /** How the order is fulfilled — `takeaway` (driver delivers) or
   *  `store_pickup` (customer collects at the store). Editable while the
   *  order is pending. Undefined on legacy rows the backend hasn't tagged. */
  fulfillmentType?: 'takeaway' | 'store_pickup';
  paymentMethod: PaymentMethod;
  paymentDetails: string | null;
  priority: OrderPriority;
  tags: string[];
  /** Fulfilling branch (warehouse) name — null for orders not tied to a
   *  branch. Shown as a sub-line so the merchant can tell branches apart
   *  in the all-branches view. */
  branchName?: string | null;
  driver: {
    id: string;
    name: string;
    avatar?: string;
    /** Presence carried on the order payload — fallback when the driver is
     *  outside the fetched assignable roster. Roster vocabulary (idle is
     *  already collapsed to available by the mapper). */
    status?: 'online' | 'available' | 'busy' | 'idle' | 'offline';
    rating?: number | null;
  } | null;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
  /** Soft-delete timestamp. Set when the order is archived; null
   *  for active orders. Used by the Archived view to render an inline
   *  "Archived on …" subtitle under the order number. */
  deletedAt?: Date | null;
  deliveryTime: Date | null;
  scheduledDate: string | null;
  timeline: TimelineEvent[];
  cancelReason: string | null;
  /** Who cancelled the order (backend `cancelled_by`); null on legacy rows. */
  cancelledBy?: 'customer' | 'merchant' | 'driver' | null;
  /** Real cancellation instant (backend `cancelled_at`); null on legacy
   *  rows cancelled before the column existed. */
  cancelledAt?: Date | null;
  failureReason: string | null;
  failureNotes: string | null;
  attemptCount: number;
  parcel: ParcelDimensions | null;
  pod: ProofOfDelivery | null;
  trackingUrl: string;
  /** Raw 48-char tracking token from the API. Kept alongside `trackingUrl`
   *  so consumers can rebuild the URL on the fly (e.g. for a different
   *  origin) without re-querying. Empty string when the token isn't
   *  available yet — typically a pre-confirm CSV draft. */
  trackingToken: string;
  deliveryWindow: DeliveryWindow | null;
  estimatedDelivery: Date | null;
  slaBreached: boolean;
  source: OrderSource;
  /** Raw order_origin string from the backend before it's collapsed into
   *  the `source` enum. Preserves customer:<service> suffixes so the
   *  detail modal can surface the service the customer picked. */
  rawOrderOrigin?: string | null;
  /** Cash-on-delivery amount (null when the order isn't COD or the
   *  collector amount wasn't set). Drives the COD badge on the table /
   *  card view and the COD line in the detail modal's order info grid. */
  codAmount?: number | null;
  /** External merchant reference (e.g. POS / marketplace order id).
   *  Distinct from `orderNumber` which is the tenant-internal sequential.
   *  Shown on the detail modal's order info grid when present. */
  refId?: string | null;
  /** Driver-facing instructions captured by the wizard. Distinct from
   *  the merchant-edited `notes` field, which is dispatcher-facing. */
  specialInstructions?: string | null;
  /** Ops-only routing notes — never reach the driver. */
  dispatchNotes?: string | null;
  /** Preferred vehicle the merchant pinned at order creation. */
  vehiclePreference?: string | null;
  /** Auto-dispatch strategy the order was created under (best_available,
   *  nearest_pickup, etc.). Surfaced in the detail modal so the merchant
   *  can audit which strategy chose the driver. */
  dispatchStrategy?: string | null;
  /** Boolean toggles the wizard captured (contactless / fragile /
   *  notify / return). Rendered as badges in the detail modal. */
  deliveryOptions?: {
    fragile?: boolean | null;
    contactless_dropoff?: boolean | null;
    notify_customer?: boolean | null;
    return_if_unavailable?: boolean | null;
  } | null;
  /** Lifetime order count for the linked customer (backend
   *  `customer.order_count` ← `customers.total_orders`). Null when unknown
   *  (walk-in / guest orders) — the New/Repeat chip hides rather than guess. */
  customerOrderCount: number | null;
  /** Geographic data carried straight from the wizard / API so the detail
   *  modal can render the same pickup → dropoff → driver map the merchant
   *  saw while creating the order. */
  pickup: OrderPickup | null;
  /** Pickup warehouse coords (the tenant_location the order is collected
   *  from). Distinct from the free-form `pickup`; when present it's the middle
   *  anchor of the compact distance/ETA route (useOrderRouteEta) so the figure
   *  routes Driver → warehouse → customer, matching the live tracking map. */
  warehouse?: { lat: number | null; lng: number | null } | null;
  dropoff: { address: string | null; lat: number | null; lng: number | null } | null;
  stops: OrderStop[];
  isMultiStop: boolean;
  /** Server-stamped proof-of-delivery photo URL once the driver has
   *  attached one. Null until the driver completes the proof-of-delivery
   *  flow on their app. Either an absolute external URL or a
   *  `/storage/...` path the modal resolves with `resolvePodPhotoUrl`. */
  podPhotoUrl?: string | null;
  /** ISO 8601 timestamp the driver marked the order delivered. */
  deliveredAtIso?: string | null;
  /** ISO 8601 timestamp the proof-of-delivery payload was attached. */
  podCompletedAtIso?: string | null;
  /** Delivery code the customer gives the driver — shown to staff so they can
   *  read it out to a customer who has lost it. Null once the order is finished. */
  deliveryCodeRequired?: boolean;
  deliveryCode?: string | null;
  deliveryCodeConfirmedAtIso?: string | null;
  /** The customer's review of this delivery (rating / comment / tags).
   *  Populated only on the order-detail fetch; null when unreviewed. */
  deliveryReview?: {
    id: number;
    rating: number;
    comment: string | null;
    tags: string[];
    customerName: string | null;
    createdAt: string | null;
  } | null;
  /* ── Lifecycle stamps ──
   * Real per-stage timestamps the backend records as the order moves
   * through its status flow (created → assigned → picked up → on the way
   * → delivered/terminal). They power the Time-tracking timeline in
   * OrderDetailModal so the merchant can see how long each phase took.
   * All optional + nullable so orders that never reached a phase don't
   * pretend they did. Legacy rows that pre-date the backend columns fall
   * back to `updatedAt` in apiOrderToDummy so the timeline still renders.
   */
  /** Set when a driver is assigned (pending → assigned). */
  assignedAt?: Date | null;
  /** Set when the driver marks pickup (assigned → picked up). */
  pickedUpAt?: Date | null;
  /** Set when the order goes en route to the customer (→ in transit). */
  inTransitAt?: Date | null;
  /** Set when the order reaches a terminal state (delivered / failed / cancelled). */
  completedAt?: Date | null;
}

export interface CSVPreviewRow {
  row: number;
  data: Record<string, string>;
  errors: string[];
}

export interface FilterState {
  status: string[];
  dateFrom: string;
  dateTo: string;
  deliveryType: string[];
  paymentMethod: string[];
  priority: string[];
  driver: string[];
  source: string[];
  tag: string[];
  sla: string[];
}
