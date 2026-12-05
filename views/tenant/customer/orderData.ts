import { getAuthSession } from '../../../services/auth';
import type { OrderStatus } from '../../../services/orderStatus';
// Type-only import (erased at compile, so the orderData <-> orderDetails
// cycle is harmless) — reuse the exact driver shape the detail page renders
// so the list/cards driver cell stays consistent with the detail card.
import type { CustomerDriverInfo } from './orderDetails/types';

export type { CustomerDriverInfo };

// Any merchant-configured delivery-type key (the wizard's chips render the
// tenant's real list from /customer/delivery-rates). 'scheduled' is a
// reserved sentinel set only by the order-type card (Dispatch now vs
// Scheduled) — it is never offered as a speed chip. The legacy static keys
// ('standard' | 'express' | 'same_day') remain the offline fallback set.
export type CustomerDeliveryType = string;
export type CustomerPaymentMethod = 'cash' | 'card' | 'online' | 'other' | 'wallet';
export type CustomerOrderPriority = 'normal' | 'high' | 'urgent';
export type CustomerServiceType =
  | 'package'
  | 'documents'
  | 'food'
  | 'grocery'
  | 'bike_courier'
  | 'car_courier';

/**
 * Normalise any backend status string to the canonical order status the
 * customer surfaces now render — the full 5-step lifecycle (pending → assigned
 * → picked_up → in_transit → delivered), matching the merchant / driver /
 * public tracker. Legacy food-vertical interim states (`preparing` / `ready`)
 * collapse to the nearest canonical step so they still slot into the timeline.
 */
export const toCustomerOrderStatus = (raw: string | null | undefined): OrderStatus => {
  switch (raw) {
    case 'draft':
    case 'pending':
    case 'assigned':
    case 'picked_up':
    case 'in_transit':
    case 'delivered':
    case 'failed':
    case 'cancelled':
      return raw;
    default:
      // preparing / ready / unknown → nearest canonical step
      return 'pending';
  }
};

export interface CustomerOrder {
  id: number;
  orderNumber: string;
  date: string;
  status: OrderStatus;
  items: number;
  total: number;
  /** Persisted delivery charge from the backend. Optional so the
   *  legacy mock rows below stay valid; views fall back to deriving it
   *  from `total - items_subtotal` when undefined. */
  deliveryFee?: number;
  /** Items subtotal (`total - deliveryFee`), exposed by the backend
   *  alongside delivery_fee for convenience. */
  subtotal?: number;
  /** Snapshot of how the delivery fee was composed at order creation
   *  — base + distance + zone + surcharge lines. Optional because
   *  legacy rows pre-date the column; the receipt collapses to a
   *  single delivery-fee line when missing. */
  deliveryFeeBreakdown?: Array<{ label: string; amount: number }>;
  /** Convenience first-stop address (preserved for the table/card views
   *  that only show a single dropoff). For multi-stop orders use the
   *  `stops` array below. */
  address: string;
  /** Actual pickup address the merchant or customer set on the order.
   *  Falls back to "Store / merchant" in the modal when missing. */
  pickupAddress?: string | null;
  /** Multi-stop dropoff list. Length 0 or 1 → single-stop UI; length 2+
   *  → multi-stop UI lists every recipient + per-stop notes/schedule. */
  stops?: Array<{
    address: string;
    fullName?: string | null;
    phone?: string | null;
    notes?: string | null;
    scheduledAt?: string | null;
  }>;
  /** Full items list (name, qty) — exposed for the detail modal so it
   *  can render per-item rows instead of the rolled-up "Order items"
   *  summary. The numeric `items` field above stays as the count for
   *  the list/card views. */
  itemsList?: Array<{
    name: string;
    quantity: number;
    price?: number;
    description?: string | null;
    image?: string | null;
  }>;
  /** Order-level notes the customer typed in the wizard's Options step.
   *  Rendered as a free-form line in the detail modal alongside the
   *  errand `specialInstructions` below. */
  notes?: string | null;
  /** Service the customer picked in the wizard's first step (food /
   *  parcel / grocery / documents / bike_courier / car_courier). Parsed
   *  from `order_origin = customer:<service>`; null on legacy rows. */
  serviceType?: string | null;
  /** Tags on the order — the wizard Review-step picks (handling + reporting +
   *  custom) plus any merchant-added ones. Rendered as chips on the list
   *  cards/table, mirroring the merchant Orders table's Tags column. */
  tags?: string[];
  /** How the order is fulfilled. `store_pickup` = the customer collects at the
   *  store (no driver, no delivery leg); `takeaway` (default) is delivered.
   *  Drives the store-pickup-specific detail UI (no driver card / tracking). */
  fulfillmentType?: 'takeaway' | 'store_pickup';
  /** Whether the customer has already rated this delivery. Hides the
   *  row-level "Rate driver" action so a delivery is rated exactly once
   *  (the backend also rejects a repeat submission with 409). */
  hasReview?: boolean;
  /** Customer-set delivery instructions (the wizard's description /
   *  notes textarea). Rendered as a free-form line in the detail modal
   *  alongside the order-level `notes`. */
  specialInstructions?: string | null;
  /** Checkout toggles (contactless dropoff, fragile, notify, return if
   *  unavailable) rendered as a small badge row in the detail modal. */
  deliveryOptions?: {
    fragile?: boolean;
    contactlessDropoff?: boolean;
    notifyCustomer?: boolean;
    returnIfUnavailable?: boolean;
  } | null;
  driver: string | null;
  /** Rich driver subset (photo, vehicle, plate, rating) for the list/cards
   *  driver cell — same `CustomerDriverInfo` shape the detail card uses.
   *  Mapped from the API row by `apiOrderToLocal`; null until a driver is
   *  assigned. `driver` (name string) is kept for back-compat callers. */
  driverInfo?: CustomerDriverInfo | null;
  eta: string | null;
  /** Numeric companion to `eta` (traffic-adjusted minutes) from the shared
   *  useOrderRouteEta enrichment — drives the urgency color without
   *  re-parsing the display string. Null when no live route exists. */
  etaMinutes?: number | null;
  /** Road distance in km for this order, from the SAME shared
   *  `useOrderRouteEta` enrichment the merchant orders table uses — so the
   *  Distance shown to the customer is the same real number the merchant
   *  sees. Undefined/null when no route resolved (ended orders, rows without
   *  geocoded coords); surfaces render '-' rather than a fabricated value. */
  distanceKm?: number | null;
  /** True while `distanceKm` is a straight-line estimate (shown with "≈"). */
  distanceApproximate?: boolean;
  deliveryType: CustomerDeliveryType;
  /** Order-level scheduled instant (ISO) when `deliveryType === 'scheduled'`.
   *  Drives the "Scheduled · <date>, <time>" label on the list/card/detail so
   *  a scheduled order shows WHEN, not just that it's scheduled. Null/absent
   *  for on-demand orders and legacy rows. */
  scheduledAt?: string | null;
  paymentMethod: CustomerPaymentMethod;
  priority: CustomerOrderPriority;
  /** Driver tip in cents. Surfaced as a small "Tipped $X" pill on the
   *  list/card so the customer can see at a glance which past orders
   *  they already tipped on. 0 / null means no tip recorded. */
  tipCents?: number | null;
  /** Lite refund status used by the list/card badges. The detail modal
   *  reads the full refund object via OrderExtras. The OPEN pipeline
   *  (`pending` / `under_review` / `approved` — see isRefundInFlight)
   *  renders the amber "Refund pending" pill; terminal statuses fall
   *  through with no badge. */
  refundStatus?: 'pending' | 'under_review' | 'approved' | 'rejected' | 'refunded' | null;
  /** Public tracking URL for this order. The customer's detail page
   *  surfaces a Copy / share affordance so they can forward the link
   *  to a recipient (gift order) or paste it into their order history
   *  email. Empty string when the backend hasn't issued a token yet. */
  trackingUrl?: string;
  /** True when `fulfillment_type === 'store_pickup'` — the customer
   *  collects at the store, so there is no delivery leg: no driver, no
   *  live tracking, and the lifecycle reads "placed → picked up" instead
   *  of the 5-step delivery timeline. Absent/false = delivered order. */
  isStorePickup?: boolean;
  /** The store created this order for the customer: show the "Placed by the
   *  store" label and hide Cancel / Edit. */
  placedByStore?: boolean;
  /** Drafts only: whether the draft has somewhere to deliver to. False means
   *  it cannot be placed until an address is added, so "Place order" opens
   *  the wizard on it instead. Null/absent on placed orders and on payloads
   *  that predate draft editing (the server then has the final say). */
  draftHasDeliveryAddress?: boolean | null;
}

/**
 * Build the merchant prefix for customer-facing mock orders. Mirrors the
 * backend's #prefix-NNNN format ("Ice Age" → "ice"), falling back to
 * "ord" when the customer hasn't bound a tenant yet.
 */
const customerOrderPrefix = (): string => {
  const name = getAuthSession()?.tenant?.name ?? '';
  const letters = name.replace(/[^A-Za-z]/g, '');
  let prefix = letters.slice(0, 3).toLowerCase();
  while (prefix.length < 3) prefix += 'x';
  return prefix === 'xxx' ? 'ord' : prefix;
};

const mockNum = (n: number) => `#${customerOrderPrefix()}-${String(n).padStart(4, '0')}`;

export const mockCustomerOrders: CustomerOrder[] = [
  { id: 1, orderNumber: mockNum(10231), date: '2025-04-07 14:45', status: 'in_transit', items: 3, total: 54.20, address: '124 Oak Street', driver: 'Marcus J.', eta: '15 min', deliveryType: 'express', paymentMethod: 'card', priority: 'high' },
  { id: 2, orderNumber: mockNum(10229), date: '2025-04-07 13:15', status: 'pending', items: 2, total: 28.50, address: '124 Oak Street', driver: null, eta: '45 min', deliveryType: 'standard', paymentMethod: 'online', priority: 'normal' },
  { id: 3, orderNumber: mockNum(10212), date: '2025-03-24 12:30', status: 'delivered', items: 4, total: 72.00, address: '124 Oak Street', driver: 'Sarah K.', eta: null, deliveryType: 'same_day', paymentMethod: 'card', priority: 'normal' },
  { id: 4, orderNumber: mockNum(10198), date: '2025-03-22 17:00', status: 'delivered', items: 1, total: 15.75, address: '88 Elm Avenue', driver: 'Marcus J.', eta: null, deliveryType: 'standard', paymentMethod: 'cash', priority: 'normal' },
  { id: 5, orderNumber: mockNum(10187), date: '2025-03-20 09:15', status: 'cancelled', items: 2, total: 31.40, address: '124 Oak Street', driver: null, eta: null, deliveryType: 'scheduled', paymentMethod: 'online', priority: 'normal' },
  { id: 6, orderNumber: mockNum(10175), date: '2025-03-18 11:00', status: 'delivered', items: 5, total: 89.99, address: '500 Tech Avenue', driver: 'James L.', eta: null, deliveryType: 'express', paymentMethod: 'card', priority: 'urgent' },
  { id: 7, orderNumber: mockNum(10160), date: '2025-03-15 16:20', status: 'delivered', items: 2, total: 22.50, address: '124 Oak Street', driver: 'Sarah K.', eta: null, deliveryType: 'standard', paymentMethod: 'cash', priority: 'normal' },
  { id: 8, orderNumber: mockNum(10145), date: '2025-03-12 10:45', status: 'delivered', items: 3, total: 45.00, address: '88 Elm Avenue', driver: 'Marcus J.', eta: null, deliveryType: 'same_day', paymentMethod: 'online', priority: 'high' },
  { id: 9, orderNumber: mockNum(10130), date: '2025-03-10 14:30', status: 'delivered', items: 1, total: 12.99, address: '124 Oak Street', driver: 'James L.', eta: null, deliveryType: 'standard', paymentMethod: 'card', priority: 'normal' },
  { id: 10, orderNumber: mockNum(10118), date: '2025-03-08 09:00', status: 'delivered', items: 6, total: 102.50, address: '500 Tech Avenue', driver: 'Sarah K.', eta: null, deliveryType: 'scheduled', paymentMethod: 'online', priority: 'normal' },
  { id: 11, orderNumber: mockNum(10105), date: '2025-03-05 13:15', status: 'delivered', items: 2, total: 33.75, address: '124 Oak Street', driver: 'Marcus J.', eta: null, deliveryType: 'standard', paymentMethod: 'card', priority: 'normal' },
  { id: 12, orderNumber: mockNum(10090), date: '2025-03-02 18:00', status: 'delivered', items: 4, total: 67.20, address: '88 Elm Avenue', driver: 'James L.', eta: null, deliveryType: 'express', paymentMethod: 'cash', priority: 'high' },
];
