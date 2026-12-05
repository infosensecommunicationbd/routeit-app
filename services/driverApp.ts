/*
 * Audit - Driver self-service API client
 *   Wraps the /driver/* endpoints added alongside DriverAppController:
 *   profile, preferences, orders, status transitions, proof-of-delivery,
 *   documents, and reviews.
 */

import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import { prepareDriverDocumentUpload } from '../utils/imageUpload';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

/** Convert a relative `/storage/...` path returned by the API into an
 *  absolute URL pointing at the API host. Already-absolute URLs pass through. */
export function resolveDriverFileUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const host = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${host}${path.startsWith('/') ? '' : '/'}${path}`;
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
    ...extra,
  };
  if (session.tenant?.domain) headers['X-Tenant-Domain'] = session.tenant.domain;
  return headers;
}

/**
 * Failure of a driver-app request. `code` carries the API's stable
 * `error_code` when the endpoint sends one, so callers can branch on the
 * reason without matching on message text.
 */
export class DriverApiError extends Error {
  constructor(message: string, public readonly code?: string) {
    super(message);
    this.name = 'DriverApiError';
  }
}

async function jsonRequest<T>(method: string, path: string, body?: Record<string, unknown>): Promise<T> {
  const headers = authHeaders(body ? { 'Content-Type': 'application/json' } : {});
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  }, { label: `driver ${method.toLowerCase()} ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new DriverApiError(payload.message || 'Request failed', payload.error_code);
  }
  return payload.data as T;
}

async function multipartRequest<T>(
  path: string,
  form: FormData,
  method: string = 'POST',
  opts: { timeoutMs?: number } = {},
): Promise<T> {
  const headers = authHeaders();
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: form,
  }, { label: `driver ${method.toLowerCase()} ${path}`, timeoutMs: opts.timeoutMs });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data as T;
}

/**
 * Variant of jsonRequest for paginated list endpoints whose top-level
 * envelope is `{ success, data: T[], meta: {...} }` (Laravel resource
 * collection shape). Returns both halves so the caller can render rows
 * and page through. Mirrors how the merchant-side services unwrap
 * paginated responses, just shaped for the driver-app envelope.
 */
async function paginatedRequest<T>(path: string): Promise<{ data: T[]; meta: DriverPaginationMeta }> {
  const headers = authHeaders();
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers,
  }, { label: `driver get ${path}` });
  const payload = await parseApiEnvelope<T[]>(response) as
    & { success: boolean; message: string; data?: T[]; meta?: DriverPaginationMeta };
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }
  return {
    data: (payload.data ?? []) as T[],
    meta: payload.meta ?? { current_page: 1, last_page: 1, per_page: (payload.data ?? []).length, total: (payload.data ?? []).length },
  };
}

// ───────── Types ─────────

export interface DriverNotificationPreferences {
  new_job: boolean;
  earnings: boolean;
  customer_messages: boolean;
  promotions: boolean;
  system_updates: boolean;
  channel_push: boolean;
  channel_email: boolean;
  channel_sms: boolean;
}

export interface DriverAvailabilitySettings {
  auto_accept: boolean;
  voice_navigation: boolean;
  share_offline_location: boolean;
  max_distance_km: number;
  working_hours_start: string;
  working_hours_end: string;
  preferred_zones: string;
}

/**
 * A frozen copy of the vehicle fields taken the moment the merchant approved
 * them. Same flat `vehicle_*` spelling as the editable fields so the settings
 * form maps it 1:1. Null until the vehicle has been approved at least once.
 */
export interface DriverApprovedVehicle {
  vehicle_type: string | null;
  vehicle_make: string | null;
  vehicle_model: string | null;
  vehicle_year: string | null;
  vehicle_color: string | null;
  vehicle_plate: string | null;
  vehicle_fuel_type: string | null;
  vehicle_insurance_policy: string | null;
  vehicle_insurance_expiry: string | null;
}

export interface DriverProfile {
  id: number;
  user_id: number | null;
  /** Display name with the merchant's per-tenant driver-row name taking
   *  precedence over the global account name — the same rule the
   *  merchant roster uses (see DriverAppController::displayNameFields).
   *  The split fields are optional because payloads that pre-date them
   *  don't carry them; consumers fall back to splitting `name`. */
  name: string | null;
  first_name?: string | null;
  last_name?: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  status: string;
  /** Merchant-assigned delivery zones (read-only on the driver side — the
   *  merchant controls them). Distinct from the driver's own preferred zones
   *  in availability_settings. Empty array when none have been assigned. */
  zones: string[];

  /** The driver's tenant map provider (google_maps | mapbox | openstreetmap |
   *  here_maps | baidu_maps). Surfaced on `/driver/me` so the driver app's maps
   *  render the same provider the merchant configured. Defaults to
   *  `openstreetmap` server-side. */
  map_provider?: string | null;

  // Vehicle (extended)
  vehicle_type: string | null;
  vehicle_model: string | null;
  vehicle_plate: string | null;
  vehicle_make: string | null;
  vehicle_year: string | null;
  vehicle_color: string | null;
  vehicle_fuel_type: string | null;
  vehicle_insurance_policy: string | null;
  vehicle_insurance_expiry: string | null;
  vehicle_status: 'pending' | 'verified' | 'rejected' | null;
  vehicle_review_notes: string | null;
  /** The field set as the merchant last approved it — the driver's way back
   *  after saving an edit (saving keeps the approval but overwrites the only
   *  copy of the approved values). Optional because it rides on the vehicle
   *  block and is absent on payloads that pre-date it. */
  vehicle_approved_snapshot?: DriverApprovedVehicle | null;

  // Emergency contact
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;

  // Home / saved address - used as GPS fallback when driver hasn't sent a live ping
  home_address: string | null;
  home_latitude: number | null;
  home_longitude: number | null;
  // Structured parts so the Settings form re-hydrates its Country / State /
  // City / Postal fields (name strings + nnjeim/world FK ids).
  home_city: string | null;
  home_state: string | null;
  home_country: string | null;
  home_postal_code: string | null;
  home_country_id: number | null;
  home_state_id: number | null;
  home_city_id: number | null;

  // Preferences (JSON-backed)
  notification_preferences: DriverNotificationPreferences;
  availability_settings: DriverAvailabilitySettings;

  rating: number;
  completed_deliveries: number;
  acceptance_rate: number;
  on_time_rate: number;
  earnings_today: number;
  earnings_week: number;
  earnings_month: number;
  is_flagged: boolean;
  flag_reason: string | null;
  flagged_at: string | null;
  is_suspended: boolean;
  language: string | null;
  dark_mode: boolean;
  low_data_mode: boolean;
  biometric_enabled: boolean;
  onboarding_completed_at: string | null;
  /** When the driver joined this workspace (ISO 8601) — the same date the
   *  merchant detail shows as "Joined". Optional on legacy payloads. */
  joined_at?: string | null;
  /** Account verification — the merchant decision behind the portal gate.
   *  The `onboarding` block is what the app acts on; these let a surface say
   *  "verified on <date>" without re-deriving it. */
  is_verified?: boolean;
  verified_at?: string | null;

  /** Branch the merchant has them working from, plus their own pending request
   *  to move. The driver can ask; only the merchant can actually reassign. */
  location_id: number | null;
  location_name: string | null;
  requested_location_id: number | null;
  requested_location_name: string | null;
  location_request_status: DriverLocationRequestStatus;
  location_request_note: string | null;

  /** Drives the portal gate — see `DriverOnboarding`. */
  onboarding: DriverOnboarding;

  // ── Additive (merchant ↔ driver parity, 2026-09-09). Optional: absent on older payloads. ──
  /** Whether the driver has confirmed each contact channel (ISO 8601 or null).
   *  The merchant's driver detail badges these; the driver's Profile tab shows
   *  the same Verified / Unverified pill. */
  email_verified_at?: string | null;
  phone_verified_at?: string | null;
  /** Real, order-derived performance figures — see `DriverPerformanceStats`.
   *  Read this, not the legacy `rating` / `acceptance_rate` / `on_time_rate`
   *  numbers above (which fall back to drivers-table seed defaults), wherever
   *  a surface must show "—" until there is data. */
  performance?: DriverPerformanceStats | null;
}

/**
 * Performance figures computed from the driver's orders and reviews by the
 * same backend service the merchant's driver payload reads, so both sides show
 * one set of numbers. Each rate is null when there is nothing to measure yet
 * (no scheduled deliveries, no answered offers, no reviews).
 */
export interface DriverPerformanceStats {
  /** Live count of delivered orders. */
  completed_deliveries: number;
  /** Share of delivered scheduled orders that arrived within the SLA window. */
  on_time_rate: number | null;
  /** How many scheduled deliveries the on-time rate is measured over. */
  on_time_sample: number;
  /** Share of answered offers the driver accepted. */
  acceptance_rate: number | null;
  /** Offers answered (accepted + declined) the acceptance rate is measured over. */
  acceptance_sample: number;
  /** Review average to one decimal; null until the first review. */
  rating: number | null;
  reviews_total: number;
}

export type DriverLocationRequestStatus = 'pending' | 'approved' | 'declined' | null;

export interface DriverOnboardingRequirement {
  key: string;
  label: string;
  description: string;
  done: boolean;
  /** Settings tab that fixes it. */
  tab: string;
  /** True for the one requirement the driver can't action themselves
   *  (merchant approval) — the UI words it as "waiting on us", not a to-do. */
  blocked_by_review: boolean;
}

/**
 * Whether the driver may use the rest of the portal. Computed server-side on
 * every `/driver/me` so it can't go stale behind a deleted document or a
 * revoked approval. While `complete` is false the driver only sees the
 * verification flow (`/driver/verify`), never the dashboard.
 */
export interface DriverOnboarding {
  complete: boolean;
  /** Everything is submitted and only merchant verification is outstanding. */
  awaiting_review: boolean;
  completed_count: number;
  total_count: number;
  requirements: DriverOnboardingRequirement[];
}

export interface DriverBranchOption {
  id: number;
  name: string;
  address: string;
}

export interface DriverPreferences {
  language?: 'en' | 'km';
  dark_mode?: boolean;
  low_data_mode?: boolean;
  /** Whether the driver opted into TouchID/FaceID prompts on the mobile
   *  app. Persisted server-side so it survives device reinstalls. */
  biometric_enabled?: boolean;
  onboarding_completed?: boolean;
}

export type DriverOrderStatus = 'assigned' | 'picked_up' | 'in_transit' | 'delivered' | 'cancelled' | 'failed';

/** Handling toggles captured at order creation that the courier acts on.
 *  Structurally the driver-relevant subset of the merchant/customer
 *  `delivery_options` — `notify_customer` is merchant-internal and is never
 *  emitted here. Every key is optional: the backend only sends what was set. */
export interface DriverOrderDeliveryOptions {
  fragile?: boolean | null;
  contactless_dropoff?: boolean | null;
  return_if_unavailable?: boolean | null;
}

/** A single star rating with its optional comment + tag chips — the shape of
 *  both the driver's own customer rating and the customer's delivery review. */
export interface DriverOrderRatingSnapshot {
  rating: number;
  comment: string | null;
  tags: string[];
  created_at: string | null;
}

export interface DriverOrderStop {
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  customer_name?: string | null;
  phone?: string | null;
  status?: 'pending' | 'completed';
  completed_at?: string | null;
  /** Per-dropoff "Notes for driver" the merchant/customer set on this stop
   *  (gate code, unit, leave-at-door). The driver panel shows it beneath the
   *  stop address. */
  notes?: string | null;
  /** How the handoff happens at this stop — 'customer' | 'reception' |
   *  'safe_drop' | 'call_before_arrival'. Same value the merchant wizard set. */
  dropoff_type?: string | null;
  /** Whether the merchant requires proof of delivery at this stop. Distinct
   *  from the order-level OTP flow. */
  proof_required?: boolean;
}

export interface DriverOrder {
  id: number;
  order_number: string;
  status: DriverOrderStatus;
  assignment_status: string | null;
  /** Tenant currency (ISO 4217) this order's money is in — driver delivery
   *  history/earnings render in it. Absent on legacy payloads → callers use USD. */
  currency?: string | null;
  delivery_type: string;
  /** Order priority - drives the colored pill in the driver app's delivery
   *  detail header (red for urgent, amber for high, omitted for normal so we
   *  don't clutter the panel with noise). Defaults to `'normal'` on the
   *  backend when the merchant didn't set one. */
  priority?: 'normal' | 'high' | 'urgent' | null;
  /** Structured package details captured at order creation: weight,
   *  dimensions, type, and handling flags. Null on legacy
   *  orders or when the merchant skipped the section. Same shape the
   *  merchant + customer endpoints surface. */
  package_details?: {
    weight_kg?: number | null;
    length_cm?: number | null;
    width_cm?: number | null;
    height_cm?: number | null;
    volume_l?: number | null;
    package_type?: string | null;
    handling?: string[] | null;
  } | null;
  /** Reporting tags (Heavy, Perishable, Notify customer, …) the merchant set
   *  on the order — the same set shown on the merchant Tags section. */
  tags?: string[] | null;
  payment_method: string;
  total: number;
  /** Delivery charge persisted on the order. The driver app surfaces
   *  this on each assigned-order card so the driver can see what the
   *  trip pays out before deciding whether to accept. */
  delivery_fee: number;
  notes: string | null;
  /** Driver-facing instructions captured by the order wizard — the block the
   *  merchant detail labels "Driver instructions". Distinct from `notes`
   *  (dispatcher-facing). Absent on legacy payloads. */
  special_instructions?: string | null;
  /** Handling toggles the driver must act on. Whitelisted server-side — the
   *  merchant-internal "notify customer" flag never rides here. */
  delivery_options?: DriverOrderDeliveryOptions | null;
  /** Order manifest (name / quantity / price per line) — the same item list
   *  the merchant entered at creation and the customer sees on the receipt.
   *  Absent on legacy payloads. */
  items?: Array<{ name?: string | null; quantity?: number | null; price?: number | null }> | null;
  /** When a scheduled order is due (ISO 8601). Null for on-demand orders. */
  scheduled_at?: string | null;
  /** Cash to collect at the door for cash orders. Distinct from `total` —
   *  the merchant can set a different COD figure (partial prepayment etc.),
   *  so cash callouts must read THIS, falling back to total when absent. */
  cod_amount?: number | null;
  /** Free-text payment instructions for the 'other' payment method. */
  payment_details?: string | null;
  is_multi_stop: boolean;
  stops: DriverOrderStop[];
  customer: {
    name: string;
    phone: string | null;
    email: string | null;
    address: string | null;
    /** Customer profile photo URL when one is on file; null otherwise. The
     *  driver app renders it (card / panel / table / map pin) with initials as
     *  the fallback. Same shape the merchant + customer endpoints surface. */
    avatar: string | null;
    /** The customer's reputation rating (average of driver + merchant ratings,
     *  5.0 default for a fresh customer — mirrors how the driver's own rating
     *  reads). Null for walk-in / guest orders with no linked customer record;
     *  absent on legacy payloads. */
    rating?: number | null;
    /** How many ratings `rating` averages — the same `customers.rating_count`
     *  the merchant customer views show. Null for walk-in / guest orders. */
    rating_count?: number | null;
    /** Lifetime order count for the linked customer — drives the "New /
     *  Repeat customer" chip the merchant order detail shows. Null for
     *  walk-in / guest orders. */
    order_count?: number | null;
  };
  /** Whether this driver has already rated the customer for this order — the
   *  "Rate customer" CTA hides once true (the backend also 409s a second
   *  submission). Absent on legacy/mock payloads. */
  has_rated_customer?: boolean;
  /** The rating this driver (or the merchant on their behalf) left for the
   *  customer on this order — read back for the rated state. Only populated
   *  on the list feed (same eager-load gate as `has_rated_customer`). */
  my_customer_rating?: DriverOrderRatingSnapshot | null;
  /** The customer's review of THIS delivery — the same block the merchant
   *  sees on the order's driver card. Only populated on the list feed. */
  delivery_review?: DriverOrderRatingSnapshot | null;
  /** Pickup origin (warehouse / merchant) address. `stops` are the customer
   *  DROPOFFS, so the pickup label must read this, not stops[0]. */
  pickup_address: string | null;
  /** Pickup "Notes for driver" (loading bay, handoff, store instructions).
   *  Distinct from the order-level `notes`; shown on the pickup step. */
  pickup_notes?: string | null;
  pickup_latitude: number | null;
  pickup_longitude: number | null;
  dropoff_latitude: number | null;
  dropoff_longitude: number | null;
  assigned_at: string | null;
  picked_up_at: string | null;
  in_transit_at: string | null;
  delivered_at: string | null;
  /** Ended-run context — why, when and by whom a run was cancelled or
   *  failed. The merchant detail paints these as banners; the driver's
   *  history detail reads them for the same context. Null while on track. */
  cancellation_reason?: string | null;
  cancelled_by?: 'customer' | 'merchant' | 'driver' | null;
  cancelled_at?: string | null;
  failure_reason?: string | null;
  failure_notes?: string | null;
  failed_at?: string | null;
  pod_photo_url: string | null;
  pod_otp_required: boolean;
  pod_otp_verified_at: string | null;
  pod_geotag: { latitude: number; longitude: number } | null;
  pod_completed_at: string | null;
  created_at: string | null;
  /** Offer-state fields — populated only while `assignment_status` is
   *  'offered' / 'broadcasting'. Read by the active-offers surface to render
   *  the accept/decline prompt + countdown. */
  assignment_offer_expires_at?: string | null;
  accepted_at?: string | null;
  declined_at?: string | null;
  decline_reason?: string | null;
  seconds_to_expire?: number | null;
  /** 48-char tracking token the customer's tracking link is built from.
   *  Surfaced here so the driver app's deliveries pane can construct the
   *  same `/track/:token` URL it copies for sharing. */
  tracking_token: string | null;
  /** Per-delivery fee breakdown emitted by the backend's
   *  `DriverOrderService::format()`. Values are integer cents - divide by
   *  100 before formatting. `driver_take_cents` is the driver's take:
   *  `driver_share_percent` of the fee components (base + distance + weight)
   *  PLUS 100% of the tip — tips are never share-scaled, so it is NOT
   *  (base+distance+weight+tip) * the share. Never restate the share as a
   *  literal in UI copy; read it from `driver_share_percent` (via
   *  `resolveDriverSharePercent` in services/drivers.ts) so a rate change
   *  can't leave a caption lying.
   *  Optional because legacy orders + tenants without the new migration
   *  applied won't carry it. */
  fee_components?: {
    base_cents: number;
    distance_cents: number;
    weight_cents: number;
    tip_cents: number;
    driver_take_cents: number;
    /** The driver's percentage share of the fee components, emitted by
     *  `DriverOrderService::DRIVER_SHARE_PERCENT`. Absent on older payloads. */
    driver_share_percent?: number | null;
  } | null;
}

/** `vehicle_photo` is the open-ended gallery type. The four fixed-angle
 *  `vehicle_photo_*` values are legacy — still accepted and still rendered, but
 *  the web app no longer uploads them. */
export type DriverDocumentType = 'id_card' | 'drivers_license' | 'vehicle_registration' | 'vehicle_insurance' | 'vehicle_photo' | 'vehicle_photo_front' | 'vehicle_photo_back' | 'vehicle_photo_left' | 'vehicle_photo_right' | 'other';
export type DriverDocumentStatus = 'pending' | 'verified' | 'rejected';

export interface DriverDocumentRecord {
  id: number;
  doc_type: DriverDocumentType;
  label: string | null;
  file_url: string | null;
  mime_type: string | null;
  size_bytes: number;
  status: DriverDocumentStatus;
  review_notes: string | null;
  reviewed_at: string | null;
  expires_at: string | null;
  created_at: string | null;
}

export interface DeliveryReviewRecord {
  id: number;
  rating: number;
  comment: string | null;
  tags: string[];
  order_id: number;
  order_number: string | null;
  customer_name: string | null;
  created_at: string | null;
}

export interface DriverReviewsResponse {
  reviews: DeliveryReviewRecord[];
  pagination: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
  summary: {
    total: number;
    average: number;
    distribution: Record<string, number>;
  };
}

// ───────── Profile + preferences ─────────

export async function fetchDriverProfile(): Promise<DriverProfile> {
  const data = await jsonRequest<{ driver: DriverProfile }>('GET', '/driver/me');
  return data.driver;
}

/** Active branches the driver can ask to work from. */
export async function fetchDriverBranches(): Promise<DriverBranchOption[]> {
  const data = await jsonRequest<{ locations: DriverBranchOption[] }>('GET', '/driver/locations');
  return data.locations;
}

/** Ask to work from a branch, or pass null to withdraw the request. This never
 *  moves the driver — it notifies merchant ops, who approve or decline. */
export async function requestDriverBranch(locationId: number | null): Promise<{
  requested_location_id: number | null;
  requested_location_name: string | null;
  location_request_status: DriverLocationRequestStatus;
}> {
  return jsonRequest('PUT', '/driver/location-request', { location_id: locationId });
}

export async function updateDriverPreferences(prefs: DriverPreferences): Promise<{
  language: string | null;
  dark_mode: boolean;
  low_data_mode: boolean;
  biometric_enabled: boolean;
  onboarding_completed_at: string | null;
}> {
  return jsonRequest('PUT', '/driver/preferences', prefs as Record<string, unknown>);
}

/**
 * Update vehicle info for the signed-in driver. Status, zones and documents
 * stay merchant-controlled - every other vehicle field the driver-app
 * surfaces is editable here.
 */
export interface DriverVehicleUpdate {
  vehicle_type?: 'bicycle' | 'bike' | 'car' | 'van' | 'truck';
  vehicle_model?: string;
  vehicle_make?: string;
  vehicle_year?: string;
  vehicle_color?: string;
  /* Nullable because they don't exist on every vehicle type — a bicycle has no
   * plate, no fuel type and no insurance policy. Sending null clears the stored
   * value; omitting the key leaves it untouched. See `vehicleRequirements.ts`. */
  vehicle_plate?: string | null;
  vehicle_fuel_type?: string | null;
  vehicle_insurance_policy?: string | null;
  /** ISO date string (YYYY-MM-DD). */
  vehicle_insurance_expiry?: string | null;
  /** When true the backend sets vehicle_status='pending' and notifies merchant ops. */
  submit?: boolean;
}

export async function updateDriverVehicle(payload: DriverVehicleUpdate): Promise<{ driver: DriverProfile }> {
  return jsonRequest<{ driver: DriverProfile }>('PUT', '/driver/vehicle', payload as Record<string, unknown>);
}

/**
 * Driver-set presence. The merchant can already flip a driver's status from
 * their side; this is the driver's own switch for starting a shift or taking a
 * break.
 *
 * `online: false` pins them offline server-side; `true` is an ordinary
 * heartbeat, so presence resumes its derived behaviour (busy while carrying
 * work, idle as contact decays) rather than being frozen on.
 */
export async function setDriverPresence(online: boolean): Promise<{
  status: string;
  active_orders: number;
  last_seen_at: string | null;
}> {
  return jsonRequest('POST', '/driver/me/heartbeat', { online });
}

/**
 * Plain presence beat — "this device is still in contact". It carries no duty
 * statement (no `online` key), so a driver on a break stays on it; it only
 * keeps an on-duty driver from decaying to offline, and brings one who lost
 * the connection back once it returns.
 */
export async function sendDriverHeartbeat(): Promise<{
  status: string;
  active_orders: number;
  last_seen_at: string | null;
}> {
  return jsonRequest('POST', '/driver/me/heartbeat');
}

/** Allow the driver to set their own saved home address.
 *  Used as a GPS fallback on dispatch maps when the driver hasn't sent a live ping. */
export async function updateDriverHomeAddress(payload: {
  home_address?: string | null;
  home_latitude?: number | null;
  home_longitude?: number | null;
  home_city?: string | null;
  home_state?: string | null;
  home_country?: string | null;
  home_postal_code?: string | null;
  home_country_id?: number | null;
  home_state_id?: number | null;
  home_city_id?: number | null;
}): Promise<{
  home_address: string | null;
  home_latitude: number | null;
  home_longitude: number | null;
  home_city: string | null;
  home_state: string | null;
  home_country: string | null;
  home_postal_code: string | null;
  home_country_id: number | null;
  home_state_id: number | null;
  home_city_id: number | null;
}> {
  return jsonRequest('PUT', '/driver/home-address', payload as Record<string, unknown>);
}

/** Persist the driver's emergency contact (name + phone). */
export interface DriverEmergencyContactUpdate {
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
}

export async function updateDriverEmergencyContact(payload: DriverEmergencyContactUpdate): Promise<{ driver: DriverProfile }> {
  return jsonRequest<{ driver: DriverProfile }>('PUT', '/driver/emergency-contact', payload as Record<string, unknown>);
}

/** Persist the driver's notification channel preferences (JSON-backed). */
export async function updateDriverNotificationPreferences(
  prefs: Partial<DriverNotificationPreferences>,
): Promise<{ notification_preferences: DriverNotificationPreferences }> {
  return jsonRequest<{ notification_preferences: DriverNotificationPreferences }>(
    'PUT',
    '/driver/notifications',
    prefs as Record<string, unknown>,
  );
}

/** Persist the driver's availability + dispatch settings (JSON-backed). */
export async function updateDriverAvailabilitySettings(
  settings: Partial<DriverAvailabilitySettings>,
): Promise<{ availability_settings: DriverAvailabilitySettings }> {
  return jsonRequest<{ availability_settings: DriverAvailabilitySettings }>(
    'PUT',
    '/driver/availability',
    settings as Record<string, unknown>,
  );
}

/* ===== Driver bank accounts (self-service) ===== */

/** Saved payout destination kinds.
 *  bank            - ACH / wire transfer with account + routing numbers
 *  paypal          - PayPal email address
 *  card            - Debit / credit card (card_type carries the network key)
 *  digital_wallet  - Mobile wallet (Venmo, Cash App, Zelle, Wise, Wing, Bakong …)
 *  other           - Any other app/service */
export type DriverPayoutDestinationType = 'bank' | 'paypal' | 'card' | 'digital_wallet' | 'other';

export interface DriverBankAccount {
  id: number;
  driver_id: number;
  type: DriverPayoutDestinationType;
  holder_name: string;
  /** Institution or app name - "Chase", "PayPal", "Venmo", "Visa". */
  bank_name: string;
  account_number_masked: string;
  account_number_last4: string;
  /** For bank: routing/sort code. For card: expiry (MM/YY). Null otherwise. */
  routing_number: string | null;
  /** Bank branch or billing address (bank + card types). */
  address: string | null;
  /** Machine-readable card network key: visa, mastercard, amex, discover, unionpay, jcb. */
  card_type: string | null;
  is_default: boolean;
  /** Merchant verification stamp — set from the merchant's Drivers → detail →
   *  Payout methods review. Editing the account's identity fields clears it. */
  is_verified: boolean;
  verified_at: string | null;
  verified_by: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface DriverBankAccountInput {
  type?: DriverPayoutDestinationType;
  holder_name: string;
  bank_name: string;
  account_number: string;
  routing_number?: string;
  address?: string;
  card_type?: string;
  is_default?: boolean;
}

export async function fetchDriverBankAccounts(): Promise<DriverBankAccount[]> {
  const data = await jsonRequest<{ bank_accounts: DriverBankAccount[] }>('GET', '/driver/bank-accounts');
  return data.bank_accounts;
}

export async function createDriverBankAccount(payload: DriverBankAccountInput): Promise<DriverBankAccount> {
  const data = await jsonRequest<{ bank_account: DriverBankAccount }>(
    'POST',
    '/driver/bank-accounts',
    payload as unknown as Record<string, unknown>,
  );
  return data.bank_account;
}

export async function updateDriverBankAccount(
  accountId: number,
  patch: Partial<DriverBankAccountInput>,
): Promise<DriverBankAccount> {
  const data = await jsonRequest<{ bank_account: DriverBankAccount }>(
    'PATCH',
    `/driver/bank-accounts/${accountId}`,
    patch as Record<string, unknown>,
  );
  return data.bank_account;
}

export async function setDefaultDriverBankAccount(accountId: number): Promise<DriverBankAccount> {
  const data = await jsonRequest<{ bank_account: DriverBankAccount }>(
    'POST',
    `/driver/bank-accounts/${accountId}/set-default`,
  );
  return data.bank_account;
}

export async function deleteDriverBankAccount(accountId: number): Promise<void> {
  await jsonRequest<unknown>('DELETE', `/driver/bank-accounts/${accountId}`);
}

/** Upload a new avatar for the signed-in driver. The form field name must
 *  be `avatar` to match the controller validator. */
export async function uploadDriverProfileAvatar(file: File): Promise<{ driver: DriverProfile }> {
  const form = new FormData();
  form.append('avatar', file);
  return multipartRequest<{ driver: DriverProfile }>('/driver/avatar', form, 'POST');
}

/** Remove the signed-in driver's avatar. */
export async function deleteDriverProfileAvatar(): Promise<{ driver: DriverProfile }> {
  return jsonRequest<{ driver: DriverProfile }>('DELETE', '/driver/avatar');
}

/** Resolve a driver `avatar_url` from the API into an absolute URL the
 *  browser can fetch. Mirrors the helper used on the merchant side. */
export function resolveDriverProfileAvatarUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const host = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${host}${path.startsWith('/') ? '' : '/'}${path}`;
}

// ───────── Orders ─────────

export async function fetchDriverOrders(filter: 'today' | 'active' | 'completed' | 'all' = 'active'): Promise<DriverOrder[]> {
  const data = await jsonRequest<{ orders: DriverOrder[] }>('GET', `/driver/orders?filter=${filter}`);
  return data.orders;
}

/**
 * The driver's active deliveries together with the server's pick for "the
 * current delivery" (`current_order_id`): the one furthest along, not the
 * newest. Chosen server-side so the app's Home card and the web dashboard
 * cannot disagree. `currentOrderId` is null when nothing is active — and
 * against an older API that does not send the field, where callers fall back
 * to the same rule applied locally.
 */
export async function fetchDriverActiveOrders(): Promise<{ orders: DriverOrder[]; currentOrderId: number | null }> {
  const data = await jsonRequest<{ orders: DriverOrder[]; current_order_id?: number | null }>(
    'GET',
    '/driver/orders?filter=active',
  );
  return {
    orders: data.orders,
    currentOrderId: typeof data.current_order_id === 'number' ? data.current_order_id : null,
  };
}

/** Optional context sent with a status change. The API stores it as
 *  failure_reason / failure_notes when the status is `failed`. */
export interface DriverOrderStatusExtras {
  /** Max 120 characters. */
  reason?: string;
  /** Max 500 characters. */
  notes?: string;
}

export async function updateDriverOrderStatus(
  orderId: number,
  status: Exclude<DriverOrderStatus, 'assigned'>,
  extras?: DriverOrderStatusExtras,
): Promise<DriverOrder> {
  const body: Record<string, string> = { status };
  const reason = extras?.reason?.trim().slice(0, 120);
  const notes = extras?.notes?.trim().slice(0, 500);
  if (reason) body.reason = reason;
  if (notes) body.notes = notes;
  const data = await jsonRequest<{ order: DriverOrder }>('PATCH', `/driver/orders/${orderId}/status`, body);
  return data.order;
}

/** Preset cancellation reason codes the driver cancel modal exposes.
 *  Must mirror DriverAppController::DRIVER_CANCEL_REASONS on the
 *  backend so the validator accepts the value the chip writes. */
export type DriverCancelReasonCode =
  | 'customer_unreachable'
  | 'address_inaccessible'
  | 'vehicle_issue'
  | 'personal_emergency'
  | 'safety_concern'
  | 'other';

export const DRIVER_CANCEL_REASON_LABELS: Record<DriverCancelReasonCode, string> = {
  customer_unreachable: 'Customer unreachable',
  address_inaccessible: 'Address inaccessible',
  vehicle_issue: 'Vehicle issue',
  personal_emergency: 'Personal emergency',
  safety_concern: 'Safety concern',
  other: 'Other',
};

/**
 * Driver-initiated cancel after accept. Only allowed while the order
 * is in `assigned` (driver hasn't picked up yet). Backend returns the
 * updated order so the caller can refresh local state without a
 * second fetch.
 */
export async function cancelDriverOrder(
  orderId: number,
  payload: { reasonCode?: DriverCancelReasonCode; reason?: string },
): Promise<DriverOrder> {
  const body: Record<string, unknown> = {};
  if (payload.reasonCode) body.reason_code = payload.reasonCode;
  if (payload.reason && payload.reason.trim() !== '') body.reason = payload.reason.trim();
  const data = await jsonRequest<{ order: DriverOrder }>('POST', `/driver/orders/${orderId}/cancel`, body);
  return data.order;
}

// ───────── Job offers (accept / decline) ─────────

/** Reason codes the decline-offer endpoint accepts
 *  (DriverAppController::declineOffer validator). Distinct from the
 *  post-accept cancel reasons. */
export type DriverOfferDeclineReason =
  | 'too_far'
  | 'too_busy'
  | 'vehicle_unsuitable'
  | 'safety_concern'
  | 'other';

export const DRIVER_OFFER_DECLINE_REASON_LABELS: Record<DriverOfferDeclineReason, string> = {
  too_far: 'Too far',
  too_busy: 'Too busy',
  vehicle_unsuitable: 'Vehicle unsuitable',
  safety_concern: 'Safety concern',
  other: 'Other',
};

/** Orders currently offered to (or broadcast to) this driver, awaiting an
 *  accept/decline. Same DriverOrder shape as the active feed plus the offer
 *  countdown fields. */
export async function fetchActiveOffers(): Promise<DriverOrder[]> {
  const data = await jsonRequest<{ offers: DriverOrder[] }>('GET', '/driver/active-offers');
  return data.offers ?? [];
}

/** Accept an offered/broadcast order. The backend race-guards this and throws
 *  (409) when the offer was already taken/expired — the caller should drop it
 *  from the queue on any error. Resolves to the claimed order on success. */
export async function acceptOffer(orderId: number): Promise<DriverOrder | null> {
  const data = await jsonRequest<{ order: DriverOrder | null }>('POST', `/driver/orders/${orderId}/accept`, {});
  return data.order ?? null;
}

/** Decline an offered order with a reason (+ optional free-text notes). */
export async function declineOffer(orderId: number, reason: DriverOfferDeclineReason, notes?: string): Promise<void> {
  const body: Record<string, unknown> = { reason };
  if (notes && notes.trim() !== '') body.notes = notes.trim();
  await jsonRequest('POST', `/driver/orders/${orderId}/decline`, body);
}

export async function completeDriverStop(orderId: number, stopIndex: number, latitude?: number, longitude?: number): Promise<DriverOrder> {
  const data = await jsonRequest<{ order: DriverOrder }>('POST', `/driver/orders/${orderId}/stops/complete`, {
    stop_index: stopIndex,
    latitude,
    longitude,
  });
  return data.order;
}

// ───────── Proof of delivery ─────────

/**
 * Ask for the customer's delivery code to be sent to them again. The code
 * never comes back to the driver — `sent` only says whether a message went
 * out (false when one was sent moments ago).
 */
export async function resendDeliveryCode(orderId: number): Promise<{ sent: boolean }> {
  const data = await jsonRequest<{ order_id: number; sent?: boolean }>('POST', `/driver/orders/${orderId}/otp/request`, {});
  return { sent: data.sent !== false };
}

export async function verifyDeliveryOtp(orderId: number, code: string): Promise<{ verified_at: string }> {
  return jsonRequest('POST', `/driver/orders/${orderId}/otp/verify`, { code });
}

export async function submitProofOfDelivery(orderId: number, photo: Blob | null, latitude: number | null, longitude: number | null): Promise<DriverOrder> {
  const form = new FormData();
  if (photo) form.append('photo', photo, 'pod.jpg');
  if (latitude !== null) form.append('latitude', String(latitude));
  if (longitude !== null) form.append('longitude', String(longitude));
  const data = await multipartRequest<{ order: DriverOrder }>(`/driver/orders/${orderId}/proof-of-delivery`, form);
  return data.order;
}

// ───────── Rate the customer ─────────

/** Driver rates the customer after a delivered order — the mirror of the
 *  customer's post-delivery driver review. One rating per order per driver:
 *  the backend answers 409 when this order's customer is already rated and
 *  422 when the order isn't delivered / has no linked customer; both messages
 *  surface verbatim to the dialog. Feeds the customer's reputation aggregate
 *  shown across the driver, merchant, and customer surfaces. */
export async function rateDriverOrderCustomer(
  orderId: number,
  payload: { rating: number; comment?: string; tags?: string[] },
): Promise<void> {
  await jsonRequest('POST', `/driver/orders/${orderId}/rate-customer`, payload);
}

// ───────── Documents ─────────

export async function fetchDriverDocuments(): Promise<DriverDocumentRecord[]> {
  const data = await jsonRequest<{ documents: DriverDocumentRecord[] }>('GET', '/driver/documents');
  return data.documents;
}

export async function uploadDriverDocument(
  docType: DriverDocumentType,
  file: File,
  label?: string,
  expiresAt?: string,
): Promise<DriverDocumentRecord> {
  // #52: same preparation as the merchant-side upload — vehicle photos
  // compressed under the server ceiling, HEIC / oversize documents
  // refused here with a clear message instead of an opaque failure.
  const prepared = await prepareDriverDocumentUpload(docType, file);
  const form = new FormData();
  form.append('doc_type', docType);
  form.append('file', prepared);
  if (label) form.append('label', label);
  if (expiresAt) form.append('expires_at', expiresAt);
  const data = await multipartRequest<{ document: DriverDocumentRecord }>(
    '/driver/documents', form, 'POST', { timeoutMs: 60_000 },
  );
  return data.document;
}

export async function deleteDriverDocument(documentId: number): Promise<void> {
  await jsonRequest('DELETE', `/driver/documents/${documentId}`);
}

// ───────── Reviews ─────────

export async function fetchDriverReviews(perPage = 20): Promise<DriverReviewsResponse> {
  return jsonRequest<DriverReviewsResponse>('GET', `/driver/reviews?per_page=${perPage}`);
}

// ───────── Activity log ─────────

/**
 * One entry in the driver's own activity log. Deliberately narrower than the
 * merchant's copy of the timeline: no `source`, no `actor`, and no staff
 * decisions — the backend composes this from the driver's activity alone.
 */
export interface DriverActivityEvent {
  id: string;
  type: 'shift_started' | 'status_changed' | 'order_assigned' | 'delivery_completed' | 'document_review';
  title: string;
  description: string;
  date: string;
}

export async function fetchDriverActivityLog(limit = 40): Promise<{ events: DriverActivityEvent[] }> {
  return jsonRequest<{ events: DriverActivityEvent[] }>('GET', `/driver/activity?limit=${limit}`);
}

// ───────── Earnings + payouts ─────────

/**
 * Snapshot the GET /driver/earnings/summary endpoint serves up: rolling
 * totals (today / week / month / lifetime) the driver can compare against
 * each other, plus a pending payout balance the Request payout modal
 * gates withdrawals against. Money values here are major units (decimal
 * dollars) - payouts + payout-requests use cents. Don't mix them.
 */
export interface DriverEarningsSummary {
  earned_today: number;
  earned_week: number;
  earned_month: number;
  earned_lifetime: number;
  pending_payout: number;
  /** Already-requested money still awaiting payout (Pending/Processing). */
  requested_pending: number;
  paid_lifetime: number;
  /** Authoritative lifetime count of rejected payout requests — filter- and
   *  pagination-independent, for the Earnings "Rejected" stat card. */
  rejected_requests: number;
  deliveries_today: number;
  deliveries_week: number;
  deliveries_month: number;
  currency: string;
  /** Real per-component split for the current month, summed from the driver's
   *  earning rows — actual customer tips and referral/manual bonuses, not the
   *  legacy 70/20/10 estimate. `delivery_fees + tips + bonuses` reconciles with
   *  `earned_month`. The merchant earnings tab reads the same figures. */
  breakdown: {
    delivery_fees: number;
    tips: number;
    bonuses: number;
    period: string;
  };
}

export type DriverPayoutStatus = 'Pending' | 'Processing' | 'Paid' | 'Rejected' | 'Cancelled';
export type DriverPayoutSource = 'auto_weekly' | 'manual_request';
export type DriverPayoutMethod = 'bank' | 'paypal' | 'card' | 'digital_wallet' | 'other' | 'wallet';

/** Where a payout is headed - a snapshot the backend returns on each
 *  request so both the driver and the merchant see the same destination. */
export interface PayoutDestination {
  type: string;
  label?: string | null;
  holder_name?: string | null;
  masked?: string | null;
  routing_number?: string | null;
  /** Merchant verification stamp for the saved destination. Absent on older
   *  payloads and on wallet payouts (no saved row) — only an explicit false
   *  should surface a "not verified" warning. */
  is_verified?: boolean;
}

/**
 * Scheduled payout row - emitted by the backend's auto-weekly job (one
 * row per period the driver had deliveries) and surfaced verbatim. The
 * amount is stored as cents so the FE must divide by 100 before
 * formatting.
 */
export interface Payout {
  id: number;
  period_start: string;
  period_end: string;
  amount_cents: number;
  currency: string;
  status: DriverPayoutStatus;
  source: DriverPayoutSource;
  deliveries_count: number;
  created_at: string;
}

/**
 * Driver-initiated withdrawal request. Lives in its own resource so the
 * audit trail (who approved / when / why rejected) is preserved even
 * after the payout settles. amount_cents is cents - same units rule as
 * Payout above.
 */
export interface PayoutRequest {
  id: number;
  requested_at: string;
  amount_cents: number;
  currency: string;
  status: DriverPayoutStatus;
  method: DriverPayoutMethod;
  bank_account_id?: number | null;
  destination?: PayoutDestination | null;
  reason?: string | null;
  decided_at?: string | null;
  decided_by_name?: string | null;
}

export type DriverEarningSource = 'delivery' | 'referral' | 'adjustment';

/**
 * One itemized earnings-ledger row — a per-delivery take, a referral bonus
 * (order_id null), or an adjustment. amount_cents is cents. Lets the Earnings
 * view explain a driver's balance line by line (incl. referral rewards, which
 * are otherwise invisible since they have no payout / delivery row).
 */
export interface EarningLedgerEntry {
  id: number;
  source: DriverEarningSource;
  order_id: number | null;
  order_number: string | null;
  /** The reference as a person reads it, already carrying exactly one "#". */
  order_ref?: string | null;
  amount_cents: number;
  currency: string;
  status: 'Pending' | 'Paid';
  breakdown: Record<string, number>;
  earned_at: string;
}

export interface DriverPaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface DriverPayoutFilters {
  status?: string;
  source?: string;
  date_from?: string;
  date_to?: string;
  per_page?: number;
  page?: number;
}

export interface DriverPayoutRequestFilters {
  status?: string;
  date_from?: string;
  date_to?: string;
  per_page?: number;
  page?: number;
}

export interface DriverEarningsLedgerFilters {
  status?: string;
  source?: DriverEarningSource;
  date_from?: string;
  date_to?: string;
  per_page?: number;
  page?: number;
}

export interface SubmitPayoutRequestPayload {
  amount_cents: number;
  method: DriverPayoutMethod;
  bank_account_id?: number;
  note?: string;
}

function buildDriverQueryString(filters: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    sp.set(key, String(value));
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

/** Lifetime/period totals + pending-payout balance for the signed-in driver. */
export async function fetchDriverEarningsSummary(): Promise<DriverEarningsSummary> {
  return jsonRequest<DriverEarningsSummary>('GET', '/driver/earnings/summary');
}

/** Scheduled payouts (paginated). Filters mirror the backend query params. */
export async function fetchDriverPayouts(
  filters: DriverPayoutFilters = {},
): Promise<{ data: Payout[]; meta: DriverPaginationMeta }> {
  const qs = buildDriverQueryString({
    status: filters.status,
    source: filters.source,
    date_from: filters.date_from,
    date_to: filters.date_to,
    per_page: filters.per_page,
    page: filters.page,
  });
  return paginatedRequest<Payout>(`/driver/payouts${qs}`);
}

/** Driver-initiated payout requests (paginated). */
export async function fetchDriverPayoutRequests(
  filters: DriverPayoutRequestFilters = {},
): Promise<{ data: PayoutRequest[]; meta: DriverPaginationMeta }> {
  const qs = buildDriverQueryString({
    status: filters.status,
    date_from: filters.date_from,
    date_to: filters.date_to,
    per_page: filters.per_page,
    page: filters.page,
  });
  return paginatedRequest<PayoutRequest>(`/driver/payout-requests${qs}`);
}

/** Itemized earnings ledger (paginated) — per-delivery takes + referral bonuses. */
export async function fetchDriverEarningsLedger(
  filters: DriverEarningsLedgerFilters = {},
): Promise<{ data: EarningLedgerEntry[]; meta: DriverPaginationMeta }> {
  const qs = buildDriverQueryString({
    status: filters.status,
    source: filters.source,
    date_from: filters.date_from,
    date_to: filters.date_to,
    per_page: filters.per_page,
    page: filters.page,
  });
  return paginatedRequest<EarningLedgerEntry>(`/driver/earnings/ledger${qs}`);
}

/**
 * Submit a new withdrawal request. The server returns 422 with a
 * human-readable message when the pending balance is insufficient or
 * the chosen bank account is missing - surface `error.message` to the
 * user instead of swallowing.
 */
export async function submitDriverPayoutRequest(payload: SubmitPayoutRequestPayload): Promise<PayoutRequest> {
  const body: Record<string, unknown> = {
    amount_cents: payload.amount_cents,
    method: payload.method,
  };
  if (payload.bank_account_id !== undefined) body.bank_account_id = payload.bank_account_id;
  if (payload.note !== undefined) body.note = payload.note;
  // Backend wraps the row in { payout_request: ... } (same as the merchant
  // side) — unwrap it so callers get a real PayoutRequest, not { payout_request }.
  const data = await jsonRequest<{ payout_request: PayoutRequest }>('POST', '/driver/payout-requests', body);
  return data.payout_request;
}

/** Cancel a pending payout request. 422 when the request is no longer cancellable. */
export async function cancelDriverPayoutRequest(id: number): Promise<PayoutRequest> {
  const data = await jsonRequest<{ payout_request: PayoutRequest }>('POST', `/driver/payout-requests/${id}/cancel`);
  return data.payout_request;
}
