import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import { notifyWalletChanged } from './wallet';

// ----- Types -----

export interface OrderCustomer {
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  avatar_url?: string | null;
  /** Customer reputation rating (0–5, one decimal). Defaults to 5.0 for a
   *  real customer; null for a walk-in / guest order with no linked record. */
  rating?: number | null;
  /** Lifetime order count for the linked customer (denormalized
   *  `customers.total_orders`). Drives the "New / Repeat customer" chip on
   *  the order detail. Null for walk-in / guest orders with no linked record. */
  order_count?: number | null;
}

/** A single reputation rating left FOR a customer. Surfaced on the merchant
 *  order-detail payload (`customer_ratings`) so the modal can show whether the
 *  merchant / driver has already rated this order's customer. */
export interface OrderCustomerRating {
  id: number;
  rating: number;
  comment: string | null;
  created_at: string | null;
}

export interface OrderItem {
  id?: number;
  name: string;
  quantity: number;
  price: number;
  description?: string;
  /** Optional product photo. Stored as a data URL on create; backends that
   *  persist it should return a CDN URL on subsequent reads. */
  image?: string | null;
  /** Catalog linkage — populated only for lines added from the inventory
   *  picker. Lets the edit wizard render them as read-only product rows
   *  instead of editable free-text items. Null/undefined for custom lines. */
  product_id?: number | null;
  product_variant_id?: number | null;
  sku?: string | null;
  /** What the catalog charged for this variant when the line was last saved.
   *  Equal to `price` means the merchant never overrode it; different means the
   *  price on the line was set deliberately. Null on free-text lines and on
   *  rows written before this was recorded. */
  catalog_price?: number | null;
  /** What the catalog charges NOW. Sent for DRAFT orders only — a live order is
   *  a record of what was actually charged and never re-prices. */
  current_catalog_price?: number | null;
}

export interface CreateOrderItem {
  name: string;
  quantity: number;
  price: number;
  description?: string;
  /** Optional product photo as a data URL (base64). Omitted when the
   *  merchant doesn't attach one. */
  image?: string;
  /** Catalog linkage forwarded when the merchant added the line via the
   *  inventory picker. Omitted for free-text custom items. */
  product_id?: number;
  product_variant_id?: number;
  sku?: string;
}

export interface OrderDropoff {
  full_name?: string;
  phone?: string;
  email?: string;
  address: string;
  lat?: number;
  lng?: number;
  notes?: string;
  dropoff_type?: 'customer' | 'reception' | 'safe_drop' | 'call_before_arrival';
  proof_required?: boolean;
  scheduled_at?: string;
}

export interface CreateOrderDeliveryOptions {
  fragile?: boolean;
  contactless_dropoff?: boolean;
  notify_customer?: boolean;
  return_if_unavailable?: boolean;
}

export interface OrderDriver {
  id: number | string | null;
  name: string | null;
  /** Driver profile photo — `/storage/...` relative path (or absolute URL),
   *  resolved at render with `resolveDriverAvatarUrl`. Emitted straight off
   *  the driver row so order surfaces don't depend on the roster fetch. */
  avatar_url?: string | null;
  /** Live presence (`online | available | busy | idle | offline`). */
  status?: string | null;
  rating?: number | null;
  assignment_status?: string | null;
  offered_at?: string | null;
  expires_at?: string | null;
}

/** Who placed the order (backend OrderActor). */
/**
 * The delivery-code block of an order payload. Only the customer's own order
 * endpoints and the merchant's carry it — never the driver's or the public
 * tracking page, because the driver has to be TOLD the code at the door.
 */
export interface OrderDeliveryCodeFields {
  /** The store asks for a code on this order. */
  delivery_code_required?: boolean;
  /** The six digits while the order is on its way; null once it is finished. */
  delivery_code?: string | null;
  /** When the driver entered the right code (ISO 8601). */
  delivery_code_confirmed_at?: string | null;
}

export type OrderCreatedByType = 'merchant' | 'customer';
/** Who assigned the driver: a merchant team member, the auto-dispatch engine,
 *  or the driver themselves accepting / claiming an offer. */
export type OrderAssignedByType = 'merchant' | 'auto_dispatch' | 'driver';
/** Who marked the order delivered or failed. */
export type OrderCompletedByType = 'merchant' | 'driver';

export interface Order extends OrderDeliveryCodeFields {
  id: number;
  order_number: string;
  /** Unread driver dispatch messages on this order (list payload, #49). */
  driver_unread_messages?: number;
  ref_id?: string | null;
  /** Linked customer record id, or null for walk-in / unsaved orders. Lets
   *  the edit wizard re-highlight the matching customer card. */
  customer_id?: number | null;
  customer: OrderCustomer;
  items: OrderItem[];
  total: number;
  /** Delivery charge persisted at order creation (default per-type, may
   *  be overridden by the merchant). `total` is items subtotal +
   *  delivery_fee. */
  delivery_fee: number;
  /** Snapshot of how the delivery fee was composed at creation time —
   *  base rate, distance, zone, and surcharge lines. Receipts render
   *  this verbatim so a fee change later doesn't rewrite history. */
  delivery_fee_breakdown?: Array<{ label: string; amount: number }>;
  /** Coupon discount applied to this order (dollars), or null/absent when
   *  no coupon was used. Kept out of `delivery_fee_breakdown` so the
   *  breakdown always sums to `delivery_fee`; receipts render this pair
   *  as its own discount row. `total` is subtotal + fee − discount. */
  discount_amount?: number | null;
  /** The coupon code behind `discount_amount` (canonical casing). */
  discount_code?: string | null;
  status: 'draft' | 'pending' | 'assigned' | 'picked_up' | 'in_transit' | 'delivered' | 'cancelled' | 'failed';
  assignment_status?: 'pending' | 'offered' | 'accepted' | 'declined' | 'expired' | null;
  priority?: 'normal' | 'high' | 'urgent' | null;
  tags?: string[];
  payment_method: 'cash' | 'card' | 'online' | 'other' | 'wallet';
  payment_details?: string | null;
  /** Money refunded on this order (approved + refunded refunds), in cents.
   *  Revenue nets it — see utils/orderRevenue.ts. */
  refunded_total_cents?: number;
  delivery_type: 'standard' | 'express' | 'scheduled' | 'food' | 'grocery' | 'parcel' | 'documents';
  /** How the order is fulfilled — `takeaway` (driver delivers to the
   *  customer) or `store_pickup` (customer collects at the store). Editable
   *  while the order is pending via `updateOrderFulfillment`. */
  fulfillment_type?: 'takeaway' | 'store_pickup' | null;
  vehicle_preference?: string | null;
  dispatch_strategy?: string | null;
  order_origin?: string | null;
  pickup?: {
    address?: string | null;
    lat?: number | null;
    lng?: number | null;
    notes?: string | null;
  };
  /** Pickup warehouse for this order — distinct from `pickup` (which is a
   *  free-form address). When present, the merchant Live Tracking map
   *  uses these coordinates as the explicit middle anchor of the two-leg
   *  route Driver→Warehouse→Customer. Null on legacy orders that were
   *  not tagged with a tenant_locations row. */
  warehouse?: {
    id: number;
    name: string | null;
    address: string | null;
    lat: number | null;
    lng: number | null;
  } | null;
  dropoff?: {
    address?: string | null;
    lat?: number | null;
    lng?: number | null;
  };
  stops?: OrderDropoff[];
  is_multi_stop?: boolean;
  cod_amount?: number | null;
  /** Structured package details captured at order creation: weight,
   *  dimensions, type, and handling flags. Null on legacy orders
   *  or when the merchant skipped the section. */
  package_details?: {
    weight_kg?: number | null;
    length_cm?: number | null;
    width_cm?: number | null;
    height_cm?: number | null;
    volume_l?: number | null;
    package_type?: string | null;
    handling?: string[] | null;
  } | null;
  delivery_options?: CreateOrderDeliveryOptions | null;
  special_instructions?: string | null;
  dispatch_notes?: string | null;
  notes: string | null;
  driver: OrderDriver | null;
  scheduled_at?: string | null;
  delivery_time: string | null;
  /** Proof-of-delivery photo URL — populated once the driver has
   *  attached a photo via the proof-of-delivery flow. Either an
   *  absolute external URL or a `/storage/...` relative path the
   *  frontend resolves with `resolvePodPhotoUrl`. */
  pod_photo_url?: string | null;
  /** Per-stage lifecycle timestamps (ISO 8601) powering the Time-tracking
   *  timeline: created → assigned → picked up → on the way → delivered.
   *  Nullable — a stage the order never reached returns null. */
  assigned_at?: string | null;
  picked_up_at?: string | null;
  in_transit_at?: string | null;
  /** ISO 8601 timestamp when the driver marked the order delivered. */
  delivered_at?: string | null;
  /** ISO 8601 timestamp when the proof-of-delivery payload was attached. */
  pod_completed_at?: string | null;
  /** The customer's review of THIS delivery (rating / comment / tags).
   *  Only populated on the single-order detail payload (order-show); null on
   *  the list, on unreviewed orders, and while the order is still in flight. */
  delivery_review?: {
    id: number;
    rating: number;
    comment: string | null;
    tags: string[];
    customer_name: string | null;
    created_at: string | null;
  } | null;
  /** Reputation ratings left FOR this order's customer, split by who left
   *  them. Only populated on the single-order detail payload; null on list
   *  rows. `merchant_rating` is this merchant's own rating (used to gate the
   *  rate-customer form vs. a read-only score). */
  customer_ratings?: {
    merchant_rating: OrderCustomerRating | null;
    driver_rating: OrderCustomerRating | null;
  } | null;
  /** 48-char signed token resolved by the public tracking endpoint
   *  (`/track/:token`). Null on legacy orders predating the tokenizer
   *  rollout. */
  tracking_token?: string | null;
  /** Reason + notes captured when an order is marked failed (failed-delivery
   *  dialog). Null unless the order failed. Parallel to the cancellation
   *  columns so the ops view / receipt can show why an attempt failed. */
  failure_reason?: string | null;
  failure_notes?: string | null;
  /** ISO 8601 terminal timestamps — when the order was marked failed /
   *  cancelled. Drive the terminal step of the Time-tracking timeline. */
  failed_at?: string | null;
  cancelled_at?: string | null;
  /** Cancellation actor + reason (parallel to the customer payload) so the
   *  merchant detail can say WHO cancelled and why. Null on legacy rows. */
  cancelled_by?: 'customer' | 'merchant' | 'driver' | null;
  /** Display-name snapshot of whoever cancelled (team member / customer /
   *  driver). Null on legacy rows. */
  cancelled_by_name?: string | null;
  cancellation_reason?: string | null;
  /** Event attribution — WHO created, assigned and completed (delivered or
   *  failed) the order, stamped server-side at every write site. `*_name` is a
   *  display-name snapshot (null for auto-dispatch). All null on legacy rows
   *  that predate the columns; the "Recent events" rail then stays neutral. */
  created_by_type?: OrderCreatedByType | null;
  created_by_name?: string | null;
  assigned_by_type?: OrderAssignedByType | null;
  assigned_by_name?: string | null;
  completed_by_type?: OrderCompletedByType | null;
  completed_by_name?: string | null;
  created_at: string;
  updated_at: string;
  /** Set when the order has been soft-deleted (moved to trash). Null
   *  for active orders. Surfaced inline on the trash view. */
  deleted_at?: string | null;
}

/** Operational toggles the customer ticked at checkout. */
export interface CustomerDeliveryOptionFlags {
  fragile?: boolean;
  contactless_dropoff?: boolean;
  notify_customer?: boolean;
  return_if_unavailable?: boolean;
}

/** Wire shape of `delivery_options`. The backend serializes the JSON column
 *  as-is (`CustomerOrderController::formatPublicOrder`) and the detail path
 *  substitutes `[]` for a NULL column (`show()`), so what arrives is NOT
 *  always an object — an empty JSON array encodes as `[]`. The array
 *  constituent is intersected with the flag shape so `Array.isArray(...)`
 *  narrowing is available without breaking existing `opts.fragile` reads.
 *  Read it through {@link normalizeDeliveryOptions} rather than indexing it. */
export type CustomerDeliveryOptionsWire =
  | CustomerDeliveryOptionFlags
  | (unknown[] & CustomerDeliveryOptionFlags)
  | null;

/** Coerce the `delivery_options` wire value into a plain flag map. Returns an
 *  empty map for the `[]` / null / non-object cases so callers never index an
 *  array. Never invents a flag — absent stays absent. */
export function normalizeDeliveryOptions(raw: CustomerDeliveryOptionsWire | undefined): Record<string, boolean> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).map(([key, value]) => [key, Boolean(value)]),
  );
}

/**
 * What a saved draft holds beyond the fields every customer order payload
 * carries — the parts of the create-order wizard that are otherwise not read
 * back (the catalog linkage of each line, the branch, the saved card, the
 * wizard's own service id). Together with the order's stops, schedule,
 * package details and payment fields it is enough to reopen the wizard on the
 * draft exactly as it was saved.
 */
export interface CustomerOrderDraftInfo {
  items: Array<{
    name: string;
    quantity: number;
    price: number;
    product_id: number | null;
    product_variant_id: number | null;
    sku: string | null;
  }>;
  /** Branch the draft was routed to. */
  pickup_location_id: number | null;
  /** Saved card chosen for the order, when one was. */
  payment_method_id: number | null;
  /** The wizard's service id ('package', 'food', …). */
  service_type: string | null;
  /** The customer's own description text — the internal store-pickup marker
   *  is already stripped. */
  description: string | null;
  /** False on a delivery draft saved without an address: it cannot be placed
   *  until one is added. */
  has_delivery_address: boolean;
}

export interface CustomerOrder extends OrderDeliveryCodeFields {
  id: number;
  order_number: string;
  ref_id?: string | null;
  status: Order['status'];
  /** Present on a draft (`status === 'draft'`), null on every placed order,
   *  absent on payloads that predate draft editing. */
  draft?: CustomerOrderDraftInfo | null;
  assignment_status?: Order['assignment_status'];
  total: number;
  /** Delivery charge (set at creation, persisted on the order). */
  delivery_fee: number;
  /** Snapshot of how the delivery fee was composed at creation time. */
  delivery_fee_breakdown?: Array<{ label: string; amount: number }>;
  /** Coupon discount applied at creation (dollars) + its code. Rendered
   *  as a separate receipt row; never part of the fee breakdown. */
  discount_amount?: number | null;
  discount_code?: string | null;
  /** Items subtotal — `total - delivery_fee + discount`. Returned by the
   *  backend for convenience so the storefront doesn't have to recompute. */
  subtotal: number;
  payment_method: Order['payment_method'];
  /** Free-text detail the customer typed alongside an "other" payment method
   *  (e.g. the wallet / transfer they used). Emitted on every customer order
   *  payload; null whenever nothing was entered. */
  payment_details?: string | null;
  delivery_type: Order['delivery_type'];
  /** How the order is fulfilled — 'store_pickup' (customer collects at the
   *  store, no delivery leg / driver) vs 'takeaway' (delivered). Optional:
   *  null / absent on legacy rows means takeaway. */
  fulfillment_type?: 'takeaway' | 'store_pickup' | null;
  priority: Order['priority'];
  items: OrderItem[];
  /** Privacy-respecting driver subset surfaced to the customer.
   *  Beyond the basic id/name/avatar_url, the backend exposes vehicle +
   *  rating, and (only while the order is in flight: assigned, picked_up,
   *  in_transit) the driver's phone + email so the customer can reach
   *  them directly. Every extended field is optional because legacy
   *  payloads and pre-assignment rows won't carry them. */
  driver: {
    id: number | string | null;
    name: string | null;
    avatar_url?: string | null;
    vehicle_type?: string | null;
    vehicle_plate?: string | null;
    rating?: number | null;
    phone?: string | null;
    email?: string | null;
    /** Live driver position (GPS ping, or pinned-home fallback), present
     *  only while the order is in flight (assigned/picked_up/in_transit).
     *  Lets the customer list + dashboard run the SAME combined
     *  driver→pickup→dropoff distance/ETA (before pickup) and driver→dropoff
     *  remainder (after) that the merchant table and driver app show. Null
     *  before a driver is assigned or once the order ends. */
    current_lat?: number | null;
    current_lng?: number | null;
  } | null;
  /** Contact snapshot stored ON the order (the `customer_*` columns), NOT the
   *  live profile — editing your profile after ordering must not retroactively
   *  rewrite an old order. Mirrors the merchant payload's `customer{}` block
   *  minus `rating` (a merchant-side reputation score). Absent on payloads
   *  predating the block; individual fields are null on phone-only / walk-in
   *  orders, so callers must fall back rather than print blanks. */
  customer?: {
    name: string | null;
    email: string | null;
    phone: string | null;
    address: string | null;
    /** Relative `/storage/...` path or an absolute URL; resolve before use. */
    avatar_url?: string | null;
  } | null;
  pickup_address: string | null;
  dropoff_address: string | null;
  /** Route coordinates the customer set themselves in the wizard.
   *  Surfaced so the storefront list/card ETA runs the SAME shared
   *  route computation (useOrderRouteEta) the merchant table and
   *  driver app use. Null on legacy rows / un-geocoded addresses. */
  pickup_lat?: number | null;
  pickup_lng?: number | null;
  dropoff_lat?: number | null;
  dropoff_lng?: number | null;
  /** Multi-stop dropoff list (1-10 stops). For each stop the backend
   *  exposes the customer-set fields only — address (+ its pinned
   *  coords), recipient name + phone, per-stop notes, the per-stop
   *  scheduled time, and the handoff preferences the customer picked in the
   *  wizard (dropoff_type / proof_required). `email` stays omitted — it's an
   *  operational field the customer never sets. Empty array when the order
   *  has no stops on file (legacy rows). */
  stops?: Array<{
    address: string;
    lat?: number | null;
    lng?: number | null;
    full_name?: string | null;
    phone?: string | null;
    notes?: string | null;
    scheduled_at?: string | null;
    dropoff_type?: string | null;
    proof_required?: boolean | null;
  }>;
  /** Order-level delivery instructions captured by the wizard's Options
   *  step. Distinct from `special_instructions` (errand description). */
  notes?: string | null;
  /** Channel the order came from. Customer-flow orders are stamped
   *  `customer:<service_type>` (e.g. `customer:food`) by the storefront
   *  wizard so the storefront can render the picked service back to the
   *  customer and the merchant can see which service was used. */
  order_origin?: string | null;
  /** True when the store created this order for the customer (not placed by
   *  them). The portal labels it and hides Cancel / Edit, which the API also
   *  refuses for these orders. */
  placed_by_store?: boolean;
  /** Whether this delivery already has a customer review. The storefront hides
   *  the row-level "Rate driver" action once set (the backend also rejects a
   *  second submission with 409, so a delivery is rated exactly once). */
  has_reviewed?: boolean;
  /** Tags on the order (wizard Review-step picks + any merchant-added ones).
   *  Emitted on the list payload so the storefront table/cards can render the
   *  same chips the merchant list shows. Absent on payloads predating it. */
  tags?: string[];
  /** Free-form delivery instructions the customer set in the wizard's
   *  description / notes field. Distinct from the order-level `notes`. */
  special_instructions?: string | null;
  /** Operational toggles the customer ticked at checkout
   *  (contactless dropoff, fragile, notify customer, return if unavailable).
   *  May arrive as an empty ARRAY — see {@link CustomerDeliveryOptionsWire}. */
  delivery_options?: CustomerDeliveryOptionsWire;
  scheduled_at: string | null;
  delivery_time: string | null;
  tracking_token: string | null;
  /** Proof-of-delivery photo URL once the driver attaches one. */
  pod_photo_url?: string | null;
  /** Per-stage lifecycle timestamps (ISO 8601) powering the customer
   *  Time-tracking timeline: assigned → picked up → on the way → delivered.
   *  Nullable — a stage the order never reached returns null. */
  assigned_at?: string | null;
  picked_up_at?: string | null;
  in_transit_at?: string | null;
  /** ISO 8601 timestamp when the driver marked the order delivered. */
  delivered_at?: string | null;
  /** ISO 8601 timestamp when the proof-of-delivery payload was attached. */
  pod_completed_at?: string | null;
  /** Driver tip in cents — emitted by `formatPublicOrder` on the
   *  customer-facing list endpoint so the storefront can surface a
   *  "You tipped $X" badge without a per-row detail fetch. */
  tip_cents?: number | null;
  /** Structured fee breakdown (cents) — same shape the detail endpoint
   *  returns; emitted alongside the row to keep the list + modal
   *  receipt consistent. */
  fee_components?: {
    subtotal_cents: number;
    delivery_fee_cents: number;
    /** Coupon discount in cents (0 when no coupon was applied). Older
     *  payloads may omit it. */
    discount_cents?: number;
    tip_cents: number;
    total_cents: number;
  } | null;
  /** Most recent refund row filed against this order; drives the
   *  in-flight pill the list view shows in place of the request CTA. */
  refund?: CustomerRefundRow | null;
  created_at: string;
  updated_at: string;
}

export interface OrdersPagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface OrdersListResponse {
  orders: Order[];
  pagination: OrdersPagination;
}

export interface CreateCustomerOrderPayload {
  payment_method: 'cash' | 'card' | 'online' | 'other' | 'wallet';
  payment_details?: string;
  /** When `payment_method === 'card'` AND the customer picked a saved
   *  card at checkout, this is the wallet `customer_payment_methods.id`
   *  the backend should charge. Omitted for cash/online or for a fresh
   *  "Add new card" path. */
  payment_method_id?: number | string;
  /** The authorised card payment (a Stripe PaymentIntent on the store's own
   *  account) that pays for the order when `payment_method === 'card'`. The
   *  API checks it against its own price and captures it with the order. */
  payment_intent_id?: string;
  delivery_type: string;
  notes?: string;
  items: CreateOrderItem[];
  ref_id?: string;
  priority?: 'normal' | 'high' | 'urgent';
  tags?: string[];
  special_instructions?: string;
  scheduled_at?: string;
  cod_amount?: number;
  /** Where the order came from. Customer-flow orders are stamped with
   *  `customer:<service_type>` (e.g. `customer:food`) so the merchant
   *  view and analytics can tell which service the customer picked in
   *  the first step of the wizard — the customer payload otherwise
   *  drops that signal. */
  order_origin?: string;
  /** Optional loyalty/promo coupon. The backend re-validates it against the
   *  authoritative total and applies the discount; an invalid code 422s. */
  coupon_code?: string;
  /** Optional override; backend defaults to a per-type rate when omitted. */
  delivery_fee?: number;
  /** Package weight in kilograms — feeds the package-size strategy. */
  weight_kg?: number;
  /** Package volume in liters — feeds the package-size strategy. */
  volume_l?: number;
  /** Package dimensions in centimeters. Persisted on the order. */
  length_cm?: number;
  width_cm?: number;
  height_cm?: number;
  /** Free-form package classification — envelope, small_box, etc. */
  package_type?: string;
  /** Handling flags — fragile, keep_upright, temp_sensitive, no_stack. */
  handling?: string[];
  /** Postcode hint for zone matching when the address doesn't end in one. */
  customer_postcode?: string;
  /** How the order is fulfilled. 'store_pickup' means the customer collects
   *  at the store — no delivery address, no driver — so `dropoffs` is omitted
   *  then; 'takeaway' (or undefined) delivers to the customer as usual. */
  fulfillment_type?: 'takeaway' | 'store_pickup';
  delivery_options?: CreateOrderDeliveryOptions;
  pickup_address?: string;
  pickup_lat?: number;
  pickup_lng?: number;
  pickup_notes?: string;
  /** Branch the order ships from. The storefront sets this to the branch
   *  the customer is served by (resolved from the dropoff address). When
   *  omitted the backend auto-resolves the nearest covering branch. */
  pickup_location_id?: number | null;
  /** Optional — omitted for store-pickup orders (no delivery address). */
  dropoffs?: OrderDropoff[];
  /** Save-as-draft flag from the storefront wizard's "Save draft" action.
   *  When true the backend persists the order with status='draft' and skips
   *  every commit side-effect (dispatch, charge, notify, stock, coupon) until
   *  the customer publishes it via `publishCustomerDraft`. */
  is_draft?: boolean;
}

/** Backend cap on `delivery_fee` (OrderController rule `max:9999.99`).
 *  The fee-override input clamps to this so a typed order can't 422. */
export const MAX_DELIVERY_FEE = 9999.99;

export interface CreateOrderPayload {
  // Existing fields — backend-required shape preserved verbatim.
  customer_name: string;
  customer_email?: string;
  customer_phone?: string;
  customer_address?: string;
  payment_method: 'cash' | 'card' | 'online' | 'other' | 'wallet';
  payment_details?: string;
  delivery_type: string;
  notes?: string;
  items: CreateOrderItem[];

  // Additional typed fields — previously concatenated into `notes` or dropped
  // at submit. Sent as structured data so the backend can filter/analyze them.
  // All optional so the client stays compatible if the backend ignores them.
  customer_id?: string;
  /** Split name for a one-time / guest order — first name is required in the
   *  wizard, last name optional. The backend stores these on the guest
   *  customer; when omitted it falls back to splitting customer_name. */
  customer_first_name?: string;
  customer_last_name?: string;
  /** One-time / walk-in guest order. When true the backend still lists the
   *  customer (so every guest is in the book) but flags it `guest = true` —
   *  login-less, no verification. When false it's a regular customer. Omitted →
   *  backend persists only if contact info exists. */
  is_guest?: boolean;
  /** Save the order as a draft — the backend persists it with
   *  `status: 'draft'` and does NOT dispatch / charge / notify / decrement
   *  stock. A draft never has a driver, so the caller strips `driver_id`
   *  before saving one. Publish it later via {@link publishDraft}. */
  is_draft?: boolean;
  /** How the order is fulfilled. The wizard sends it on every save; the
   *  backend keys its store-pickup pricing (fee defaults to 0, optional
   *  explicit charge honored) and dispatch-skip branches off it. */
  fulfillment_type?: 'takeaway' | 'store_pickup';
  ref_id?: string;
  /** Optional merchant override for the auto-issued sequential.
   *  When omitted the backend generates the next number for the
   *  tenant; when present, the backend uses it verbatim and rejects
   *  duplicates with a 409. */
  order_number?: string;
  order_origin?: string;
  priority?: 'normal' | 'high' | 'urgent';
  special_instructions?: string;
  dispatch_notes?: string;
  tags?: string[];
  vehicle_preference?: string;
  dispatch_strategy?: string;
  driver_id?: string;
  pickup_address?: string;
  pickup_lat?: number;
  pickup_lng?: number;
  /** Links the pickup to a saved tenant location (warehouse). When set, the
   *  backend stores `warehouse_id` so the maps can resolve the pickup pin from
   *  the LIVE location coords — i.e. editing the warehouse in Settings moves
   *  the pin on existing orders. Omitted for one-off custom pickup addresses. */
  pickup_location_id?: number;
  pickup_notes?: string;
  scheduled_at?: string;
  cod_amount?: number;
  /** Delivery charge for this order. Backend defaults to a per-type
   *  rate when omitted; the merchant Add Order form sends an explicit
   *  value so the rate the user saw is what gets persisted. */
  delivery_fee?: number;
  /** Optional loyalty/promo coupon. The backend re-validates it against
   *  the authoritative server-computed total and applies the discount;
   *  an invalid code 422s so the order is never silently full-priced. */
  coupon_code?: string;
  /** Package weight in kilograms — fed to the package-size strategy
   *  on the backend when the merchant has configured size tiers. */
  weight_kg?: number;
  /** Package volume in liters — fed to the package-size strategy
   *  alongside weight_kg. */
  volume_l?: number;
  /** Package dimensions in centimeters. Persisted on the order. */
  length_cm?: number;
  width_cm?: number;
  height_cm?: number;
  /** Free-form package classification — envelope, small_box, etc. */
  package_type?: string;
  /** Handling flags — fragile, keep_upright, temp_sensitive, no_stack. */
  handling?: string[];
  /** Optional postcode hint for zone matching when the dropoff
   *  address doesn't end in one (e.g. structured form data). */
  customer_postcode?: string;
  delivery_options?: CreateOrderDeliveryOptions;
  dropoffs?: OrderDropoff[];
}

export interface UpdateStatusPayload {
  status: 'pending' | 'assigned' | 'picked_up' | 'in_transit' | 'delivered' | 'cancelled' | 'failed';
  driver_id?: number;
  driver_name?: string;
  cancel_reason?: string;
  failure_reason?: string;
  failure_notes?: string;
}

// ----- Internal helpers -----

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

/**
 * Display normaliser for a tenant-prefixed order number.
 *
 * Format on the wire: `[#]PFX-NNNN` where `PFX` is 1–4 letters (the
 * tenant's merchant code) and `NNNN` is the sequential number. The
 * Add Order wizard always issues the prefix lowercase, but historical
 * rows + some imports landed upper/mixed-case ("#ICAG-1022") and leaked
 * into the merchant Orders list, customer order history, driver
 * deliveries pane, etc.
 *
 * The backend has a defensive `Order::getOrderNumberAttribute` accessor
 * that does the same lowercasing, but it only runs for code paths
 * that hydrate the Order Eloquent model. Pivot tables and DB::table
 * reads bypass it, so the frontend has to be defensive too — once,
 * here, instead of fixing every render site individually.
 *
 * Anything that doesn't match the canonical shape (custom merchant
 * refs like "AMZ-AB12", numeric-only "1015") is returned verbatim.
 */
export function normalizeOrderNumber(value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  const s = String(value);
  const m = s.match(/^(#?)([A-Za-z]{1,4})(-\d+)$/);
  return m ? `${m[1]}${m[2].toLowerCase()}${m[3]}` : s;
}

/**
 * Build the customer-facing tracking URL for an order.
 *
 * The public tracking page is registered in the SPA at `/track/:token` (on
 * both the main domain and tenant subdomain branches — see App.tsx). The
 * backend resolves the page by the 48-char random `tracking_token`
 * auto-issued on `Order::creating`. Anchor the URL at
 * `window.location.origin` so a merchant on `routeit.live` produces a
 * `routeit.live`-rooted link and a merchant on `<merchant>.routeit.live`
 * produces a subdomain-rooted link — both origins serve the same SPA and
 * route to the same page.
 *
 * Returns `''` when the token isn't available yet (e.g. a CSV-import
 * draft that hasn't been confirmed) so the Copy / Send affordances can
 * gracefully treat it as "tracking not ready" instead of producing a
 * 404 link.
 */
export function buildTrackingUrl(trackingToken: string | null | undefined): string {
  if (!trackingToken) return '';
  if (typeof window === 'undefined') return `/track/${trackingToken}`;
  return `${window.location.origin}/track/${trackingToken}`;
}

function getToken(): string {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return session.token;
}

function getTenantId(): string | undefined {
  return getAuthSession()?.tenant?.id;
}

/**
 * Build authorized headers that also forward X-Tenant-Domain from the current
 * session. Required so merchants logged in on a tenant subdomain (who hold a
 * tenant-scoped Sanctum token, not a platform token) can be routed to the
 * correct tenant on the backend — the API lives on its own host so getHost()
 * can't derive the tenant by itself.
 */
function authHeaders(token: string, extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
    ...extra,
  };
  const tenantDomain = getAuthSession()?.tenant?.domain;
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;
  return headers;
}

/**
 * Build a single error string from a Laravel envelope. When the response
 * contains a 422 `errors` map we surface the *first specific* violation so
 * the UI toast actually tells the user what to fix instead of the generic
 * "The given data was invalid." wrapper.
 */
function formatEnvelopeError(payload: { message?: string; errors?: Record<string, string[]> }): string {
  const errors = payload.errors;
  if (errors && typeof errors === 'object') {
    const firstField = Object.keys(errors)[0];
    const firstMessage = firstField ? errors[firstField]?.[0] : null;
    if (firstMessage) {
      // Include the field path when it's nested (dropoffs.0.address etc.)
      const label = firstField.includes('.') ? ` [${firstField}]` : '';
      return `${firstMessage}${label}`;
    }
  }
  return payload.message || 'Request failed';
}

/**
 * Failure of an orders request. `code` carries the API's stable `error_code`
 * when the endpoint sends one (`draft_incomplete`, `not_a_draft`, …), so a
 * caller can branch on the reason without matching on message text. The
 * message is the same one a plain `Error` carried before, so every caller
 * that only reads `err.message` is unaffected.
 */
export class OrderApiError extends Error {
  constructor(message: string, public readonly code?: string) {
    super(message);
    this.name = 'OrderApiError';
  }
}

/** The API's `error_code` for a failed orders request, when it sent one. */
export const orderErrorCode = (err: unknown): string | undefined =>
  err instanceof OrderApiError ? err.code : undefined;

function envelopeError(payload: { message?: string; error_code?: string; errors?: Record<string, string[]> }): OrderApiError {
  return new OrderApiError(formatEnvelopeError(payload), payload.error_code);
}

async function authorizedGet<T>(path: string, token: string): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers: authHeaders(token),
  }, { label: `orders get ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw envelopeError(payload);
  }
  return payload.data;
}

async function authorizedPost<T>(path: string, token: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: authHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  }, { label: `orders post ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw envelopeError(payload);
  }
  return payload.data;
}

async function authorizedPatch<T>(path: string, token: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'PATCH',
    headers: authHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  }, { label: `orders patch ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw envelopeError(payload);
  }
  return payload.data;
}

async function authorizedPut<T>(path: string, token: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'PUT',
    headers: authHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  }, { label: `orders put ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw envelopeError(payload);
  }
  return payload.data;
}

async function authorizedDelete(path: string, token: string): Promise<void> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  }, { label: `orders delete ${path}` });
  const payload = await parseApiEnvelope<unknown>(response);
  if (!response.ok || !payload.success) {
    throw envelopeError(payload);
  }
}

// ----- Exported API functions -----

export async function fetchOrders(params?: {
  status?: string;
  /** Comma-separated status allow-list (e.g. 'pending,assigned,picked_up,in_transit').
   *  Narrows to an explicit set server-side in one query — used by the dispatch
   *  board to fetch only live deliveries. Takes precedence over `status`. */
  statuses?: string;
  /** Ask the backend to omit store-pickup orders (no delivery leg). Used by the
   *  dispatch board so those rows are never queried / serialized. */
  exclude_store_pickup?: boolean;
  search?: string;
  sort_by?: string;
  sort_dir?: string;
  per_page?: number;
  page?: number;
  /** active (default) — live rows, with — combined, only — trashed only.
   *  Mirrors drivers/customers so the merchant Trash route hits the same
   *  shape across domains. */
  trash?: 'active' | 'with' | 'only';
  /** Active branch — filters to orders fulfilled by this branch
   *  (warehouse_id). Omit / null = all branches (owner aggregate). */
  location_id?: number | null;
}): Promise<OrdersListResponse> {
  const token = getToken();
  const searchParams = new URLSearchParams();
  const tenantId = getTenantId();
  if (tenantId) searchParams.set('tenant_id', tenantId);
  if (params?.location_id != null) searchParams.set('location_id', String(params.location_id));
  if (params?.status && params.status !== 'all') searchParams.set('status', params.status);
  if (params?.statuses) searchParams.set('statuses', params.statuses);
  if (params?.exclude_store_pickup) searchParams.set('exclude_store_pickup', '1');
  if (params?.search) searchParams.set('search', params.search);
  if (params?.sort_by) searchParams.set('sort_by', params.sort_by);
  if (params?.sort_dir) searchParams.set('sort_dir', params.sort_dir);
  if (params?.per_page) searchParams.set('per_page', String(params.per_page));
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.trash && params.trash !== 'active') searchParams.set('trash', params.trash);

  const qs = searchParams.toString();
  return authorizedGet<OrdersListResponse>(`/platform/merchant/orders${qs ? '?' + qs : ''}`, token);
}

export async function fetchOrder(orderId: number): Promise<{ order: Order }> {
  const token = getToken();
  const tenantId = getTenantId();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedGet<{ order: Order }>(`/platform/merchant/orders/${orderId}${qs}`, token);
}

/**
 * Compact map payload for the shared `DeliveryMap` component. Same shape
 * the backend builds for Orders Track modal / Deliveries / OrderDetail.
 * Polled on a fast cadence by the Track modal so the live coords stay
 * fresh without re-fetching the whole order JSON.
 */
export interface OrderMapData {
  order_id: number;
  order_number: string;
  order_status: string;
  warehouse_location: { lat: number; lng: number; name: string | null; address: string | null; avatar: string | null } | null;
  customer_location: { lat: number; lng: number; name: string | null; address: string | null; avatar: string | null } | null;
  driver_location: {
    lat: number;
    lng: number;
    name: string | null;
    avatar: string | null;
    vehicle_type: string | null;
    heading: number | null;
    driver_status: string | null;
    /** True when lat/lng come from a live GPS ping. False when the
     *  backend fell back to the driver's stored home location. The
     *  frontend uses this to show a "live location unavailable —
     *  showing home location" tooltip on the pin. */
    is_live?: boolean;
  } | null;
  stops: Array<{
    lat: number;
    lng: number;
    name: string | null;
    address: string | null;
    /** 1-based delivery sequence as persisted on the order. Drives the
     *  numbered pin label + per-leg active/upcoming colouring. */
    stop_order?: number | null;
    /** True once the driver marks this stop delivered via
     *  POST /driver/orders/{id}/stops/complete. */
    is_completed?: boolean;
    /** ISO 8601 timestamp set when the driver completed the stop. */
    completed_at?: string | null;
  }>;
  distance_km: number | null;
  eta_minutes: number | null;
  /** Absolute or `/storage/...` URL for the proof-of-delivery photo the
   *  driver attached when marking the order delivered. Null until the
   *  driver completes the proof-of-delivery flow. */
  pod_photo_url: string | null;
  /** ISO 8601 timestamp when the order moved to `delivered`. */
  delivered_at: string | null;
  /** ISO 8601 timestamp when the proof-of-delivery payload was attached
   *  (photo + optional OTP + optional geotag). */
  pod_completed_at: string | null;
}

/**
 * Live tenant-scoped query for the next sequential order_number.
 * Powers the Add Order wizard's auto-suggest. Always real-time —
 * the merchant sees the actual next-after-the-latest, never a
 * cached / mock-derived guess.
 */
export interface NextOrderNumberResponse {
  next_int: number;
  next_order_number: string;
}

export async function fetchNextOrderNumber(): Promise<NextOrderNumberResponse> {
  const token = getToken();
  const tenantId = getTenantId();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedGet<NextOrderNumberResponse>(`/platform/merchant/orders/next-number${qs}`, token);
}

/**
 * Resolve a `pod_photo_url` field from any order endpoint into an
 * absolute URL the browser can load. The backend returns either an
 * absolute external URL (e.g. an S3 presigned URL) or a `/storage/{path}`
 * relative path; the latter needs the API host prepended so the
 * `<img src>` works when the SPA is served from a different origin
 * than the API. Returns `null` when no photo is set so callers can
 * just pipe through the value without null-guarding twice.
 */
export function resolvePodPhotoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  // Inline data: URLs render directly — never host-prefix them (and recover one
  // a serializer mistakenly prefixed with `/storage/`).
  const dataIdx = path.indexOf('data:image/');
  if (dataIdx >= 0) return path.slice(dataIdx);
  if (/^https?:\/\//i.test(path)) return path;
  const host = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${host}${path.startsWith('/') ? '' : '/'}${path}`;
}

export async function fetchOrderMapData(orderId: number): Promise<OrderMapData> {
  const token = getToken();
  const tenantId = getTenantId();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedGet<OrderMapData>(`/platform/merchant/orders/${orderId}/map-data${qs}`, token);
}

export async function createOrder(payload: CreateOrderPayload): Promise<{ order: Order }> {
  const token = getToken();
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedPost<{ order: Order }>('/platform/merchant/orders', token, body);
}

/**
 * Full edit-order save from the merchant Edit wizard. Same payload shape as
 * createOrder; the backend preserves operational state (status / driver /
 * order number / stock) and only rewrites the editable fields.
 */
export async function updateOrder(orderId: number, payload: CreateOrderPayload): Promise<{ order: Order }> {
  const token = getToken();
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedPut<{ order: Order }>(`/platform/merchant/orders/${orderId}`, token, body);
}

/**
 * Publish a draft order — flips `status: 'draft'` to a live order and runs the
 * commit effects the draft skipped (dispatch / charge / notify / stock). The
 * backend returns a 409 if the order is not a draft. Mirrors createOrder's
 * auth (Bearer token + tenant_id in the body).
 */
export async function publishDraft(orderId: number): Promise<{ order: Order }> {
  const token = getToken();
  const tenantId = getTenantId();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;
  return authorizedPost<{ order: Order }>(`/platform/merchant/orders/${orderId}/publish`, token, body);
}

/** One draft's outcome in a bulk publish: published, or why it was not. */
export interface BulkPublishResult {
  id: number;
  published: boolean;
  reason?: string;
}

/**
 * Publish several drafts in one call (the Import tab's publish selected / all).
 * Not all-or-nothing: each draft reports on its own, so one out-of-stock row
 * does not block the rest.
 */
export async function bulkPublishDrafts(
  orderIds: number[],
): Promise<{ results: BulkPublishResult[]; summary: { total: number; published: number; failed: number } }> {
  const token = getToken();
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { ids: orderIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedPost('/platform/merchant/orders/bulk-publish', token, body);
}

/**
 * Envelope returned by `POST /platform/merchant/orders/bulk`.
 *
 * Backend runs every row through the same `OrderService::createOrder()` as
 * the single-order endpoint, inside one strict all-or-nothing transaction.
 *
 * - **201**: `success: true`, all rows landed; `data.created` holds the
 *   formatted Order rows, `rejected` is empty.
 * - **422 (validation)**: `success: false`, no rows were persisted (the
 *   transaction rolled back); `data.rejected[]` carries `{ index, reason,
 *   errors }` so the UI can surface per-row failures.
 * - **422 (transaction)**: `success: false` with a single `index: -1`
 *   rejection — a downstream failure (e.g. zone lookup) rolled the batch
 *   back even though row-level validation passed.
 * - **429**: `success: false`, `retry_after` populated with seconds until
 *   the per-tenant rate limit window resets. `data` is absent in this
 *   case but typed as optional so callers can branch on
 *   `response.retry_after`.
 *
 * Unlike `createOrder`, this helper does **not** call `authorizedPost`
 * because the latter throws on `!success`, which would discard the
 * structured `rejected[]` array the UI needs to render the per-row
 * outcome table. We instead parse the envelope manually and surface the
 * full payload so the caller can branch on HTTP status + `success`.
 */
export interface BulkImportResponse {
  success: boolean;
  message: string;
  data: {
    created: Order[];
    /** `row` is the spreadsheet line (header = line 1); `reason` lists every
     *  problem of that row in plain words. */
    rejected: Array<{ index: number; row?: number; reason: string; errors?: Record<string, string[]> }>;
    summary: { total: number; created: number; rejected: number };
    /** Columns in the file that the importer did not map to anything. */
    ignored_columns?: string[];
    /** Plain-words notices about the import (e.g. which columns were ignored). */
    notes?: string[];
  };
  /** Populated on 429 responses only. Seconds to wait before retrying. */
  retry_after?: number;
}

/** A fresh idempotency key for one uploaded import file. */
export function newBulkImportKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * @param batchKey One key per uploaded file (see `newBulkImportKey`), reused
 *   on every retry of that file. If a previous attempt finished on the server
 *   after the connection dropped, the retry gets that result back instead of
 *   creating the orders twice.
 */
export async function bulkImportOrders(rows: CreateOrderPayload[], batchKey?: string): Promise<BulkImportResponse> {
  const token = getToken();
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { rows };
  if (tenantId) body.tenant_id = tenantId;
  if (batchKey) body.batch_key = batchKey;

  let response: Response;
  let payload: Awaited<ReturnType<typeof parseApiEnvelope<BulkImportResponse['data']>>>;
  try {
    response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/orders/bulk`, {
      method: 'POST',
      headers: authHeaders(token, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
    }, {
      label: 'orders post /platform/merchant/orders/bulk',
      // Every row runs the full create pipeline server-side, so a few hundred
      // rows take far longer than the 15 s default. Aborting early marked the
      // batch "failed" while the server was still creating it — and the
      // merchant's retry then collided with the running import.
      timeoutMs: 300_000,
    });

    // The endpoint may legitimately reply !success (422 with per-row
    // rejections, 429 with retry_after) so we parse the envelope manually
    // instead of relying on authorizedPost — which would throw and swallow
    // the structured payload.
    payload = await parseApiEnvelope<BulkImportResponse['data']>(response);
  } catch {
    // Timeout, dropped connection, or a gateway page instead of JSON: the
    // server may well still be finishing the batch. Say so, and point at the
    // safe retry — the batch key makes pressing Import again harmless.
    throw new Error(
      'The import is taking longer than the connection allows and may still be finishing. Wait a minute, then press Import again — orders that were already created will not be duplicated.',
    );
  }
  const raw = payload as unknown as {
    success?: boolean;
    message?: string;
    data?: BulkImportResponse['data'];
    retry_after?: number;
    errors?: Record<string, string[]>;
  };

  const data: BulkImportResponse['data'] = raw.data ?? {
    created: [],
    rejected: [],
    summary: { total: rows.length, created: 0, rejected: 0 },
  };

  // Normalise the rejected list — backend always returns an array but some
  // edge cases (e.g. raw 500s) might not, so coerce defensively.
  if (!Array.isArray(data.rejected)) data.rejected = [];
  if (!Array.isArray(data.created)) data.created = [];

  // 429 rate-limit hint may arrive at the envelope top level OR nested inside
  // `data` depending on how the backend serialises the throttle response. Read
  // both so the caller's rate-limit toast fires instead of falling through to
  // the generic "batch rolled back" per-row messaging.
  const nestedRetryAfter = (raw.data as { retry_after?: number } | undefined)?.retry_after;
  const retryAfter = typeof raw.retry_after === 'number'
    ? raw.retry_after
    : typeof nestedRetryAfter === 'number'
      ? nestedRetryAfter
      : undefined;

  return {
    success: Boolean(raw.success) && response.ok,
    message: raw.message || (response.ok ? 'Imported' : 'Bulk import failed'),
    data,
    retry_after: retryAfter,
  };
}

export async function updateOrderStatus(orderId: number, payload: UpdateStatusPayload): Promise<{ order: Order }> {
  const token = getToken();
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedPatch<{ order: Order }>(`/platform/merchant/orders/${orderId}/status`, token, body);
}

/**
 * Merchant-side proof-of-delivery photo — the optional image confirmation in
 * the Deliveries board's "Mark delivered" flow. Lands on the same pod_*
 * order fields the driver app writes, so the order detail, receipt and
 * public tracker show one proof regardless of who captured it. Multipart:
 * the browser sets the Content-Type boundary itself.
 */
export async function submitOrderProofOfDelivery(
  orderId: number,
  photo: File,
): Promise<{ order_id: number; pod_photo_url: string | null; pod_completed_at: string | null }> {
  const token = getToken();
  const tenantId = getTenantId();
  const form = new FormData();
  form.append('photo', photo);
  if (tenantId) form.append('tenant_id', tenantId);
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/orders/${orderId}/proof-of-delivery`, {
    method: 'POST',
    headers: authHeaders(token),
    body: form,
  }, { label: `orders pod ${orderId}` });
  const payload = await parseApiEnvelope<{ order_id: number; pod_photo_url: string | null; pod_completed_at: string | null }>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw envelopeError(payload);
  }
  return payload.data;
}

/**
 * Switch how a still-pending order is fulfilled — `takeaway` (driver
 * delivers to the customer) vs `store_pickup` (customer collects at the
 * store). Only allowed while the order is pending; the backend answers 422
 * once it has been dispatched. Returns the refreshed order so the caller
 * can re-render off real state.
 */
export async function updateOrderFulfillment(
  orderId: number,
  fulfillmentType: 'takeaway' | 'store_pickup',
): Promise<Order> {
  const token = getToken();
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { fulfillment_type: fulfillmentType };
  if (tenantId) body.tenant_id = tenantId;
  const { order } = await authorizedPatch<{ order: Order }>(
    `/platform/merchant/orders/${orderId}/fulfillment`,
    token,
    body,
  );
  return order;
}

/**
 * Patch the merchant-editable lightweight fields on an order — the
 * order-detail modal's `notes`, the ops-only `dispatch_notes`, and the
 * order `tags`. Only keys present in `payload` are written server-side.
 */
export async function updateOrderDetails(
  orderId: number,
  payload: { notes?: string | null; dispatch_notes?: string | null; tags?: string[] },
): Promise<{ order: Order }> {
  const token = getToken();
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedPatch<{ order: Order }>(`/platform/merchant/orders/${orderId}`, token, body);
}

export async function deleteOrder(orderId: number): Promise<void> {
  const token = getToken();
  const tenantId = getTenantId();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedDelete(`/platform/merchant/orders/${orderId}${qs}`, token);
}

export async function restoreOrder(orderId: number): Promise<{ order: Order }> {
  const token = getToken();
  const tenantId = getTenantId();
  return authorizedPost<{ order: Order }>(
    `/platform/merchant/orders/${orderId}/restore`,
    token,
    tenantId ? { tenant_id: tenantId } : {},
  );
}

export async function bulkDeleteOrders(orderIds: number[]): Promise<{ deleted: number }> {
  const token = getToken();
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { ids: orderIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedPost<{ deleted: number }>('/platform/merchant/orders/bulk-delete', token, body);
}

export async function bulkRestoreOrders(orderIds: number[]): Promise<{ restored: number }> {
  const token = getToken();
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { ids: orderIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedPost<{ restored: number }>('/platform/merchant/orders/bulk-restore', token, body);
}

/**
 * Within-order stop sequencing: greedy nearest-neighbour from the
 * pickup. Called by the Add Order wizard whenever stops are added or
 * coords change so the displayed sequence stays efficient. The
 * frontend's OSRM service handles the actual road geometry when the
 * map renders the per-leg lines — this endpoint just returns the
 * optimal *order* + each leg's Haversine distance for ranking.
 */
export interface OptimizeRouteStop {
  stop_id?: string | number | null;
  lat: number;
  lng: number;
}

export interface OptimizedRouteStop {
  stop_id: string | number | null;
  lat: number | null;
  lng: number | null;
  stop_order: number;
  distance_from_previous_km: number | null;
}

export interface OptimizeRouteResponse {
  stops: OptimizedRouteStop[];
  total_distance_km: number;
}

export async function optimizeRoute(
  pickup: { lat: number; lng: number },
  stops: OptimizeRouteStop[],
): Promise<OptimizeRouteResponse> {
  const token = getToken();
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { pickup, stops };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedPost<OptimizeRouteResponse>(
    '/platform/merchant/orders/optimize-route',
    token,
    body,
  );
}

// ----- Customer-facing (tenant customer session) -----

export async function createCustomerOrder(payload: CreateCustomerOrderPayload): Promise<{ order: Order }> {
  const token = getToken();
  const result = await authorizedPost<{ order: Order }>('/customer/orders', token, payload as unknown as Record<string, unknown>);
  // A wallet-paid order has just drawn on the balance.
  if (!payload.is_draft) notifyWalletChanged();
  return result;
}

/** A card payment started for an order: the API prices the order itself and
 *  creates the payment on the store's Stripe account, authorise-only. */
export interface CardPaymentIntent {
  client_secret: string;
  payment_intent_id: string;
  /** What the card will be charged when the order is placed, in cents. */
  amount_cents: number;
  currency: string;
}

/** Start a card payment for the order in `payload` (the same body an order is
 *  created with). Nothing is charged: the card is only authorised, and the
 *  money is taken when the order is placed. */
export async function createCardPaymentIntent(payload: CreateCustomerOrderPayload): Promise<CardPaymentIntent> {
  const token = getToken();
  return authorizedPost<CardPaymentIntent>('/customer/orders/card-intent', token, payload as unknown as Record<string, unknown>);
}

/** Publish one of the signed-in customer's saved drafts into a live order.
 *  Backend re-runs the commit side-effects the draft skipped (dispatch,
 *  charge, notify, stock, coupon) and flips draft → pending/assigned. Scoped
 *  to the customer's own order server-side; a non-draft order 422s. */
export async function publishCustomerDraft(
  orderIdOrNumber: number | string,
  /** The authorised card payment, when the draft is to be paid by card. */
  paymentIntentId?: string,
): Promise<{ order: CustomerOrder }> {
  const token = getToken();
  const segment = encodeURIComponent(String(orderIdOrNumber));
  const result = await authorizedPost<{ order: CustomerOrder }>(
    `/customer/orders/${segment}/publish`,
    token,
    paymentIntentId ? { payment_intent_id: paymentIntentId } : {},
  );
  // Publishing a draft paid from the wallet draws on the balance now.
  notifyWalletChanged();
  return result;
}

/** Save changes to one of the signed-in customer's drafts. Takes exactly what
 *  `createCustomerOrder` takes; the order stays a draft (nothing is charged,
 *  dispatched or notified). A draft that has since been placed is refused
 *  with `error_code: 'not_a_draft'` (see {@link orderErrorCode}). */
export async function updateCustomerDraft(
  orderIdOrNumber: number | string,
  payload: CreateCustomerOrderPayload,
): Promise<{ order: CustomerOrderDetail }> {
  const token = getToken();
  const segment = encodeURIComponent(String(orderIdOrNumber));
  return authorizedPut<{ order: CustomerOrderDetail }>(
    `/customer/orders/${segment}`,
    token,
    payload as unknown as Record<string, unknown>,
  );
}

export interface CoveringBranch {
  id: number;
  name: string | null;
  address: string | null;
  /** Pinned branch coordinates (from the tenant location record). Used as the
   *  fixed pickup origin: plots the pickup pin + prices the branch→dropoff leg
   *  client-side. Null when the branch has no coords set yet. */
  latitude: number | null;
  longitude: number | null;
  /** Distance from the dropoff for delivery coverage; null for pickup-branch
   *  listings (store pickup has no dropoff to measure from). */
  distance_km: number | null;
}

/** Which branches can deliver to (lat, lng), nearest first. Empty = the
 *  dropoff is outside every branch's delivery area. */
export async function fetchCoveringBranches(lat: number, lng: number): Promise<CoveringBranch[]> {
  const token = getToken();
  const { branches } = await authorizedPost<{ branches: CoveringBranch[] }>(
    '/customer/covering-branches',
    token,
    { lat, lng },
  );
  return branches ?? [];
}

/** All active branches the customer can COLLECT a store-pickup order from
 *  (default branch first). Store pickup has no delivery address, so coverage
 *  can't be resolved from a dropoff — the customer picks the branch, and the
 *  choice flows back as `pickup_location_id`. `distance_km` is null here. */
export async function fetchPickupBranches(): Promise<CoveringBranch[]> {
  const token = getToken();
  const { branches } = await authorizedGet<{ branches: CoveringBranch[] }>(
    '/customer/pickup-branches',
    token,
  );
  return branches ?? [];
}

export async function fetchMyCustomerOrders(params?: {
  status?: string;
  per_page?: number;
  page?: number;
  /** 'only' → trash view (rows with customer_archived_at set).
   *  Default / 'active' → active list. The merchant view is
   *  unaffected by this flag. */
  archived?: 'active' | 'only';
}): Promise<{ orders: CustomerOrder[]; pagination: OrdersPagination; trashed_count: number }> {
  const token = getToken();
  const searchParams = new URLSearchParams();
  if (params?.status && params.status !== 'all') searchParams.set('status', params.status);
  if (params?.per_page) searchParams.set('per_page', String(params.per_page));
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.archived === 'only') searchParams.set('archived', 'only');
  const qs = searchParams.toString();
  return authorizedGet<{ orders: CustomerOrder[]; pagination: OrdersPagination; trashed_count: number }>(
    `/customer/orders${qs ? '?' + qs : ''}`,
    token,
  );
}

/** Customer-only trash: move one of the signed-in customer's orders
 *  into their archive. Independent of the merchant `deleted_at` soft-
 *  delete — the merchant view, dispatch, and drivers are unaffected.
 *  Idempotent. */
export async function archiveCustomerOrder(orderIdOrNumber: number | string): Promise<{ order: CustomerOrder }> {
  const token = getToken();
  const segment = encodeURIComponent(String(orderIdOrNumber));
  return authorizedPost<{ order: CustomerOrder }>(`/customer/orders/${segment}/archive`, token, {});
}

/** Restore a customer-trashed order back to the active list. */
export async function restoreArchivedCustomerOrder(orderIdOrNumber: number | string): Promise<{ order: CustomerOrder }> {
  const token = getToken();
  const segment = encodeURIComponent(String(orderIdOrNumber));
  return authorizedPost<{ order: CustomerOrder }>(`/customer/orders/${segment}/restore`, token, {});
}

/** Bulk archive — accepts numeric order IDs (not order_numbers). */
export async function bulkArchiveCustomerOrders(orderIds: number[]): Promise<{ archived: number }> {
  const token = getToken();
  return authorizedPost<{ archived: number }>('/customer/orders/bulk-archive', token, { order_ids: orderIds });
}

/** Bulk restore counterpart. */
export async function bulkRestoreArchivedCustomerOrders(orderIds: number[]): Promise<{ restored: number }> {
  const token = getToken();
  return authorizedPost<{ restored: number }>('/customer/orders/bulk-restore', token, { order_ids: orderIds });
}

/**
 * Single-order detail for the signed-in customer. Adds the line-level
 * fields the list view doesn't include (notes, special instructions,
 * coordinates, driver phone, COD amount, tags, delivery options).
 */
export interface CustomerOrderDetail extends CustomerOrder {
  notes: string | null;
  special_instructions: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
  driver_phone: string | null;
  cod_amount: number | null;
  tags: string[];
  /** Always present on the detail payload, but `show()` substitutes `[]` for a
   *  NULL column — an ARRAY, not an object. Read via
   *  {@link normalizeDeliveryOptions}; never index it directly. */
  delivery_options: CustomerDeliveryOptionsWire;
  /** Pickup guidance the order carries for the driver (`orders.pickup_notes`).
   *  Null when none was set. */
  pickup_notes?: string | null;
  /** Present on a delivered or cancelled order: what "Reorder" needs to open
   *  the wizard filled in with it. The same parts a saved draft gives back,
   *  plus the customer's own notes without the cancellation reason. Null on
   *  every other order, absent on payloads that predate reorder. */
  reorder?: (CustomerOrderDraftInfo & { notes: string | null }) | null;
  /** Reason + notes captured when a delivery attempt is marked failed. Null
   *  unless the order failed (and on rows that failed before the columns
   *  existed). Parallel to the cancellation block. */
  failure_reason?: string | null;
  failure_notes?: string | null;
  /** ISO 8601 instant the order was marked failed. Null on every non-failed
   *  order — the Time-tracking terminal row falls back to it after
   *  `delivered_at` / `cancelled_at`. */
  failed_at?: string | null;
  /** The customer's own review of THIS delivery, read-back only. Populated on
   *  the single-order detail payload once a review exists (the relation must be
   *  eager-loaded server-side); null on unreviewed and in-flight orders.
   *  Mirrors the merchant block minus `customer_name` — the reader IS the
   *  author here. */
  delivery_review?: {
    id: number;
    rating: number;
    comment: string | null;
    tags: string[];
    created_at: string | null;
  } | null;
  /** Driver tip in cents. Null when no tip has been added; 0 when the
   *  customer explicitly recorded a zero tip. Single-tip rule: once
   *  positive, the backend rejects further tip writes. */
  tip_cents?: number | null;
  /** Structured fee breakdown emitted by `formatPublicOrder`. Drives
   *  the receipt rendering when present so subtotal + delivery fee −
   *  discount + tip = total stays consistent across views. All values
   *  in cents. */
  fee_components?: {
    subtotal_cents: number;
    delivery_fee_cents: number;
    /** Coupon discount in cents (0 when no coupon was applied). Older
     *  payloads may omit it. */
    discount_cents?: number;
    tip_cents: number;
    total_cents: number;
  } | null;
  /** Most recent refund row the customer has filed against this order
   *  (the customer-facing API exposes at most one — the active or last
   *  one). `null` when no refund has been requested. */
  refund?: CustomerRefundRow | null;
  /** Whether this delivery already has a review. Persisted server signal
   *  used to permanently gate the one-time "Rate" action / ?review=1
   *  auto-open — the prior frontend-only guard reset on every reload and
   *  let a customer re-rate the same delivery. */
  has_reviewed?: boolean;
  /** Structured cancellation metadata (mirrors the backend `formatPublicOrder`
   *  cancellation block). `cancelled_by` is who initiated the cancel — the
   *  storefront maps it to "you / the store / the driver". `cancelled_at` is the
   *  ISO 8601 instant the cancel landed, driving the Time-tracking "Cancelled"
   *  stamp. `cancellation_reason` is the free-form / preset reason. All null on
   *  non-cancelled orders + legacy rows. */
  cancelled_at?: string | null;
  cancelled_by?: 'customer' | 'driver' | 'merchant' | null;
  cancellation_reason?: string | null;
  /** Parcel metrics for the "Parcel details" card. Served from the SAME
   *  `orders.package_details` JSON column the MERCHANT order detail reads, so
   *  both surfaces show identical weight / dimensions / volume for an order.
   *  Null when the order carried no package metrics. */
  package_details?: {
    weight_kg?: number | null;
    length_cm?: number | null;
    width_cm?: number | null;
    height_cm?: number | null;
    volume_l?: number | null;
    package_type?: string | null;
    /** Handling flags (fragile, keep_upright, temp_sensitive, no_stack) as
     *  stored by `buildPackageDetails`. The key is omitted entirely when no
     *  flag was picked, so treat absent as "none". */
    handling?: string[] | null;
  } | null;
}

/** Cents-denominated tip payload accepted by the tip endpoint. */
export interface CustomerOrderTipPayload {
  amount_cents: number;
}

/** Reason enum accepted by the refund-request endpoint. Mirrors the
 *  backend's validator literal set verbatim. */
export type CustomerRefundReason =
  | 'wrong_item'
  | 'damaged'
  | 'missing_item'
  | 'late_delivery'
  | 'quality_issue'
  | 'other';

/** Customer-side payload for the refund-request endpoint. */
export interface CustomerRefundPayload {
  reason: CustomerRefundReason;
  notes?: string;
  amount_cents?: number;
}

/** Storage statuses of a refund row — the exact enum `order_refunds`
 *  persists (pending → under_review / approved → refunded; rejected and
 *  refunded are terminal). 'processing' is NOT a wire value — it is only
 *  the merchant Payments tab's collapsed label for under_review+approved. */
export type CustomerRefundStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'refunded';

/** True while a refund is anywhere in the OPEN pipeline — the same set the
 *  backend's duplicate guard (409) uses, so the "Request a refund" CTA and
 *  the in-flight pill can never disagree with the server. */
export const isRefundInFlight = (status?: string | null): boolean =>
  status === 'pending' || status === 'under_review' || status === 'approved';

/** Refund row returned by the refund-request endpoint. Status drives
 *  the in-flight pill the customer detail view shows. */
export interface CustomerRefundRow {
  id: number;
  order_id: number;
  reason: CustomerRefundReason;
  notes: string | null;
  amount_cents: number | null;
  status: CustomerRefundStatus;
  created_at: string;
  updated_at: string;
}

/**
 * Fetch a single customer-self order. The path segment can be either
 * the numeric primary key OR the human `order_number` (ORD-XXXX) —
 * `CustomerOrderDetailsView` passes the latter from the URL.
 */
export async function fetchMyCustomerOrder(orderIdOrNumber: number | string): Promise<{ order: CustomerOrderDetail }> {
  const token = getToken();
  const segment = encodeURIComponent(String(orderIdOrNumber));
  return authorizedGet<{ order: CustomerOrderDetail }>(`/customer/orders/${segment}`, token);
}

/* ===== Customer-facing driver profile ===== */

export interface CustomerDriverProfileVehicle {
  type: string | null;
  make: string | null;
  model: string | null;
  year: string | number | null;
  color: string | null;
  plate: string | null;
}

export interface CustomerDriverReview {
  id: number;
  rating: number;
  comment: string | null;
  tags: string[];
  /** Reviewer name reduced server-side to "First L." for privacy. */
  reviewer_name: string;
  created_at: string | null;
}

/**
 * Privacy-safe driver profile a customer sees when they tap their delivery
 * driver. Backend (`GET /customer/drivers/{id}`) is scoped to drivers the
 * customer actually had an order with and omits every sensitive field
 * (email, phone, earnings, tickets, flags, home address, live GPS). The
 * `avatar_url` is a relative `/storage/...` path — resolve with
 * `resolveDriverAvatarUrl` before use, like the order mappers do.
 */
export interface CustomerDriverProfile {
  driver: {
    id: number | string;
    name: string;
    avatar_url: string | null;
    rating: number | null;
    completed_deliveries: number;
    // Null when there's no underlying data to compute the rate from (e.g. a
    // new driver with no scheduled deliveries / no offers) — render as "—".
    on_time_rate: number | null;
    acceptance_rate: number | null;
    joined_date: string | null;
    vehicle: CustomerDriverProfileVehicle;
  };
  reviews: {
    summary: { total: number; average: number; distribution: Record<string, number> };
    recent: CustomerDriverReview[];
  };
}

export async function fetchCustomerDriverProfile(driverId: number | string): Promise<CustomerDriverProfile> {
  const token = getToken();
  const segment = encodeURIComponent(String(driverId));
  return authorizedGet<CustomerDriverProfile>(`/customer/drivers/${segment}`, token);
}

/**
 * Live position of the driver assigned to one of the signed-in
 * customer's orders. Same resolution order the merchant uses on the
 * deliveries page: live GPS when the driver is online and broadcasting,
 * otherwise the driver's saved home address (with `is_live: false` so
 * the UI can render an "offline" pin instead of a moving driver
 * marker). Returns `position: null` when no driver is assigned, or the
 * driver has no live position and no home address on file.
 *
 * Polled by CustomerOrderDetailsView every ~10s while an order is in
 * flight.
 */
export interface CustomerOrderDriverPosition {
  lat: number;
  lng: number;
  heading: number | null;
  speed: number | null;
  status: string;
  vehicle_type: string | null;
  last_location_at: string | null;
  /** True for live GPS, false when we fell back to the home address. */
  is_live: boolean;
}

export async function fetchCustomerOrderDriverPosition(
  orderIdOrNumber: number | string,
): Promise<{ position: CustomerOrderDriverPosition | null }> {
  const token = getToken();
  const segment = encodeURIComponent(String(orderIdOrNumber));
  return authorizedGet<{ position: CustomerOrderDriverPosition | null }>(
    `/customer/orders/${segment}/driver-position`,
    token,
  );
}

/**
 * Compact map payload for the shared `DeliveryMap` (viewerRole=customer).
 * Same shape the merchant + driver endpoints return — DeliveryMap
 * renders identically across all three roles, only the overlay copy
 * adapts. Customer access is scoped server-side by email/phone match
 * so a signed-in customer can only see their own orders.
 */
export async function fetchCustomerOrderMapData(orderIdOrNumber: number | string): Promise<OrderMapData> {
  const token = getToken();
  const segment = encodeURIComponent(String(orderIdOrNumber));
  return authorizedGet<OrderMapData>(`/customer/orders/${segment}/map-data`, token);
}

/**
 * Server-stored review record returned by the submit endpoint. Mirrors
 * the `DeliveryReviewService::format()` shape so the same row can be
 * surfaced on either the driver or merchant side without remapping.
 */
export interface CustomerOrderReviewRecord {
  id: number;
  rating: number;
  comment: string | null;
  tags: string[];
  order_id: number;
  order_number: string | null;
  customer_name: string | null;
  created_at: string | null;
}

/**
 * Submit a customer's post-delivery review for an order.
 * `orderId` is the numeric primary key — the backend validator pulls the
 * order through the tenant scope. `rating` is required (1-5); `comment`
 * is capped at 500 characters server-side; `tags` is an optional list of
 * short labels (max 40 chars each).
 */
export async function submitCustomerOrderReview(
  orderId: number,
  payload: { rating: number; comment?: string; tags?: string[] },
): Promise<{ review: CustomerOrderReviewRecord }> {
  const token = getToken();
  const body: Record<string, unknown> = { rating: payload.rating };
  if (payload.comment) body.comment = payload.comment;
  if (payload.tags && payload.tags.length > 0) body.tags = payload.tags;
  return authorizedPost<{ review: CustomerOrderReviewRecord }>(
    `/customer/orders/${orderId}/review`,
    token,
    body,
  );
}

/**
 * Merchant-side rating left FOR a customer against a completed order.
 * Mirrors `submitCustomerOrderReview` but points at the merchant
 * rate-customer endpoint. `rating` is required (1-5); `comment` is optional
 * (capped server-side); `tags` is an optional list of short labels.
 *
 * The backend answers 409 when this merchant has already rated the customer
 * for this order, and 422 when the order isn't completed or has no linked
 * customer — both surface as the thrown envelope message so the caller can
 * show "already rated" etc.
 */
export async function rateOrderCustomer(
  orderId: number,
  payload: { rating: number; comment?: string; tags?: string[] },
): Promise<{ rating: OrderCustomerRating }> {
  const token = getToken();
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { rating: payload.rating };
  if (payload.comment) body.comment = payload.comment;
  if (payload.tags && payload.tags.length > 0) body.tags = payload.tags;
  if (tenantId) body.tenant_id = tenantId;
  return authorizedPost<{ rating: OrderCustomerRating }>(
    `/platform/merchant/orders/${orderId}/rate-customer`,
    token,
    body,
  );
}

/**
 * Customer-initiated cancellation. Allowed only while the order hasn't
 * left the merchant (pending or assigned); past that the backend
 * answers with a 422. `reason` is optional and gets appended to the
 * order's notes with a `[Cancellation reason]` marker.
 *
 * `orderIdOrNumber` accepts either the numeric primary key OR the human
 * `order_number` (the cancel route resolves both, just like
 * `fetchMyCustomerOrder`).
 */
/** Preset cancellation reason codes the customer cancel modal exposes
 *  as quick-pick chips. Must mirror CustomerOrderController::CUSTOMER_CANCEL_REASONS
 *  on the backend so the validator accepts whatever the chip writes. */
export type CustomerCancelReasonCode =
  | 'changed_mind'
  | 'wrong_address'
  | 'taking_too_long'
  | 'driver_not_responding'
  | 'duplicate_order'
  | 'other';

export const CUSTOMER_CANCEL_REASON_LABELS: Record<CustomerCancelReasonCode, string> = {
  changed_mind: 'Changed my mind',
  wrong_address: 'Wrong address',
  taking_too_long: 'Taking too long',
  driver_not_responding: 'Driver not responding',
  duplicate_order: 'Duplicate order',
  other: 'Other',
};

export async function cancelCustomerOrder(
  orderIdOrNumber: number | string,
  payload?: { reasonCode?: CustomerCancelReasonCode; reason?: string } | string,
): Promise<{ order: CustomerOrderDetail }> {
  const token = getToken();
  const segment = encodeURIComponent(String(orderIdOrNumber));
  const body: Record<string, unknown> = {};
  // Backwards compat: the legacy signature accepted a bare string for
  // `reason`. Newer callers pass an object with `reasonCode` + `reason`.
  if (typeof payload === 'string') {
    if (payload.trim() !== '') body.reason = payload.trim();
  } else if (payload) {
    if (payload.reasonCode) body.reason_code = payload.reasonCode;
    if (payload.reason && payload.reason.trim() !== '') body.reason = payload.reason.trim();
  }
  const result = await authorizedPatch<{ order: CustomerOrderDetail }>(
    `/customer/orders/${segment}/cancel`,
    token,
    body,
  );
  // A wallet-paid order's money goes back to the wallet when it is cancelled.
  notifyWalletChanged();
  return result;
}

/**
 * Add a driver tip to a delivered order.
 *
 * `amountCents` is the absolute tip value (not an increment) in cents.
 * Backend enforces a single-tip rule — once `tip_cents` is set to a
 * positive value the endpoint answers 409. The accepted window is 7
 * days after `delivered_at`. Returns the updated order with the new
 * `tip_cents` + a refreshed `fee_components` block.
 *
 * `orderIdOrNumber` accepts either the numeric primary key OR the
 * human `order_number` so callers from either the list (id) or the
 * detail route (order_number) work without conversion.
 */
export async function tipCustomerOrder(
  orderIdOrNumber: number | string,
  amountCents: number,
): Promise<CustomerOrderDetail> {
  const token = getToken();
  const segment = encodeURIComponent(String(orderIdOrNumber));
  const path = `/customer/orders/${segment}/tip`;
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'PATCH',
    headers: authHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ amount_cents: amountCents } as CustomerOrderTipPayload),
  }, { label: `orders patch ${path}` });
  const payload = await parseApiEnvelope<{ order: CustomerOrderDetail } | CustomerOrderDetail>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw envelopeError(payload);
  }
  // The endpoint emits either `{ order: ... }` (envelope-with-key form
  // matching `fetchMyCustomerOrder`) or a bare CustomerOrderDetail —
  // tolerate both so the helper works as the backend shape evolves.
  const data = payload.data as { order?: CustomerOrderDetail } & CustomerOrderDetail;
  return (data.order ?? data) as CustomerOrderDetail;
}

/**
 * File a refund request against the signed-in customer's order.
 *
 * Allowed when the order is delivered / cancelled / failed. Backend
 * answers 409 when a pending or processing refund already exists; the
 * caller should surface that message verbatim. `amount_cents` is
 * optional — omit for a full-order refund, pass a value for partial.
 *
 * Returns the created refund row so the caller can stash it / show the
 * in-flight pill without an extra fetch.
 */
export async function requestCustomerOrderRefund(
  orderIdOrNumber: number | string,
  payload: { reason: CustomerRefundReason; notes?: string; amountCents?: number },
): Promise<{ refund: CustomerRefundRow }> {
  const token = getToken();
  const segment = encodeURIComponent(String(orderIdOrNumber));
  const body: Record<string, unknown> = { reason: payload.reason };
  if (payload.notes && payload.notes.trim() !== '') body.notes = payload.notes.trim();
  if (typeof payload.amountCents === 'number') body.amount_cents = payload.amountCents;
  return authorizedPost<{ refund: CustomerRefundRow }>(
    `/customer/orders/${segment}/refund-request`,
    token,
    body,
  );
}

/**
 * Driver-side equivalent. Server-scoped to orders assigned to the
 * calling driver. Powers the shared DeliveryMap inside the driver app's
 * Deliveries pane.
 */
export async function fetchDriverOrderMapData(orderId: number): Promise<OrderMapData> {
  const token = getToken();
  return authorizedGet<OrderMapData>(`/driver/orders/${orderId}/map-data`, token);
}
