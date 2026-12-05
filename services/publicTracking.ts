/*
 * Audit — Public tracking client
 *   Wraps the unauthenticated /track/{token}/* endpoints so the tracking page
 *   can be opened from an SMS / email deep link without a session.
 */

import { fetchWithDiagnostics, parseApiEnvelope } from './http';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

export interface PublicTrackedOrder {
  id: number;
  order_number: string;
  status: string;
  delivery_type: string;
  payment_method: string;
  total: number;
  /** Driver tip in cents. The `total` above is tip-EXCLUSIVE (the tip is a
   *  customer→driver transfer); surfaces add this back for a tip-inclusive
   *  total, matching the authenticated OrderSummaryCard. Optional — older
   *  payloads omit it; treat as 0. */
  tip_cents?: number;
  items: Array<{ name: string; quantity: number; price: number }>;
  customer: {
    name: string;
    phone: string | null;
    address: string | null;
    /** Customer photo for the dropoff map pin (absolute or `/storage/...`
     *  relative — absolutize before rendering). Optional: older payloads
     *  and guest customers don't carry one. */
    avatar_url?: string | null;
  };
  delivery_instructions: string | null;
  notes: string | null;
  /** How the order is fulfilled. A store pickup is collected by the customer
   *  at the store — no driver, no route, no delivery address — so the page
   *  shows the pickup lifecycle instead of the delivery one. Both fields are
   *  optional: an older API sends neither, and the order then reads as a
   *  delivery, exactly as it always has. Read them through
   *  `isPublicStorePickup` rather than testing either one directly. */
  is_store_pickup?: boolean;
  fulfillment_type?: 'takeaway' | 'store_pickup' | null;
  is_multi_stop: boolean;
  stops: Array<Record<string, unknown>>;
  pickup_latitude: number | null;
  pickup_longitude: number | null;
  dropoff_latitude: number | null;
  dropoff_longitude: number | null;
  otp_required: boolean;
  pod_photo_url: string | null;
  pod_completed_at: string | null;
  assigned_at: string | null;
  picked_up_at: string | null;
  in_transit_at: string | null;
  delivered_at: string | null;
  delivery_time: string | null;
  created_at: string | null;
}

/**
 * Whether a tracked order is collected at the store rather than delivered.
 * Either field says so; with neither present (an older API) the answer is no,
 * so the page keeps rendering the order as a delivery.
 */
export function isPublicStorePickup(
  order: Pick<PublicTrackedOrder, 'is_store_pickup' | 'fulfillment_type'>,
): boolean {
  return order.is_store_pickup === true || order.fulfillment_type === 'store_pickup';
}

export interface PublicTrackedMerchant {
  name: string | null;
  tagline: string | null;
  contact_phone: string | null;
  default_language: string;
  /** ISO 4217 currency code (tenant currency) for every money cell on the
   *  public tracking page. Optional — older payloads omit it; `formatMoney`
   *  falls back to USD. Defaults to `USD` server-side. */
  currency?: string | null;
  /** The tenant's IANA timezone — the clock the tracking timestamps render
   *  in, so dates read in merchant-local time rather than the anonymous
   *  visitor's browser zone. Optional — older payloads omit it; the date
   *  formatter falls back to the merchant default. Defaults to
   *  `America/New_York` server-side. */
  timezone?: string | null;
  /** The tenant's configured map provider (google_maps | mapbox |
   *  openstreetmap | here_maps | baidu_maps). Carried in the public payload so
   *  the unauthenticated tracking map renders the same provider the merchant
   *  picked in Settings — the public page can't read the merchant's hydrated
   *  localStorage store. Defaults to `openstreetmap` server-side. */
  map_provider?: string | null;
  /** Merchant logo for the pickup map pin (absolute or `/storage/...`
   *  relative — absolutize before rendering). Optional: older payloads
   *  and unbranded tenants don't carry one. */
  logo_url?: string | null;
  /** How this page should be branded. Resolved server-side against the
   *  merchant's plan, so an unentitled merchant's saved colours never reach
   *  the browser at all — read `applied` rather than testing whether the
   *  colours happen to be present. Absent on older payloads. */
  branding?: PublicTrackingBranding | null;
}

/** The merchant's brand on the tracking page, when their plan includes it. */
export interface PublicTrackingBranding {
  /** False means render Routeit. Every other field is null when it is. */
  applied: boolean;
  /** Portal name, falling back to the merchant's business name. */
  name: string | null;
  primary_color: string | null;
  accent_color: string | null;
  favicon_url: string | null;
  /** Whether to drop the "powered by Routeit" marks from this page. */
  hide_routeit_branding: boolean;
}

export interface PublicTrackedDriver {
  id: number;
  name: string;
  rating: number;
  vehicle_type: string | null;
  vehicle_plate: string | null;
  avatar_url: string | null;
  current_latitude: number | null;
  current_longitude: number | null;
  current_heading: number | null;
  current_speed_mps: number | null;
  last_location_at: string | null;
}

export interface PublicRefund {
  id: number;
  status: 'pending' | 'under_review' | 'approved' | 'rejected' | 'refunded';
  amount: number;
  reason: string;
  resolution_notes: string | null;
  created_at: string | null;
  reviewed_at: string | null;
}

export interface PublicTrackingPayload {
  order: PublicTrackedOrder;
  merchant: PublicTrackedMerchant;
  driver: PublicTrackedDriver | null;
  refund: PublicRefund | null;
  reviews: {
    driver_submitted: boolean;
    merchant_submitted: boolean;
    driver_rating: number | null;
    merchant_rating: number | null;
  };
  privacy_notice_url: string;
}

export class TrackingTokenInvalidError extends Error {
  constructor(message = 'Tracking link has expired or is invalid.') {
    super(message);
    this.name = 'TrackingTokenInvalidError';
  }
}

export class TrackingThrottledError extends Error {
  constructor(message = 'Too many attempts. Please wait a minute and try again.') {
    super(message);
    this.name = 'TrackingThrottledError';
  }
}

async function publicRequest<T>(method: string, path: string, body?: Record<string, unknown>): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const init: RequestInit = { method, headers };
  if (body) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, init, { label: `public ${method.toLowerCase()} ${path}` });
  if (response.status === 410) {
    throw new TrackingTokenInvalidError();
  }
  if (response.status === 429) {
    throw new TrackingThrottledError();
  }
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data as T;
}

export function fetchPublicTracking(token: string): Promise<PublicTrackingPayload> {
  return publicRequest<PublicTrackingPayload>('GET', `/track/${encodeURIComponent(token)}`);
}

/**
 * Look up an order's tracking token from the order number + the customer's
 * contact value (phone OR email). Used by the public lookup form at
 * `/track` so a customer who lost their SMS / email link can still reach
 * the tracking page.
 *
 * The backend returns the same generic "not found" error for every miss
 * (order doesn't exist, contact doesn't match, throttled) so we don't
 * leak whether a given order number exists. The caller renders that
 * message verbatim.
 */
export interface TrackingLookupResult {
  tracking_token: string;
}
export function lookupTrackingToken(order_number: string, contact: string): Promise<TrackingLookupResult> {
  return publicRequest<TrackingLookupResult>('POST', '/track/lookup', { order_number, contact });
}

export interface PublicDriverPosition {
  latitude: number | null;
  longitude: number | null;
  heading: number | null;
  speed: number | null;
  last_location_at: string | null;
  status: string | null;
  vehicle_type: string | null;
  order_status: string | null;
}
export function fetchPublicDriverPosition(token: string): Promise<PublicDriverPosition> {
  return publicRequest<PublicDriverPosition>('GET', `/track/${encodeURIComponent(token)}/driver-position`);
}

export interface PublicReceipt {
  order_number: string;
  merchant: { name: string | null; tagline: string | null };
  customer: { name: string | null; phone: string | null; address: string | null };
  items: Array<{ name: string; quantity: number; price: number }>;
  subtotal: number;
  /** Delivery charge persisted at order creation. Older receipts that
   *  pre-date this field will compute it from `total - subtotal`. */
  delivery_fee?: number;
  /** How the engine composed the delivery fee — base + distance +
   *  zones + surcharges. Empty array when the order pre-dates the
   *  breakdown column. */
  delivery_fee_breakdown?: Array<{ label: string; amount: number }>;
  /** Coupon discount applied at creation (dollars) + its code — its own
   *  receipt row, never part of the fee breakdown. */
  discount_amount?: number | null;
  discount_code?: string | null;
  total: number;
  /** Driver tip in cents. Added back onto `total` for a tip-inclusive receipt
   *  Total, and shown as its own 'Driver tip' line — matching the
   *  authenticated order summary. Optional — older receipts omit it; treat
   *  as 0. */
  tip_cents?: number;
  /** ISO 4217 currency code for every receipt money cell. Optional — older
   *  receipts omit it; `formatMoney` falls back to USD. */
  currency?: string | null;
  payment_method: string;
  delivered_at: string | null;
  pod_photo_url: string | null;
}
export function fetchPublicReceipt(token: string): Promise<PublicReceipt> {
  return publicRequest<{ receipt: PublicReceipt }>('GET', `/track/${encodeURIComponent(token)}/receipt`).then((d) => d.receipt);
}

export function submitPublicDriverRating(token: string, rating: number, comment?: string, tags?: string[]): Promise<void> {
  return publicRequest('POST', `/track/${encodeURIComponent(token)}/rate-driver`, { rating, comment, tags }) as unknown as Promise<void>;
}

export function submitPublicMerchantRating(token: string, rating: number, comment?: string): Promise<void> {
  return publicRequest('POST', `/track/${encodeURIComponent(token)}/rate-merchant`, { rating, comment }) as unknown as Promise<void>;
}

export function submitPublicRefundRequest(token: string, reason: string, notes?: string, amount?: number): Promise<{ refund: PublicRefund }> {
  return publicRequest('POST', `/track/${encodeURIComponent(token)}/request-refund`, { reason, notes, amount });
}

export function reportPublicIssue(
  token: string,
  payload: { category: 'wrong_item' | 'missing_item' | 'late_delivery' | 'driver_behavior' | 'other'; message: string; contact_email?: string; contact_phone?: string }
): Promise<{ ticket: { id: number; subject: string; status: string } }> {
  return publicRequest('POST', `/track/${encodeURIComponent(token)}/report-issue`, payload as unknown as Record<string, unknown>);
}

export function verifyPublicDeliveryOtp(token: string, code: string): Promise<{ verified_at: string }> {
  return publicRequest('POST', `/track/${encodeURIComponent(token)}/verify-otp`, { code });
}
