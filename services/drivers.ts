import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import { prepareDriverDocumentUpload } from '../utils/imageUpload';

// ----- Types -----

export type DriverStatus = 'online' | 'offline' | 'busy' | 'idle' | 'available';
export type DriverVehicleType = 'bicycle' | 'bike' | 'car' | 'van' | 'truck';
export type DriverRegisteredBy = 'self' | 'merchant';

export interface ApiDriverVehicle {
  type: DriverVehicleType;
  make: string;
  model: string;
  year: string;
  color: string;
  plate: string;
  fuel_type: string;
}

export interface ApiDriverEarnings {
  today: number;
  week: number;
  month: number;
}

/**
 * Driver share of an order's delivery-fee components, as a percentage.
 *
 * The backend (`DriverOrderService::DRIVER_SHARE_PERCENT`) owns the real
 * value and now ships it on every payload as `driver_share_percent`. This
 * literal exists ONLY as the fallback for payloads minted before that field
 * landed — never caption a take from it when the payload carries its own.
 */
export const DEFAULT_DRIVER_SHARE_PERCENT = 80;

/**
 * The share to caption a driver take with. Reads the value off the order's
 * fee-components block, falling back to the constant above on older payloads.
 * Typed loosely on purpose so both the driver panel's `DriverPanelOrder` and
 * the delivery-history `DriverOrder` blocks can be handed straight in — the
 * latter doesn't declare `driver_share_percent` yet, so `driver_take_cents`
 * is listed as the shape anchor that keeps TS's weak-type check happy.
 */
export const resolveDriverSharePercent = (
  feeComponents: { driver_take_cents?: number; driver_share_percent?: number | null } | null | undefined,
): number => {
  const percent = Number(feeComponents?.driver_share_percent);
  return Number.isFinite(percent) && percent > 0 ? percent : DEFAULT_DRIVER_SHARE_PERCENT;
};

export type DriverDocumentStatus = 'pending' | 'verified' | 'rejected';

/**
 * Per-slot state for a compliance document, including the "nothing submitted
 * yet" case. Matches the slot vocabulary the driver documents panel renders —
 * `pending` means a file is on file awaiting merchant review, which is very
 * different from `not_uploaded`, and conflating the two is what made the
 * roster read 0 for drivers who had actually submitted.
 */
export type DriverDocumentSlotStatus = DriverDocumentStatus | 'not_uploaded';

/**
 * Status per compliance slot, keyed by the real `doc_type` values that a driver
 * upload writes to. The backend derives these from the driver_documents table,
 * so this always reflects what the driver actually submitted.
 *
 * Which of these four a given driver must supply depends on their vehicle type
 * (a bicycle courier needs identity only) — ask
 * `getVehicleRequirements(vehicleType).documents`, never assume all four.
 */
export interface ApiDriverDocuments {
  id_card: DriverDocumentSlotStatus;
  drivers_license: DriverDocumentSlotStatus;
  vehicle_insurance: DriverDocumentSlotStatus;
  vehicle_registration: DriverDocumentSlotStatus;
}

export interface ApiDriver {
  id: number;
  name: string;
  /** First name as stored on the driver row. Backend also keeps `users.name`
   *  mirrored to "first last" for any surface that still reads that field. */
  first_name?: string | null;
  last_name?: string | null;
  email: string | null;
  phone: string | null;
  email_verified_at: string | null;
  phone_verified_at: string | null;
  /** True while the account is still on a merchant-issued temporary
   *  password — the driver must set their own password at first login
   *  (the API confines that login to the change-password endpoint).
   *  Drives the "Temporary password" badge on the driver detail. */
  must_change_password?: boolean;
  /** When the current temporary password stops working (issued + 72h).
   *  Null once the driver has set their own password. */
  temp_password_expires_at?: string | null;
  /** Show-once: present ONLY on the create-driver and
   *  reissue-temporary-password responses when a fresh temporary password
   *  was issued. Never returned by reads — the merchant copies it from
   *  the reveal panel and hands it to the driver. */
  temporary_password?: string;
  /** Emergency contact the driver keyed in from their portal settings —
   *  surfaced read-only on the merchant detail so dispatch can reach someone
   *  when the driver is unreachable mid-route. */
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  avatar_url: string | null;
  status: DriverStatus;
  /** Flag / suspension state (DriverFlagController). `is_suspended` is the real
   *  suspension flag — distinct from `status: 'offline'` — and drives the driver
   *  app's account-suspended block + dispatch exclusion. `is_flagged` is set
   *  automatically when the driver's rating drops below 3.0. */
  is_flagged?: boolean;
  flag_reason?: string | null;
  flagged_at?: string | null;
  is_suspended?: boolean;
  suspended_at?: string | null;
  registered_by: DriverRegisteredBy;
  /** Branch the driver belongs to (null = tenant-wide). `location_name` is
   *  populated when the backend loaded the relation; the frontend can also
   *  map `location_id` to a name via the loaded branch list. */
  location_id?: number | null;
  location_name?: string | null;
  /** Branch the driver has asked to move to, pending a merchant decision. */
  requested_location_id?: number | null;
  requested_location_name?: string | null;
  location_request_status?: 'pending' | 'approved' | 'declined' | null;
  location_request_note?: string | null;
  vehicle: ApiDriverVehicle;
  /** Judgement on the VEHICLE alone — approved / rejected photos and details.
   *  Does not by itself grant the driver access to anything. */
  vehicle_status?: 'pending' | 'verified' | 'rejected' | null;
  vehicle_review_notes?: string | null;
  /** Insurance record the driver keyed in from their portal (policy number +
   *  expiry, YYYY-MM-DD). Read-only here — the driver maintains it. */
  vehicle_insurance_policy?: string | null;
  vehicle_insurance_expiry?: string | null;
  /** Account-level verification — the merchant decision that opens the driver
   *  portal. Until this is set the driver app confines them to Settings and
   *  Support. Set via verifyDriver / unverifyDriver, never through the edit
   *  form. `verified_by_name` is only populated on single-driver reads. */
  is_verified?: boolean;
  verified_at?: string | null;
  verified_by_name?: string | null;
  /** What the merchant should weigh before verifying: the driver's own
   *  onboarding checklist, minus the verification decision itself. Present on
   *  single-driver reads only (detail page, verify / unverify responses) —
   *  never on the roster. */
  verification_prerequisites?: DriverVerificationPrerequisites;
  /** Internal-only dispatcher notes and tags (merchant dashboard, never shown
   *  to the driver). Free-text notes plus up to 10 short labels for filtering
   *  / triage. */
  dispatcher_notes?: string | null;
  tags?: string[] | null;
  rating: number;
  completed_deliveries: number;
  acceptance_rate: number;
  on_time_rate: number;
  earnings: ApiDriverEarnings;
  zones: string[];
  documents: ApiDriverDocuments;
  avg_working_hours: number;
  active_orders: number;
  unresolved_tickets: number;
  last_active_date: string | null;
  current_latitude?: number | null;
  current_longitude?: number | null;
  last_location_at?: string | null;
  /** Presence heartbeat — last device contact (GPS ping or /me/heartbeat).
   *  Drives the backend's automatic online<->offline decay; surfaced so the
   *  driver detail can show "last seen". */
  last_seen_at?: string | null;
  /** Driver's home / base location - used as a fallback when the driver app
   *  hasn't reported live GPS yet. The merchant enters this when adding the
   *  driver; once the driver opens the app and broadcasts coords, the live
   *  position takes priority. */
  home_address?: string | null;
  home_latitude?: number | null;
  home_longitude?: number | null;
  /** @deprecated - backend keeps `default_*` aliases for backwards compat;
   *  new callers should read `home_*`. */
  default_address?: string | null;
  default_latitude?: number | null;
  default_longitude?: number | null;
  joined_date: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DriverVerificationRequirement {
  key: string;
  label: string;
  done: boolean;
}

export interface DriverVerificationPrerequisites {
  /** True when the driver has finished everything that is theirs to do. Not a
   *  hard gate on its own — softer items (home location, payout…) can be
   *  verified past; `missing_evidence` is the part that can't. */
  ready: boolean;
  outstanding_count: number;
  requirements: DriverVerificationRequirement[];
  /** Evidence still missing (identity documents, vehicle photos, profile
   *  photo), worded for the merchant. The API refuses to verify while this is
   *  non-empty. Absent on older payloads. */
  missing_evidence?: string[];
  /** The other hard gate: the API refuses to verify until the vehicle is
   *  approved (`vehicle_status === 'verified'`). Absent on older payloads. */
  vehicle_approved?: boolean;
}

export interface DriversPagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface DriversListResponse {
  drivers: ApiDriver[];
  pagination: DriversPagination;
}

export interface CreateDriverPayload {
  /** Either first_name + last_name (preferred) OR a single name string. */
  first_name?: string;
  last_name?: string;
  name?: string;
  email?: string;
  phone?: string;
  /** Merchant-set login password. Optional: when set, the new driver can
   *  sign in to the driver portal immediately; when omitted, the API emails
   *  a temporary password to a brand-new driver, or attaches an existing
   *  Routeit account unchanged. Sent as plaintext over HTTPS; hashed
   *  server-side by the User model's `hashed` cast. */
  password?: string;
  password_confirmation?: string;
  vehicle_type?: DriverVehicleType;
  vehicle_model?: string;
  vehicle_plate?: string;
  /** Branch to assign the driver to. Null/omitted = tenant-wide. */
  location_id?: number | null;
  zones?: string[];
  documents?: Partial<ApiDriverDocuments>;
  home_address?: string;
  home_latitude?: number | null;
  home_longitude?: number | null;
  /** Optional referral code attributing this driver to the referrer who
   *  shared it. Ignored server-side if unknown / a self-referral. */
  referral_code?: string;
}

export interface UpdateDriverPayload {
  first_name?: string;
  last_name?: string;
  name?: string;
  email?: string;
  phone?: string;
  /** Optional password reset by the merchant. Leave undefined / empty to
   *  keep the existing password unchanged. */
  password?: string;
  password_confirmation?: string;
  status?: DriverStatus;
  vehicle_type?: DriverVehicleType;
  vehicle_model?: string;
  vehicle_plate?: string;
  zones?: string[];
  documents?: Partial<ApiDriverDocuments>;
  vehicle_status?: 'pending' | 'verified' | 'rejected';
  vehicle_review_notes?: string;
  /** Internal dispatcher notes / tags (merchant-only). Tags: max 10 entries,
   *  each up to 50 chars — enforced client-side and server-side. */
  dispatcher_notes?: string | null;
  tags?: string[];
  /** Branch to assign the driver to. Null = clear (tenant-wide). */
  location_id?: number | null;
  /** Decision on a driver-initiated branch request. Approving copies their
   *  requested branch into `location_id` server-side — don't also send
   *  `location_id` for the same save. */
  location_request_status?: 'approved' | 'declined';
  location_request_note?: string | null;
  home_address?: string;
  home_latitude?: number | null;
  home_longitude?: number | null;
}

// ----- Internal helpers -----

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

function getSessionInfo(): { token: string; tenantId?: string; tenantDomain?: string } {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return { token: session.token, tenantId: session.tenant?.id, tenantDomain: session.tenant?.domain };
}

async function authorizedRequest<T>(
  method: string,
  path: string,
  body?: Record<string, unknown>
): Promise<T> {
  const { token, tenantDomain } = getSessionInfo();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const init: RequestInit = { method, headers };

  if (body) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    init,
    { label: `drivers ${method.toLowerCase()} ${path}` }
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data;
}

/** Client-side mirror of the backend `assignable=1` gate — the single source of
 *  truth for "can this driver be given a NEW order?" on the merchant side.
 *
 *  The API is the real enforcement point; every order-assignment roster pairs
 *  `fetchDrivers({ assignable: true })` with this filter so a cached response or
 *  an older API build that ignores the param still can't put an unassignable
 *  driver in a picker. An unverified driver is the case that actually bites:
 *  the driver portal is gated on verification, so they cannot open the
 *  deliveries screen and the order would strand on someone who never sees it.
 *
 *  Deliberately tests for the *negative* value rather than truthiness — a
 *  payload that omits these flags entirely must not empty the whole roster.
 *
 *  Note this is account state, not shift state: an `offline` driver is off
 *  shift, not unassignable, and stays pickable so merchants can pre-assign. */
export const isAssignableDriver = (driver: ApiDriver): boolean =>
  driver.is_suspended !== true && driver.is_verified !== false;

// ----- Exported API functions -----

export async function fetchDrivers(params?: {
  status?: string;
  vehicle_type?: string;
  search?: string;
  sort_by?: string;
  sort_dir?: string;
  per_page?: number;
  page?: number;
  trash?: 'active' | 'with' | 'only';
  /** Active branch - filters to drivers belonging to this branch.
   *  Omit / null = all branches. */
  location_id?: number | null;
  /** Order-assignment surfaces set this so blocked/suspended drivers are never
   *  returned for a NEW-order roster / reassign. The Drivers management list
   *  omits it (suspended drivers stay visible for reinstatement). */
  exclude_suspended?: boolean;
  /** Full "can this driver take a NEW order?" gate for assignment rosters —
   *  drops suspended, unverified, and archived drivers in one filter, matching
   *  the backend auto-dispatch candidate pool. Prefer this over
   *  `exclude_suspended` on any surface that assigns work: an unverified driver
   *  can't open the deliveries screen, so assigning to one strands the order. */
  assignable?: boolean;
}): Promise<DriversListResponse> {
  const { tenantId } = getSessionInfo();
  const searchParams = new URLSearchParams();
  if (tenantId) searchParams.set('tenant_id', tenantId);
  if (params?.location_id != null) searchParams.set('location_id', String(params.location_id));
  if (params?.status && params.status !== 'all') searchParams.set('status', params.status);
  if (params?.vehicle_type && params.vehicle_type !== 'all') searchParams.set('vehicle_type', params.vehicle_type);
  if (params?.search) searchParams.set('search', params.search);
  if (params?.sort_by) searchParams.set('sort_by', params.sort_by);
  if (params?.sort_dir) searchParams.set('sort_dir', params.sort_dir);
  if (params?.per_page) searchParams.set('per_page', String(params.per_page));
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.trash && params.trash !== 'active') searchParams.set('trash', params.trash);
  if (params?.exclude_suspended) searchParams.set('exclude_suspended', '1');
  if (params?.assignable) searchParams.set('assignable', '1');

  const qs = searchParams.toString();
  return authorizedRequest<DriversListResponse>(
    'GET',
    `/platform/merchant/drivers${qs ? '?' + qs : ''}`
  );
}

export async function fetchDriver(driverId: number): Promise<{ driver: ApiDriver }> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<{ driver: ApiDriver }>(
    'GET',
    `/platform/merchant/drivers/${driverId}${qs}`
  );
}

export async function createDriver(payload: CreateDriverPayload): Promise<{ driver: ApiDriver }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ driver: ApiDriver }>(
    'POST',
    '/platform/merchant/drivers',
    body
  );
}

export async function updateDriver(driverId: number, payload: UpdateDriverPayload): Promise<{ driver: ApiDriver }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ driver: ApiDriver }>(
    'PATCH',
    `/platform/merchant/drivers/${driverId}`,
    body
  );
}

/**
 * Merchant flag / suspension actions — set the real `is_suspended` / `is_flagged`
 * columns (DriverFlagController), which are distinct from the online/offline
 * `status` toggle. Suspending makes the driver app show its full-screen
 * "account suspended" block and excludes the driver from auto-dispatch;
 * reinstating clears it. clearDriverFlag clears an auto-flag (rating < 3.0).
 * Endpoints return only `{ driver_id, ... }`, so callers should refresh the
 * driver afterwards.
 */
export async function suspendDriver(driverId: number): Promise<{ driver_id: number; suspended_at: string | null }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ driver_id: number; suspended_at: string | null }>(
    'POST',
    `/platform/merchant/drivers/${driverId}/suspend`,
    body
  );
}

export async function reinstateDriver(driverId: number): Promise<{ driver_id: number }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ driver_id: number }>(
    'POST',
    `/platform/merchant/drivers/${driverId}/reinstate`,
    body
  );
}

/**
 * Merchant account-verification decision — the switch behind the driver-portal
 * gate. Verifying lets the driver out of Settings + Support and into the rest
 * of the app; unverifying puts them straight back, and the optional reason is
 * delivered to them as a notification so the lock isn't silent.
 *
 * Both return the full refreshed driver (same shape as the detail read), so
 * callers replace their copy rather than re-fetching.
 */
export async function verifyDriver(driverId: number): Promise<{ driver: ApiDriver }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ driver: ApiDriver }>(
    'POST',
    `/platform/merchant/drivers/${driverId}/verify`,
    body
  );
}

export async function unverifyDriver(driverId: number, reason?: string): Promise<{ driver: ApiDriver }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;
  if (reason?.trim()) body.reason = reason.trim();
  return authorizedRequest<{ driver: ApiDriver }>(
    'POST',
    `/platform/merchant/drivers/${driverId}/unverify`,
    body
  );
}

export async function clearDriverFlag(driverId: number): Promise<{ driver_id: number }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ driver_id: number }>(
    'POST',
    `/platform/merchant/drivers/${driverId}/clear-flag`,
    body
  );
}

/**
 * Driver self-service: post current GPS coordinates to the driver-app endpoint.
 * The signed-in user must be linked to the resolved tenant as a driver. The
 * merchant Deliveries map reads `current_latitude` / `current_longitude` from
 * the drivers list, so this is what makes the live marker move.
 */
export async function updateDriverLocation(payload: {
  latitude: number;
  longitude: number;
  heading?: number;
  speed?: number;
}): Promise<{ current_latitude: number; current_longitude: number; last_location_at: string | null }> {
  return authorizedRequest<{
    current_latitude: number;
    current_longitude: number;
    last_location_at: string | null;
  }>('POST', '/driver/me/location', payload as unknown as Record<string, unknown>);
}

export async function updateDriverStatus(driverId: number, status: DriverStatus): Promise<{ driver: ApiDriver }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { status };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ driver: ApiDriver }>(
    'PATCH',
    `/platform/merchant/drivers/${driverId}/status`,
    body
  );
}

export async function deleteDriver(driverId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedRequest<unknown>(
    'DELETE',
    `/platform/merchant/drivers/${driverId}${qs}`
  );
}

export async function bulkDeleteDrivers(driverIds: number[]): Promise<{ deleted: number }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ids: driverIds };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ deleted: number }>(
    'POST',
    '/platform/merchant/drivers/bulk-delete',
    body
  );
}

export async function restoreDriver(driverId: number): Promise<{ driver: ApiDriver }> {
  const { tenantId } = getSessionInfo();
  return authorizedRequest<{ driver: ApiDriver }>(
    'POST',
    `/platform/merchant/drivers/${driverId}/restore`,
    tenantId ? { tenant_id: tenantId } : undefined
  );
}

export async function forceDeleteDriver(driverId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedRequest<unknown>(
    'DELETE',
    `/platform/merchant/drivers/${driverId}/force${qs}`
  );
}

export function resolveDriverAvatarUrl(path: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const host = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${host}${path.startsWith('/') ? '' : '/'}${path}`;
}

export async function uploadDriverAvatar(driverId: number, file: File): Promise<{ driver: ApiDriver }> {
  const { token, tenantId, tenantDomain } = getSessionInfo();
  const formData = new FormData();
  formData.append('avatar', file);
  if (tenantId) formData.append('tenant_id', tenantId);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/merchant/drivers/${driverId}/avatar`,
    { method: 'POST', headers, body: formData },
    { label: `drivers post avatar` }
  );
  const payload = await parseApiEnvelope<{ driver: ApiDriver }>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Avatar upload failed');
  }
  return payload.data;
}

/**
 * Merchant-triggered password reset: sends a reset link to the driver's
 * email so they pick their own new password. Same flow as the public
 * /forgot-password endpoint, just initiated by the merchant.
 */
export async function sendDriverPasswordReset(driverId: number): Promise<{ email: string }> {
  const { tenantId } = getSessionInfo();
  return authorizedRequest<{ email: string }>(
    'POST',
    `/platform/merchant/drivers/${driverId}/send-password-reset`,
    tenantId ? { tenant_id: tenantId } : undefined,
  );
}

/**
 * Re-issue a temporary password for a driver who never activated (or
 * whose temporary password expired). The API only allows this while the
 * account is still in its temporary state — a driver who has set their
 * own password gets a 422 directing the merchant to the reset email
 * instead (a merchant must never overwrite a claimed account's
 * credential). On success the response's driver carries the new password
 * ONCE in `temporary_password`, plus the fresh `temp_password_expires_at`
 * (now + 72h); the old temporary password and all of the driver's
 * existing sessions are dead.
 */
export async function reissueDriverTemporaryPassword(driverId: number): Promise<{ driver: ApiDriver }> {
  const { tenantId } = getSessionInfo();
  return authorizedRequest<{ driver: ApiDriver }>(
    'POST',
    `/platform/merchant/drivers/${driverId}/reissue-temporary-password`,
    tenantId ? { tenant_id: tenantId } : undefined,
  );
}

export async function deleteDriverAvatar(driverId: number): Promise<{ driver: ApiDriver }> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<{ driver: ApiDriver }>(
    'DELETE',
    `/platform/merchant/drivers/${driverId}/avatar${qs}`
  );
}

/* ===== Driver documents (merchant-facing review surface) ===== */

/**
 * Document types the system accepts. Spec calls out license / insurance /
 * vehicle_registration as the headline trio, but the backend has carried
 * id_card and "other" since the table was created - we keep them in the
 * union so existing rows stay readable. UI surfaces only render the slots
 * each side cares about.
 */
export type DriverDocumentType =
  | 'drivers_license'
  | 'vehicle_insurance'
  | 'vehicle_registration'
  | 'id_card'
  // Open-ended vehicle photo gallery; the fixed-angle types below are legacy
  // rows the merchant still has to be able to review.
  | 'vehicle_photo'
  | 'vehicle_photo_front'
  | 'vehicle_photo_back'
  | 'vehicle_photo_left'
  | 'vehicle_photo_right'
  | 'other';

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
  driver?: { id: number; name: string; email: string | null; status: string };
}

/** A driver's saved payout destination as the merchant review surface sees
 *  it — masked identifiers plus the verification stamp. Mirrors the shape the
 *  driver's own Settings → Bank accounts tab reads. */
export interface MerchantDriverPayoutMethod {
  id: number;
  driver_id: number;
  type: string;
  holder_name: string;
  bank_name: string;
  account_number_masked: string;
  account_number_last4: string;
  routing_number: string | null;
  address: string | null;
  card_type: string | null;
  is_default: boolean;
  is_verified: boolean;
  verified_at: string | null;
  verified_by: string | null;
  created_at: string | null;
  updated_at: string | null;
}

/** List the payout methods a driver saved, for merchant review (masked). */
export async function fetchDriverPayoutMethods(driverId: number): Promise<MerchantDriverPayoutMethod[]> {
  const data = await authorizedRequest<{ bank_accounts: MerchantDriverPayoutMethod[] }>(
    'GET',
    `/platform/merchant/drivers/${driverId}/bank-accounts`
  );
  return data.bank_accounts;
}

/** Stamp a payout method verified — the standing decision the payouts queue
 *  surfaces before money moves to the destination. */
export async function verifyDriverPayoutMethod(driverId: number, accountId: number): Promise<MerchantDriverPayoutMethod> {
  const data = await authorizedRequest<{ bank_account: MerchantDriverPayoutMethod }>(
    'POST',
    `/platform/merchant/drivers/${driverId}/bank-accounts/${accountId}/verify`
  );
  return data.bank_account;
}

/** Withdraw a payout method's verification stamp. */
export async function unverifyDriverPayoutMethod(driverId: number, accountId: number): Promise<MerchantDriverPayoutMethod> {
  const data = await authorizedRequest<{ bank_account: MerchantDriverPayoutMethod }>(
    'POST',
    `/platform/merchant/drivers/${driverId}/bank-accounts/${accountId}/unverify`
  );
  return data.bank_account;
}

export async function fetchDriverDocumentRecords(driverId: number): Promise<DriverDocumentRecord[]> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  const data = await authorizedRequest<{ documents: DriverDocumentRecord[] }>(
    'GET',
    `/platform/merchant/drivers/${driverId}/documents${qs}`,
  );
  return data.documents;
}

/**
 * Merchant uploads a document on behalf of a driver. Same backend pipeline
 * as the driver-side upload but doesn't fire the "needs review"
 * notification - the merchant *is* the reviewer.
 */
export async function uploadDriverDocumentAsMerchant(
  driverId: number,
  docType: DriverDocumentType,
  file: File,
): Promise<DriverDocumentRecord> {
  const { token, tenantId, tenantDomain } = getSessionInfo();
  // #52: vehicle photos are compressed to fit the server ceiling and
  // hopeless files (HEIC, oversize documents) fail here with a clear
  // message instead of an opaque 413/422 from the server.
  const prepared = await prepareDriverDocumentUpload(docType, file);
  const form = new FormData();
  form.append('file', prepared);
  form.append('doc_type', docType);
  if (tenantId) form.append('tenant_id', tenantId);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/merchant/drivers/${driverId}/documents`,
    { method: 'POST', headers, body: form },
    { label: 'drivers post document' },
  );
  const payload = await parseApiEnvelope<{ document: DriverDocumentRecord }>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Document upload failed');
  }
  return payload.data.document;
}

/** One-click review: verify every pending document (identity docs + vehicle
 *  photos) for a driver. The backend may auto-verify the whole account when
 *  the vehicle is already approved — the returned `driver` reflects that. */
export async function verifyAllDriverDocuments(driverId: number): Promise<{
  verified_count: number;
  documents: DriverDocumentRecord[];
  driver: ApiDriver;
}> {
  return authorizedRequest<{ verified_count: number; documents: DriverDocumentRecord[]; driver: ApiDriver }>(
    'POST',
    `/platform/merchant/drivers/${driverId}/documents/verify-all`
  );
}

/** Review one document or vehicle photo. `pending` undoes an earlier decision
 *  (clears the review stamp, no driver notification); `rejected` needs a
 *  reason. Finishing the last pending item can auto-verify the account when
 *  the vehicle is already approved — the returned `driver` reflects that. */
export async function reviewDriverDocument(
  documentId: number,
  status: 'pending' | 'verified' | 'rejected',
  reviewNotes?: string,
): Promise<{ document: DriverDocumentRecord; driver: ApiDriver | null }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { status };
  if (reviewNotes) body.review_notes = reviewNotes;
  if (tenantId) body.tenant_id = tenantId;
  const data = await authorizedRequest<{ document: DriverDocumentRecord; driver?: ApiDriver | null }>(
    'POST',
    `/platform/merchant/drivers/documents/${documentId}/review`,
    body,
  );
  return { document: data.document, driver: data.driver ?? null };
}

/**
 * Remove a driver document (identity doc or vehicle photo). Distinct from a
 * rejection: rejecting keeps the record and asks the driver to re-shoot,
 * deleting drops it entirely — for one uploaded in error or superseded.
 */
export async function deleteDriverDocumentAsMerchant(driverId: number, documentId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedRequest<unknown>(
    'DELETE',
    `/platform/merchant/drivers/${driverId}/documents/${documentId}${qs}`,
  );
}

/**
 * Resolve a document `file_url` from the API into an absolute URL. Same
 * shape as resolveDriverAvatarUrl - the API returns `/storage/...` paths
 * that need to be prefixed with the API origin so the browser can load
 * them when the dashboard runs on a different host.
 */
export function resolveDriverDocumentUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const host = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${host}${path.startsWith('/') ? '' : '/'}${path}`;
}

export interface DispatchSettings {
  auto_assign_nearest: boolean;
  prioritize_highest_rated: boolean;
  round_robin: boolean;
  respect_zone_restrictions: boolean;
  /**
   * The driver's cut of an order's delivery fee (base + distance + weight), as
   * a whole percentage 0-100. The only non-boolean dispatch rule. Tips are
   * never scaled by it — 100% of a tip is always the driver's.
   *
   * The backend merges `DriverService::DEFAULT_DISPATCH_SETTINGS` into every
   * read and write, so this is always present on a response.
   */
  driver_share_percent: number;
  /**
   * Whether a driver must enter the customer's delivery code to complete an
   * order. Off unless the store switches it on. Optional because a save may
   * leave it out (the server keeps the stored value) and older API builds
   * predate it.
   */
  require_delivery_code?: boolean;
}

/** Whole-percent bounds the server enforces (DriverController 422s outside). */
export const MIN_DRIVER_SHARE_PERCENT = 0;
export const MAX_DRIVER_SHARE_PERCENT = 100;

/** Clamp a typed percentage into the server's accepted range, so the input
 *  can't submit a value the API is only going to reject. */
export const clampDriverSharePercent = (percent: number): number =>
  Math.min(MAX_DRIVER_SHARE_PERCENT, Math.max(MIN_DRIVER_SHARE_PERCENT, Math.round(percent)));

export async function fetchDispatchSettings(): Promise<{ dispatch_settings: DispatchSettings }> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<{ dispatch_settings: DispatchSettings }>(
    'GET',
    `/platform/merchant/drivers/dispatch-settings${qs}`
  );
}

export async function updateDispatchSettings(settings: Partial<DispatchSettings>): Promise<{ dispatch_settings: DispatchSettings }> {
  const { tenantId } = getSessionInfo();
  const body: Record<string, unknown> = { ...settings };
  if (tenantId) body.tenant_id = tenantId;
  return authorizedRequest<{ dispatch_settings: DispatchSettings }>(
    'PUT',
    '/platform/merchant/drivers/dispatch-settings',
    body
  );
}

/* ===== Stats ===== */

export interface ApiDriverStats {
  total: number;
  online: number;
  offline: number;
  busy: number;
  idle: number;
  available: number;
  avg_rating: number;
  avg_on_time: number;
  avg_acceptance: number;
  today_earnings: number;
  week_earnings: number;
  month_earnings: number;
}

export async function fetchDriverStats(params?: {
  /** Active branch - scopes the counts / averages / earnings totals to that
   *  branch's drivers. Omit / null = all branches (owner aggregate). */
  location_id?: number | null;
}): Promise<{ stats: ApiDriverStats }> {
  const { tenantId } = getSessionInfo();
  const searchParams = new URLSearchParams();
  if (tenantId) searchParams.set('tenant_id', tenantId);
  if (params?.location_id != null) searchParams.set('location_id', String(params.location_id));
  const qs = searchParams.toString();
  return authorizedRequest<{ stats: ApiDriverStats }>(
    'GET',
    `/platform/merchant/drivers/stats${qs ? '?' + qs : ''}`
  );
}

/* ===== Activity timeline ===== */

export type DriverActivityType =
  | 'delivery_completed'
  | 'order_assigned'
  | 'status_changed'
  | 'zone_entered'
  | 'break_started'
  | 'shift_started'
  /* Staff decisions taken on this driver — merchant timeline only. */
  | 'verification'
  | 'vehicle_review'
  | 'document_review'
  | 'suspension'
  | 'flag'
  | 'branch'
  | 'details_updated';

/** Who caused the event: the driver themselves, merchant staff, or the system
 *  (e.g. the automatic low-rating flag). */
export type DriverActivitySource = 'driver' | 'merchant' | 'system';

export interface ApiDriverActivityEvent {
  id: string;
  type: DriverActivityType;
  title: string;
  description: string;
  date: string;
  source: DriverActivitySource;
  /** Staff member who took the action. Null for driver/system events, and for
   *  staff decisions made before they were audit-logged. */
  actor: string | null;
}

export async function fetchDriverActivity(driverId: number, limit = 40): Promise<{ events: ApiDriverActivityEvent[] }> {
  const { tenantId } = getSessionInfo();
  const params = new URLSearchParams();
  if (tenantId) params.set('tenant_id', tenantId);
  params.set('limit', String(limit));
  return authorizedRequest<{ events: ApiDriverActivityEvent[] }>(
    'GET',
    `/platform/merchant/drivers/${driverId}/activity?${params.toString()}`
  );
}

/**
 * "Clear activity" — stamps a cutoff on the driver so timeline entries before
 * now are hidden (the feed is composed from live records, so nothing is
 * deleted). The cleared timeline restarts with an audit-logged "Activity
 * cleared" marker naming who did it.
 */
export async function clearDriverActivity(driverId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const params = new URLSearchParams();
  if (tenantId) params.set('tenant_id', tenantId);
  await authorizedRequest(
    'DELETE',
    `/platform/merchant/drivers/${driverId}/activity?${params.toString()}`
  );
}

/* ===== Earnings breakdown ===== */

export interface ApiDriverEarningsBreakdown {
  today: number;
  week: number;
  month: number;
  per_delivery: number;
  deliveries_this_month: number;
  completed_deliveries: number;
  breakdown: {
    base: number;
    tips: number;
    bonus: number;
  };
  split: {
    base_pct: number;
    tips_pct: number;
    bonus_pct: number;
  };
}

export async function fetchDriverEarnings(driverId: number): Promise<{ earnings: ApiDriverEarningsBreakdown }> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<{ earnings: ApiDriverEarningsBreakdown }>(
    'GET',
    `/platform/merchant/drivers/${driverId}/earnings${qs}`
  );
}

/* ===== Recent deliveries for one driver ===== */

export interface ApiDriverDelivery {
  id: number;
  order_number: string;
  customer_name: string | null;
  pickup_address: string | null;
  dropoff_address: string | null;
  status: string;
  total: number;
  /** The persisted delivery charge from the order - what this trip
   *  paid out. `earnings` is currently the same value (full delivery
   *  fee goes to the driver). Once tip/bonus columns land they'll be
   *  added on top. */
  delivery_fee: number;
  earnings: number;
  date: string;
  created_at: string;
}

export async function fetchDriverDeliveries(driverId: number, limit = 25): Promise<{ deliveries: ApiDriverDelivery[] }> {
  const { tenantId } = getSessionInfo();
  const params = new URLSearchParams();
  if (tenantId) params.set('tenant_id', tenantId);
  params.set('limit', String(limit));
  return authorizedRequest<{ deliveries: ApiDriverDelivery[] }>(
    'GET',
    `/platform/merchant/drivers/${driverId}/deliveries?${params.toString()}`
  );
}

/* ===== Per-order reviews for one driver ===== */

/** A single order review the customer left for this driver. Mirrors the
 *  backend DeliveryReviewService::format() shape. */
export interface ApiDriverReview {
  id: number;
  rating: number;
  comment: string | null;
  tags: string[];
  order_id: number;
  order_number: string | null;
  customer_name: string | null;
  created_at: string | null;
}

export interface ApiDriverReviewSummary {
  total: number;
  average: number;
  /** Count of reviews at each star level (keys "1".."5"). */
  distribution: Record<string, number>;
}

export interface DriverReviewsResponse {
  reviews: ApiDriverReview[];
  pagination: { current_page: number; last_page: number; per_page: number; total: number };
  summary: ApiDriverReviewSummary;
}

export async function fetchDriverReviews(driverId: number, perPage = 20): Promise<DriverReviewsResponse> {
  const { tenantId } = getSessionInfo();
  const params = new URLSearchParams();
  if (tenantId) params.set('tenant_id', tenantId);
  params.set('per_page', String(perPage));
  return authorizedRequest<DriverReviewsResponse>(
    'GET',
    `/platform/merchant/drivers/${driverId}/reviews?${params.toString()}`
  );
}

/**
 * Coerce a documents blob into the canonical slot shape. The backend now always
 * sends the full four-key payload derived from real uploads, so this is mostly
 * defensive: it still maps the legacy key names (`license` / `insurance` /
 * `background`) that older cached responses and pre-migration rows carry.
 *
 * Unknown or missing slots default to `not_uploaded`, not `pending` — the old
 * default claimed every driver had a file awaiting review when in fact nothing
 * had been submitted.
 */
const LEGACY_DOC_KEY_ALIASES: Record<string, keyof ApiDriverDocuments> = {
  license: 'drivers_license',
  insurance: 'vehicle_insurance',
  background: 'vehicle_registration',
};

export function coerceDocumentStatuses(input: unknown): ApiDriverDocuments {
  const out: ApiDriverDocuments = {
    id_card: 'not_uploaded',
    drivers_license: 'not_uploaded',
    vehicle_insurance: 'not_uploaded',
    vehicle_registration: 'not_uploaded',
  };
  if (!input || typeof input !== 'object') return out;
  const valid: DriverDocumentSlotStatus[] = ['not_uploaded', 'pending', 'verified', 'rejected'];
  for (const [rawKey, rawValue] of Object.entries(input as Record<string, unknown>)) {
    const key = LEGACY_DOC_KEY_ALIASES[rawKey] ?? (rawKey as keyof ApiDriverDocuments);
    if (!(key in out)) continue;
    if (typeof rawValue === 'boolean') {
      // Legacy bool: true meant verified, false meant "not done" — which under
      // the old three-state shape was recorded as `pending`, but genuinely
      // means nothing was submitted.
      out[key] = rawValue ? 'verified' : 'not_uploaded';
    } else if (typeof rawValue === 'string') {
      const lower = rawValue.toLowerCase().trim() as DriverDocumentSlotStatus;
      out[key] = valid.includes(lower) ? lower : 'not_uploaded';
    }
  }
  return out;
}
