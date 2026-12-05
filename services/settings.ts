import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import { haversineDistanceKm } from './routing';
import { prepareImageForUpload } from '../utils/imageUpload';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

function getToken(): string {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return session.token;
}

function getTenantId(): string | undefined {
  return getAuthSession()?.tenant?.id;
}

function getTenantDomain(): string | undefined {
  return getAuthSession()?.tenant?.domain;
}

/**
 * Resolve a logo/avatar URL returned by the API into an absolute URL we can render.
 * The API returns either:
 *  - an absolute http(s) URL (e.g. for externally-hosted logos) → used as-is,
 *  - a relative path like "/storage/tenants/abc/logo/xxx.png" → prefixed with the API host.
 *  - a relative storage path like "tenants/abc/logo/xxx.png" → prefixed with API host + /storage/.
 * Returns null when the input is null/empty.
 */
export function resolveMerchantLogoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const host = API_BASE_URL.replace(/\/api\/?$/, '');
  if (path.startsWith('/')) {
    return `${host}${path}`;
  }
  return `${host}/storage/${path}`;
}

// ── Merchant Profile ──

export interface MerchantProfile {
  business_name: string;
  email: string;
  phone: string | null;
  address: string | null;
  website: string | null;
  /** Short tagline / business type shown under the org name on printed labels. */
  tagline?: string | null;
  timezone: string;
  currency: string;
  language: string;
  /** The merchant's operating country (nnjeim/world id). Source of truth for
   *  the native apps' country-first discovery and for the locked country on
   *  this tenant's customers and drivers. Required at signup; editable in the
   *  Profile tab's Regional settings. */
  country_id?: number | null;
  /** Absolute URL (http/https) or API-relative "/storage/..." path. Null when no logo. */
  logo_url: string | null;
  /** Optional merchant-set sub-prefix injected into order numbers
   *  between the system `code` and the sequence — e.g. `ALCA-URGNT-0001`.
   *  Null/empty falls back to the plain `#ALCA-0001` shape. */
  order_prefix?: string | null;
  /** Optional merchant-set stem for auto-generated product SKUs (`ASD`
   *  → the inventory form's generate helper issues `ASD-0001`). Null/empty
   *  falls back to the tenant `code`. */
  sku_prefix?: string | null;
  /** Bill-to overrides for invoices FROM Routeit. Null means "use the
   *  business field above" — the invoice resolves the fallback. */
  billing_name?: string | null;
  billing_email?: string | null;
  tax_id?: string | null;
  billing_address?: string | null;
}

export interface MerchantTenantSummary {
  id: string;
  /** Server-allocated merchant code (`ALCA`). Read-only. */
  code?: string;
  /** Merchant-set order sub-prefix (`URGNT`). Null/undefined when unset. */
  order_prefix?: string | null;
  /** Merchant-set SKU stem (`ASD`). Null/undefined when unset. */
  sku_prefix?: string | null;
  name: string;
  domain: string;
  is_active: boolean;
}

export interface MerchantProfilePayload {
  tenant: MerchantTenantSummary;
  profile: MerchantProfile;
}

export interface MapSettings {
  /**
   * Slug of the provider the merchant has selected for every map in the
   * app. Server-side enum: `google_maps | mapbox | openstreetmap |
   * here_maps | baidu_maps`. The API guarantees a non-null value (a new store
   * starts on `google_maps` while the platform key is set, otherwise on
   * `openstreetmap`), so callers can use it directly
   * without null-coalescing.
   */
  map_provider: string;
}

/**
 * Tenant pickup / hub location as returned by the merchant settings API.
 *
 * `location_type` originally supported only the backend's three-value enum
 * (`warehouse | store | office`); the merchant settings UI added richer
 * delivery-business types (`delivery_hub`, `pickup_point`, `hub_and_pickup`)
 * which the backend now accepts as well. Any string is allowed at the type
 * level so older rows still parse, but UI code should narrow to the values
 * it knows how to render.
 */
export interface ApiTenantLocation {
  id: number;
  name: string;
  address: string;
  phone: string | null;
  postal_code: string | null;
  country_id: number | null;
  state_id: number | null;
  city_id: number | null;
  country_name: string | null;
  state_name: string | null;
  city_name: string | null;
  location_type: string;
  latitude: number | null;
  longitude: number | null;
  zone: string | null;
  /** Coverage radius in miles around the location's coordinates. Drives
   *  branch-from-address order routing — a dropoff outside every branch's
   *  radius is "outside delivery area". Defaults to 10. */
  delivery_radius: number;
  /** Whether orders routed to this branch may be auto-assigned to a driver. */
  auto_assign: boolean;
  is_active: boolean;
  is_default: boolean;
  operating_hours: Record<string, { open: string; close: string; closed: boolean }> | null;
  created_at: string;
  updated_at: string;
}

export interface CreateLocationPayload {
  name: string;
  address: string;
  phone?: string | null;
  location_type?: 'warehouse' | 'store' | 'office' | 'delivery_hub' | 'pickup_point' | 'hub_and_pickup';
  latitude?: number | null;
  longitude?: number | null;
  zone?: string | null;
  delivery_radius?: number | null;
  auto_assign?: boolean;
  is_active?: boolean;
  is_default?: boolean;
  operating_hours?: Record<string, { open: string; close: string; closed: boolean }>;
  postal_code?: string | null;
  country_name?: string | null;
  state_name?: string | null;
  city_name?: string | null;
}

export type UpdateLocationPayload = Partial<CreateLocationPayload>;

export interface MerchantSettingsPayload extends MerchantProfilePayload {
  locations: ApiTenantLocation[];
  auth_settings: AuthSettings;
  map_settings: MapSettings;
}

export async function fetchMerchantSettings(): Promise<MerchantSettingsPayload> {
  const token = getToken();
  const tenantId = getTenantId();
  const tenantDomain = getTenantDomain();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/settings${qs}`, {
    method: 'GET',
    headers,
  }, { label: 'settings get merchant-settings' });

  const payload = await parseApiEnvelope<MerchantSettingsPayload>(response);

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Failed to load merchant settings');
  }

  return payload.data;
}

export async function updateMerchantProfile(profile: Omit<MerchantProfile, 'logo_url'> & { logo_url?: string | null }): Promise<MerchantProfilePayload> {
  const token = getToken();
  const tenantId = getTenantId();
  const tenantDomain = getTenantDomain();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const body: Record<string, unknown> = { ...profile };
  if (tenantId) body.tenant_id = tenantId;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/profile`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  }, { label: 'settings put merchant-profile' });

  const payload = await parseApiEnvelope<MerchantProfilePayload>(response);

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Failed to update business profile');
  }

  return payload.data;
}

export async function uploadMerchantLogo(file: File): Promise<MerchantProfilePayload> {
  const token = getToken();
  const tenantId = getTenantId();
  const tenantDomain = getTenantDomain();

  const formData = new FormData();
  formData.append('logo', await prepareImageForUpload(file, { maxDimension: 1024, format: 'auto' }));
  if (tenantId) formData.append('tenant_id', tenantId);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/profile/logo`, {
    method: 'POST',
    headers,
    body: formData,
  }, { label: 'settings post merchant-logo' });

  const payload = await parseApiEnvelope<MerchantProfilePayload>(response);

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Failed to upload logo');
  }

  return payload.data;
}

export async function deleteMerchantLogo(): Promise<MerchantProfilePayload> {
  const token = getToken();
  const tenantId = getTenantId();
  const tenantDomain = getTenantDomain();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/profile/logo${qs}`, {
    method: 'DELETE',
    headers,
  }, { label: 'settings delete merchant-logo' });

  const payload = await parseApiEnvelope<MerchantProfilePayload>(response);

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Failed to remove logo');
  }

  return payload.data;
}

// ── Auth Settings ──

/** Verification delivery channels, in the priority the backend returns them. */
export type VerificationChannel = 'whatsapp' | 'telegram';

/** Masked status of a merchant's own (BYO) WhatsApp credentials. */
export interface WhatsAppOwnStatus {
  configured: boolean;
  has_access_token: boolean;
  phone_number_id: string;
  template_name: string;
  language_code: string;
}

/** Masked status of a merchant's own (BYO) Telegram credentials. */
export interface TelegramOwnStatus {
  configured: boolean;
  has_access_token: boolean;
  sender_username: string;
}

/** Per-channel verification state shown in the merchant Authentication tab. */
export interface ChannelSettings {
  whatsapp: { offered: boolean; own: WhatsAppOwnStatus };
  telegram: { offered: boolean; own: TelegramOwnStatus };
}

export interface AuthSettings {
  allow_phone_login: boolean;
  // Must customers give a phone number at sign-up? Drivers always do.
  customer_phone_required: boolean;
  // True when at least one offered channel can actually send (own or platform).
  phone_verification_enabled: boolean;
  // Channels that are both offered by the merchant AND actually sendable.
  enabled_channels: VerificationChannel[];
  // Both channels, always present, each with offered/platform/own status.
  channels: ChannelSettings;
}

/** BYO credential payload the merchant submits (blank token = keep existing). */
export interface MerchantVerificationCredentialsInput {
  whatsapp?: {
    access_token?: string;
    phone_number_id?: string;
    template_name?: string;
    language_code?: string;
  };
  telegram?: {
    access_token?: string;
    sender_username?: string;
  };
}

export async function updateMerchantVerificationCredentials(
  input: MerchantVerificationCredentialsInput,
): Promise<AuthSettings> {
  const token = getToken();
  const tenantId = getTenantId();

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/verification-credentials`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ...input, tenant_id: tenantId }),
  }, { label: 'settings put merchant verification-credentials' });

  const payload = await parseApiEnvelope<AuthSettings>(response);

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Failed to update verification credentials');
  }

  return normalizeAuthSettings(payload.data);
}

/**
 * Coerce whatever the API returns into a complete AuthSettings shape with safe
 * defaults. Guards against a backend that predates the `channels` payload (e.g.
 * during a rolling deploy) so a missing field can't crash the Settings page —
 * it just renders as "nothing configured yet" until the backend catches up.
 */
function normalizeAuthSettings(raw: unknown): AuthSettings {
  const d = (raw ?? {}) as Record<string, unknown>;
  const ch = (d.channels ?? {}) as Record<string, unknown>;
  const wa = (ch.whatsapp ?? {}) as Record<string, unknown>;
  const tg = (ch.telegram ?? {}) as Record<string, unknown>;
  const waOwn = (wa.own ?? {}) as Record<string, unknown>;
  const tgOwn = (tg.own ?? {}) as Record<string, unknown>;
  const s = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

  return {
    allow_phone_login: Boolean(d.allow_phone_login),
    customer_phone_required: Boolean(d.customer_phone_required),
    phone_verification_enabled: Boolean(d.phone_verification_enabled),
    enabled_channels: Array.isArray(d.enabled_channels) ? (d.enabled_channels as VerificationChannel[]) : [],
    channels: {
      whatsapp: {
        offered: Boolean(wa.offered),
        own: {
          configured: Boolean(waOwn.configured),
          has_access_token: Boolean(waOwn.has_access_token),
          phone_number_id: s(waOwn.phone_number_id),
          template_name: s(waOwn.template_name),
          language_code: s(waOwn.language_code, 'en'),
        },
      },
      telegram: {
        offered: Boolean(tg.offered),
        own: {
          configured: Boolean(tgOwn.configured),
          has_access_token: Boolean(tgOwn.has_access_token),
          sender_username: s(tgOwn.sender_username),
        },
      },
    },
  };
}

export async function fetchAuthSettings(): Promise<AuthSettings> {
  const token = getToken();
  const tenantId = getTenantId();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/auth-settings${qs}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
  }, { label: 'settings get auth-settings' });

  const payload = await parseApiEnvelope<AuthSettings>(response);

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Failed to load auth settings');
  }

  return normalizeAuthSettings(payload.data);
}

/**
 * Save the merchant's sign-in settings. `channels` and `customerPhoneRequired`
 * are only sent when the caller passes them, so a plain phone-login toggle
 * leaves the channel selection and the customer phone switch untouched.
 */
export async function updateAuthSettings(
  allowPhoneLogin: boolean,
  channels?: VerificationChannel[],
  customerPhoneRequired?: boolean,
): Promise<AuthSettings> {
  const token = getToken();
  const tenantId = getTenantId();

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/auth-settings`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      allow_phone_login: allowPhoneLogin,
      // Only send `channels` when the caller manages them, so a plain toggle
      // save leaves the merchant's channel selection untouched.
      ...(channels ? { channels } : {}),
      ...(customerPhoneRequired !== undefined ? { customer_phone_required: customerPhoneRequired } : {}),
      tenant_id: tenantId,
    }),
  }, { label: 'settings put auth-settings' });

  const payload = await parseApiEnvelope<AuthSettings>(response);

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Failed to update auth settings');
  }

  return normalizeAuthSettings(payload.data);
}

// ── Map Settings ──

export type MapProviderSlug =
  | 'google_maps'
  | 'mapbox'
  | 'openstreetmap'
  | 'here_maps'
  | 'baidu_maps';

export async function updateMapSettings(provider: MapProviderSlug): Promise<MapSettings> {
  const token = getToken();
  const tenantId = getTenantId();

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/map-settings`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      map_provider: provider,
      tenant_id: tenantId,
    }),
  }, { label: 'settings put map-settings' });

  const payload = await parseApiEnvelope<MapSettings>(response);

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Failed to update map settings');
  }

  return payload.data;
}

/**
 * Every merchant preference back to the platform default — the "Reset all
 * settings" card. Owner-only: the server refuses staff tokens. Resolves with
 * the areas it covered, in plain words, for the confirmation line.
 */
export async function resetMerchantSettings(): Promise<{ areas: string[]; map_provider?: string }> {
  const token = getToken();
  const tenantId = getTenantId();
  const tenantDomain = getTenantDomain();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: 'Bearer ' + token,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const response = await fetchWithDiagnostics(API_BASE_URL + '/platform/merchant/settings/reset', {
    method: 'POST',
    headers,
    body: JSON.stringify({ tenant_id: tenantId }),
  }, { label: 'settings post reset' });

  const payload = await parseApiEnvelope<{ areas: string[]; map_provider?: string }>(response);

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Failed to reset settings');
  }

  return payload.data;
}

// ── Tenant locations (pickup hubs / warehouses) ──

function authHeaders(): Record<string, string> {
  const token = getToken();
  const tenantDomain = getTenantDomain();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;
  return headers;
}

export async function createMerchantLocation(payload: CreateLocationPayload): Promise<ApiTenantLocation> {
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/locations`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  }, { label: 'settings post merchant-location' });

  const envelope = await parseApiEnvelope<{ location: ApiTenantLocation }>(response);

  if (!response.ok || !envelope.success || !envelope.data?.location) {
    throw new Error(envelope.message || 'Failed to create location');
  }

  return envelope.data.location;
}

export async function updateMerchantLocation(locationId: number, payload: UpdateLocationPayload): Promise<ApiTenantLocation> {
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/locations/${locationId}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(body),
  }, { label: 'settings patch merchant-location' });

  const envelope = await parseApiEnvelope<{ location: ApiTenantLocation }>(response);

  if (!response.ok || !envelope.success || !envelope.data?.location) {
    throw new Error(envelope.message || 'Failed to update location');
  }

  return envelope.data.location;
}

export async function deleteMerchantLocation(locationId: number): Promise<void> {
  const tenantId = getTenantId();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/locations/${locationId}${qs}`, {
    method: 'DELETE',
    headers: authHeaders(),
  }, { label: 'settings delete merchant-location' });

  const envelope = await parseApiEnvelope<unknown>(response);

  if (!response.ok || !envelope.success) {
    throw new Error(envelope.message || 'Failed to delete location');
  }
}

/* ===== Delivery rates ===== */

/** Per-type delivery fee structure. The merchant can customize each
 *  rate from Settings → Delivery rates; the Add Order modal uses these
 *  as the default and OrderService.createForTenant respects them.
 *
 *  Historically this was a fixed enum (standard / express / scheduled /
 *  ...). It's now a free-form string because each tenant defines their
 *  own list of delivery types — what's hardcoded server-side is only
 *  the seed for fresh tenants. UI code that still hardcodes the seven
 *  legacy keys (Add Order modal, order display) keeps working because
 *  the seed values match those keys. */
export type DeliveryFeeType = string;

/** A single delivery type as the merchant has defined it. `key` is the
 *  stable identifier (slug-ish, used as the join key against
 *  `delivery_fees`); `label` is what's shown in the UI. `default_fee`
 *  is the rate the tenant would charge if they don't override it via
 *  the per-type fee map. */
export interface DeliveryTypeConfig {
  key: string;
  label: string;
  description: string;
  default_fee: number;
}

export type DeliveryFeesMap = Record<string, number>;

export interface DeliveryFeesSettings {
  /** The merchant's curated list of delivery types. Drives both the
   *  Settings editor and (eventually) the Add Order dropdown. */
  delivery_types: DeliveryTypeConfig[];
  /** Effective rate per type — tenant override merged over the type's
   *  `default_fee`. Keys match `delivery_types[*].key`. */
  delivery_fees: DeliveryFeesMap;
  /** Which keys the merchant has explicitly customized (the rest use
   *  per-type defaults). */
  overrides: string[];
  /** Per-type system / default rates, returned for reference so the
   *  UI can show "your rate" vs "default" side by side. */
  defaults: DeliveryFeesMap;
}

export async function fetchDeliveryFees(): Promise<DeliveryFeesSettings> {
  const tenantId = getTenantId();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/delivery-fees${qs}`, {
    method: 'GET',
    headers: authHeaders(),
  }, { label: 'settings get delivery-fees' });

  const envelope = await parseApiEnvelope<DeliveryFeesSettings>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to load delivery fees');
  }
  return envelope.data;
}

/**
 * Persist the merchant's customized delivery rates and (optionally) an
 * updated delivery_types list. Pass `null` for a fee key to clear the
 * override (falls back to that type's default); pass `0` to set free
 * delivery. Pass `types` to reshape the merchant's list itself —
 * rename / add / delete in one trip. Omit `types` to leave the list
 * untouched.
 */
export async function updateDeliveryFees(
  fees: Partial<Record<string, number | null>>,
  types?: DeliveryTypeConfig[],
): Promise<DeliveryFeesSettings> {
  const token = getToken();
  const tenantId = getTenantId();

  const body: Record<string, unknown> = {
    delivery_fees: fees,
    tenant_id: tenantId,
  };
  if (types !== undefined) body.delivery_types = types;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/delivery-fees`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  }, { label: 'settings put delivery-fees' });

  const envelope = await parseApiEnvelope<DeliveryFeesSettings>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to save delivery fees');
  }
  return envelope.data;
}

/* ===== Dynamic delivery pricing (distance / zones / surcharges) ===== */

/** Distance-based pricing block. `enabled=false` means the merchant
 *  doesn't price by distance; the rest of the fields are inert.
 *  `replaces_base=true` swaps the per-type flat rate out for
 *  `base_fee + per_km × max(0, distance - min_km)`; otherwise the
 *  per-km charge is layered on top. */
export interface DeliveryDistanceConfig {
  enabled: boolean;
  base_fee: number;
  per_km: number;
  /** Free distance from the pickup before per_km starts ticking. */
  min_km: number;
  replaces_base: boolean;
}

/** Single pricing zone. Matches by either a postcode list OR a
 *  "within X km of pickup" radius — never both. The first matching
 *  zone wins; `replaces_base=true` means the zone fee is the final
 *  number (no base added), otherwise it's additive. */
export interface DeliveryZoneConfig {
  /** Stable id assigned by the backend — omit for new zones, the
   *  service generates a `z_xxx` id and returns it on save. */
  id: string | null;
  name: string;
  match_type: 'postcodes' | 'distance_max_km';
  postcodes: string[];
  distance_max_km: number | null;
  fee: number;
  replaces_base: boolean;
  /** Per-zone pause switch, mirroring DeliverySurchargeConfig.enabled:
   *  `false` keeps the zone saved but excludes it from quote() so a
   *  merchant can temporarily disable an area without deleting its
   *  postcode list. Defaults to true on rows that pre-date this field. */
  enabled: boolean;
}

/** Package-size tier — match by weight (kg) and/or volume (liters) and
 *  charge a tier-specific fee. The first tier whose constraints all
 *  pass wins, so the UI keeps the list ordered small → large.
 *  An unset constraint (null) means "any" for that dimension; a tier
 *  with neither constraint set acts as a catch-all. */
export interface DeliveryPackageSizeConfig {
  /** Stable id assigned by the backend — omit for new tiers, the
   *  service generates a `p_xxx` id and returns it on save. */
  id: string | null;
  name: string;
  /** Inclusive ceiling on package weight. null = no weight limit. */
  max_weight_kg: number | null;
  /** Inclusive ceiling on package volume in liters. null = no limit. */
  max_volume_l: number | null;
  fee: number;
  /** When true the tier fee is the final number; otherwise it's
   *  added on top of the running fee. */
  replaces_base: boolean;
  /** Optional per-unit overage charged ON TOP of the flat tier `fee`:
   *  bill `overage_fee` for every `overage_step` units of `overage_unit`
   *  beyond `overage_included`. `overage_unit: null` (or a 0 fee/step)
   *  disables it. Block-billed (rounded up per step), e.g. included 5,
   *  step 2, fee 1 → +$1 per 2 kg over 5 kg. Defaults to disabled on
   *  rows saved before this field existed. */
  overage_unit: 'kg' | 'l' | null;
  overage_included: number;
  overage_fee: number;
  overage_step: number;
}

/** Time-of-day adjustment — a surcharge (late night, rush hour) or a
 *  discount (happy hour, free-delivery window). Multiple may apply to
 *  one order; they're applied in order. `flat` adds/subtracts a fixed
 *  amount; `percent` adds/subtracts a percentage of the running fee at
 *  the time of application; `mode` chooses add vs subtract. */
export interface DeliverySurchargeConfig {
  /** Stable id assigned by the backend — omit for new entries, the
   *  service generates a `s_xxx` id and returns it on save. */
  id: string | null;
  name: string;
  /** "HH:MM" 24h. Window may wrap past midnight (start > end). */
  start_time: string;
  end_time: string;
  /** Day-of-week filter, 0=Sunday … 6=Saturday. Empty list = no
   *  filter (every day). */
  days: number[];
  /** Whether this adjustment ADDS to the running fee (`surcharge`) or
   *  SUBTRACTS from it (`discount`). Discounts floor the fee at $0, so a
   *  `percent` discount of 100 = free delivery. Combined with the
   *  start/end/day window this powers "reduce or free delivery for a set
   *  time". Defaults to `surcharge` on rows saved before this field. */
  mode: 'surcharge' | 'discount';
  kind: 'flat' | 'percent';
  /** For `flat` — currency amount. For `percent` — percentage points
   *  (e.g. 15 = +15%). */
  amount: number;
  /** Per-row pause switch. `false` keeps the definition saved but
   *  excludes it from quote() — useful for a holiday rule the merchant
   *  wants to bring back next year without re-entering it. Defaults to
   *  true on existing rows that pre-date this field. */
  enabled: boolean;
}

/** Which pricing model the merchant has chosen in Settings → Delivery
 *  rates. The backend gates which dimensions are persisted per
 *  strategy, so e.g. saving in `flat` mode wipes any zones rows even
 *  if they were left in the form. `hybrid` keeps everything. */
export type DeliveryPricingStrategy = 'flat' | 'distance' | 'zones' | 'package_size' | 'hybrid';

export interface DeliveryPricingConfig {
  strategy: DeliveryPricingStrategy;
  distance: DeliveryDistanceConfig;
  zones: DeliveryZoneConfig[];
  package_sizes: DeliveryPackageSizeConfig[];
  surcharges: DeliverySurchargeConfig[];
}

export interface DeliveryPricingSettings {
  delivery_pricing: DeliveryPricingConfig;
}

export async function fetchDeliveryPricing(): Promise<DeliveryPricingConfig> {
  const tenantId = getTenantId();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/delivery-pricing${qs}`, {
    method: 'GET',
    headers: authHeaders(),
  }, { label: 'settings get delivery-pricing' });

  const envelope = await parseApiEnvelope<DeliveryPricingSettings>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to load delivery pricing');
  }
  return envelope.data.delivery_pricing;
}

export async function updateDeliveryPricing(pricing: DeliveryPricingConfig): Promise<DeliveryPricingConfig> {
  const tenantId = getTenantId();
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/delivery-pricing`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ delivery_pricing: pricing, tenant_id: tenantId }),
  }, { label: 'settings put delivery-pricing' });

  const envelope = await parseApiEnvelope<DeliveryPricingSettings>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to save delivery pricing');
  }
  return envelope.data.delivery_pricing;
}

/* ===== Platform-level delivery defaults (super-admin) =====
 *
 * Mirror the merchant delivery-fees / delivery-pricing reads & writes but
 * against the platform_admin routes. These edit the system defaults every
 * merchant inherits (and can override from their own Settings), so there is
 * NO tenant_id in the path or body — the admin token alone scopes the call.
 * The endpoints return the SAME shapes (`DeliveryFeesSettings` /
 * `DeliveryPricingConfig`), so the merchant editor can be reused verbatim by
 * injecting these functions in place of the merchant ones. */

export async function fetchPlatformDeliveryFees(): Promise<DeliveryFeesSettings> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/admin/delivery-fees`, {
    method: 'GET',
    headers: authHeaders(),
  }, { label: 'settings get platform delivery-fees' });

  const envelope = await parseApiEnvelope<DeliveryFeesSettings>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to load platform delivery fees');
  }
  return envelope.data;
}

/**
 * Persist the platform default delivery rates and (optionally) the default
 * delivery_types list. Same `null` = clear / `0` = free semantics as the
 * merchant variant, just without tenant scoping.
 */
export async function updatePlatformDeliveryFees(
  fees: Partial<Record<string, number | null>>,
  types?: DeliveryTypeConfig[],
): Promise<DeliveryFeesSettings> {
  const body: Record<string, unknown> = { delivery_fees: fees };
  if (types !== undefined) body.delivery_types = types;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/admin/delivery-fees`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(body),
  }, { label: 'settings put platform delivery-fees' });

  const envelope = await parseApiEnvelope<DeliveryFeesSettings>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to save platform delivery fees');
  }
  return envelope.data;
}

export async function fetchPlatformDeliveryPricing(): Promise<DeliveryPricingConfig> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/admin/delivery-pricing`, {
    method: 'GET',
    headers: authHeaders(),
  }, { label: 'settings get platform delivery-pricing' });

  const envelope = await parseApiEnvelope<DeliveryPricingSettings>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to load platform delivery pricing');
  }
  return envelope.data.delivery_pricing;
}

export async function updatePlatformDeliveryPricing(pricing: DeliveryPricingConfig): Promise<DeliveryPricingConfig> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/admin/delivery-pricing`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ delivery_pricing: pricing }),
  }, { label: 'settings put platform delivery-pricing' });

  const envelope = await parseApiEnvelope<DeliveryPricingSettings>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to save platform delivery pricing');
  }
  return envelope.data.delivery_pricing;
}

/* ===== Platform verification credentials (super-admin) =====
 *
 * Platform-wide WhatsApp / Telegram credentials used to deliver phone
 * verification codes for every tenant. Only the super-admin console edits
 * these. Access tokens are never returned by the read endpoint — the GET
 * exposes only `has_access_token` / `configured` flags plus the non-secret
 * fields; leave a token field blank on save to keep the stored value. */

export interface VerificationCredentialsView {
  whatsapp: {
    configured: boolean;
    has_access_token: boolean;
    phone_number_id: string;
    template_name: string;
    language_code: string;
  };
  telegram: {
    configured: boolean;
    has_access_token: boolean;
    sender_username: string;
  };
}

export interface VerificationCredentialsInput {
  whatsapp?: {
    access_token?: string;
    phone_number_id?: string;
    template_name?: string;
    language_code?: string;
  };
  telegram?: {
    access_token?: string;
    sender_username?: string;
  };
}

export async function fetchPlatformVerificationCredentials(): Promise<VerificationCredentialsView> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/admin/verification-credentials`, {
    method: 'GET',
    headers: authHeaders(),
  }, { label: 'settings get platform verification-credentials' });

  const envelope = await parseApiEnvelope<VerificationCredentialsView>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to load verification credentials');
  }
  return envelope.data;
}

export async function updatePlatformVerificationCredentials(
  input: VerificationCredentialsInput,
): Promise<VerificationCredentialsView> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/admin/verification-credentials`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(input),
  }, { label: 'settings put platform verification-credentials' });

  const envelope = await parseApiEnvelope<VerificationCredentialsView>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to save verification credentials');
  }
  return envelope.data;
}

/* ===== Per-merchant delivery rates (super-admin, cross-tenant) =====
 *
 * The platform admin governs any single merchant's own rates from the admin
 * console. These mirror the merchant reads/writes but hit the merchant-scoped
 * admin routes with the target tenant in the PATH (not the body), so no
 * tenant_id is sent. They return the SAME shapes (`DeliveryFeesSettings` /
 * `DeliveryPricingConfig`), so the merchant `DeliveryTab` editor is reused
 * verbatim by injecting these (bound to a merchantId) in place of the
 * merchant functions. */

export async function fetchMerchantDeliveryFees(merchantId: string): Promise<DeliveryFeesSettings> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/admin/merchants/${encodeURIComponent(merchantId)}/delivery-fees`, {
    method: 'GET',
    headers: authHeaders(),
  }, { label: 'settings get merchant delivery-fees (admin)' });

  const envelope = await parseApiEnvelope<DeliveryFeesSettings>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to load merchant delivery fees');
  }
  return envelope.data;
}

export async function updateMerchantDeliveryFees(
  merchantId: string,
  fees: Partial<Record<string, number | null>>,
  types?: DeliveryTypeConfig[],
): Promise<DeliveryFeesSettings> {
  const body: Record<string, unknown> = { delivery_fees: fees };
  if (types !== undefined) body.delivery_types = types;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/admin/merchants/${encodeURIComponent(merchantId)}/delivery-fees`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(body),
  }, { label: 'settings put merchant delivery-fees (admin)' });

  const envelope = await parseApiEnvelope<DeliveryFeesSettings>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to save merchant delivery fees');
  }
  return envelope.data;
}

export async function fetchMerchantDeliveryPricing(merchantId: string): Promise<DeliveryPricingConfig> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/admin/merchants/${encodeURIComponent(merchantId)}/delivery-pricing`, {
    method: 'GET',
    headers: authHeaders(),
  }, { label: 'settings get merchant delivery-pricing (admin)' });

  const envelope = await parseApiEnvelope<DeliveryPricingSettings>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to load merchant delivery pricing');
  }
  return envelope.data.delivery_pricing;
}

export async function updateMerchantDeliveryPricing(merchantId: string, pricing: DeliveryPricingConfig): Promise<DeliveryPricingConfig> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/admin/merchants/${encodeURIComponent(merchantId)}/delivery-pricing`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ delivery_pricing: pricing }),
  }, { label: 'settings put merchant delivery-pricing (admin)' });

  const envelope = await parseApiEnvelope<DeliveryPricingSettings>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to save merchant delivery pricing');
  }
  return envelope.data.delivery_pricing;
}

/**
 * Client-side mirror of DeliveryPricingService::quote() so the Add
 * Order modal can preview the fee live as the merchant fills the
 * form. The math MUST stay in sync with the backend — both sides
 * read the same `delivery_pricing` shape and apply rules in the same
 * order: base → distance → first matching zone → surcharges.
 *
 * Returns `null` for fee when the rules don't apply and the caller
 * should fall back to the per-type flat rate alone.
 */
export interface DeliveryQuoteContext {
  baseFee: number;
  distanceKm?: number | null;
  postcode?: string | null;
  /** Package weight in kg — fed to package-size tier matching. */
  weightKg?: number | null;
  /** Package volume in liters — fed to package-size tier matching. */
  volumeL?: number | null;
  /** Used for time-of-day surcharge matching. Defaults to "now". */
  when?: Date;
  /** IANA timezone the surcharge WINDOW is matched in — the merchant/tenant
   *  zone, so the client mirror flags the same late-night / weekend windows
   *  the backend (DeliveryPricingService, tenant tz) actually charges. Omit to
   *  fall back to the browser-local clock: that path is only for the manual
   *  hour-picker in the Settings preview, which round-trips a typed hour and
   *  must NOT be timezone-shifted. */
  timezone?: string;
}

export interface DeliveryQuoteResult {
  fee: number;
  breakdown: { label: string; amount: number }[];
}

export function quoteDeliveryFee(
  pricing: DeliveryPricingConfig | null | undefined,
  ctx: DeliveryQuoteContext,
): DeliveryQuoteResult {
  const breakdown: { label: string; amount: number }[] = [];
  // The per-type flat rate only seeds the fee under the `flat` and
  // `hybrid` strategies. Under distance / zones / package_size the model
  // is self-contained — a matched tier (or the distance formula) IS the
  // fee — so the base must not leak in as a fallback when nothing
  // matches. Leaking it produced a phantom charge equal to the old flat
  // rate (the "$10 with no tier added" bug) and made every delivery type
  // quote the identical number. `distance` replaces the base outright
  // below; `zones`/`package_size` start from 0 and stay 0 when no tier
  // matches. A null config (no rules yet) keeps the base so a bare flat
  // rate still quotes. Mirrored in DeliveryPricingService::quote.
  const strategy = pricing?.strategy;
  const baseApplies = !pricing || strategy === 'flat' || strategy === 'hybrid';
  let fee = baseApplies ? (ctx.baseFee || 0) : 0;
  if (baseApplies && fee > 0) breakdown.push({ label: 'Base rate', amount: round2(fee) });

  if (!pricing) return { fee: round2(Math.max(0, fee)), breakdown };

  // Distance
  const dist = pricing.distance;
  if (dist?.enabled && ctx.distanceKm != null) {
    const km = Math.max(0, Number(ctx.distanceKm));
    // Round the billable distance to 2 dp and bill from THAT rounded
    // value so the breakdown label ("0.55 km × $2.00/km") reconciles with
    // the amount to the penny. Previously the label rounded km to 1 dp
    // (0.55 → "0.6") while the fee used full-precision km, so a reader
    // multiplying "0.6 × $2.00" got $1.20 but the line showed $1.10.
    // Mirrored in DeliveryPricingService::quote.
    const freeKm = Number(dist.min_km) || 0;
    const billable = round2(Math.max(0, km - freeKm));
    const perKmComp = round2(billable * (Number(dist.per_km) || 0));
    // Show the free-km deduction as explicit arithmetic ("7.11 km − 5 km
    // free = 2.11 km × …") — the old "(first 5 km free)" suffix left it
    // ambiguous whether the printed km was the full route distance or the
    // distance minus the allowance. Trailing zeros trimmed on the free
    // figure ("5", not "5.00"). Mirrored in DeliveryPricingService.
    const perKmRate = (Number(dist.per_km) || 0).toFixed(2);
    const distanceLabel = freeKm > 0 && km > freeKm
      ? `Distance ${round2(km).toFixed(2)} km − ${String(Number(freeKm.toFixed(2)))} km free = ${billable.toFixed(2)} km × $${perKmRate}/km`
      : `Distance ${billable.toFixed(2)} km × $${perKmRate}/km`;
    if (dist.replaces_base) {
      fee = (Number(dist.base_fee) || 0) + perKmComp;
      breakdown.length = 0;
      if ((Number(dist.base_fee) || 0) > 0) {
        // "Starting fee (fixed)", not "Distance base" — merchants read the
        // old name as another distance-varying charge; this one is flat.
        breakdown.push({ label: 'Starting fee (fixed)', amount: round2(Number(dist.base_fee) || 0) });
      }
      if (perKmComp > 0) {
        breakdown.push({ label: distanceLabel, amount: round2(perKmComp) });
      }
    } else if (perKmComp > 0) {
      fee += perKmComp;
      breakdown.push({ label: distanceLabel, amount: round2(perKmComp) });
    }
  }

  // Zone — first matching wins
  const postcode = (ctx.postcode || '').trim().toLowerCase();
  for (const zone of pricing.zones || []) {
    // Paused zones stay saved but never match — same convention as the
    // surcharge toggle below (anything not explicitly `false` is on).
    // Mirrored in DeliveryPricingService::zoneMatches.
    if (zone.enabled === false) continue;
    let matched = false;
    if (zone.match_type === 'postcodes') {
      if (postcode) {
        const list = (zone.postcodes || []).map((p) => String(p).trim().toLowerCase());
        matched = list.includes(postcode);
      }
    } else if (zone.match_type === 'distance_max_km') {
      if (ctx.distanceKm != null && (zone.distance_max_km ?? 0) > 0) {
        matched = Number(ctx.distanceKm) <= Number(zone.distance_max_km);
      }
    }
    if (matched) {
      const zfee = Number(zone.fee) || 0;
      if (zone.replaces_base) {
        fee = zfee;
        breakdown.length = 0;
        breakdown.push({ label: `Zone: ${zone.name || 'Zone'}`, amount: round2(zfee) });
      } else {
        fee += zfee;
        breakdown.push({ label: `Zone: ${zone.name || 'Zone'}`, amount: round2(zfee) });
      }
      break;
    }
  }

  // Package-size tier — first matching wins. The flat tier fee is one
  // line; any per-unit overage beyond the tier's included allowance adds
  // a second line so the merchant sees what the extra weight/volume cost.
  for (const size of pricing.package_sizes || []) {
    if (!packageSizeMatches(size, ctx)) continue;
    const tierFee = Number(size.fee) || 0;
    const over = packageOverage(size, ctx);
    if (size.replaces_base) {
      fee = tierFee + (over?.amount || 0);
      breakdown.length = 0;
      breakdown.push({ label: `Package size: ${size.name || 'Tier'}`, amount: round2(tierFee) });
    } else {
      fee += tierFee + (over?.amount || 0);
      breakdown.push({ label: `Package size: ${size.name || 'Tier'}`, amount: round2(tierFee) });
    }
    if (over && over.amount > 0) {
      breakdown.push({ label: over.label, amount: round2(over.amount) });
    }
    break;
  }

  // Time-of-day adjustments — surcharges add, discounts subtract. Multiple
  // may apply on one order; they're applied in array order and each mutates
  // the running fee, so a `percent` acts on everything accumulated before it.
  const when = ctx.when ?? new Date();
  for (const s of pricing.surcharges || []) {
    // `enabled` may be undefined on rows saved before the toggle existed —
    // treat anything that isn't an explicit `false` as on, matching the
    // backend's array_key_exists check in DeliveryPricingService.
    if (s.enabled === false) continue;
    if (!surchargeApplies(s, when, ctx.timezone)) continue;
    const amt = Number(s.amount) || 0;
    const isDiscount = s.mode === 'discount';
    const noun = isDiscount ? 'Discount' : 'Surcharge';
    const name = s.name || noun;
    const magnitude = s.kind === 'flat' ? amt : fee * (amt / 100);
    // Discounts subtract and never push the running fee below 0 (a big flat
    // discount just makes delivery free); surcharges add. Clamping keeps the
    // breakdown reconciled with the floored total. Matches the backend.
    const delta = isDiscount ? -Math.min(magnitude, Math.max(0, fee)) : magnitude;
    const amount = round2(delta);
    // A no-effect rule (0 / 0% / a % that rounds to nothing) adds no line;
    // guard on magnitude so a real discount still applies.
    if (Math.abs(amount) < 0.005) continue;
    fee += delta;
    breakdown.push({
      label: s.kind === 'percent' ? `${noun}: ${name} (${amt.toFixed(0)}%)` : `${noun}: ${name}`,
      amount,
    });
  }

  // Bill the SUM of the individually-rounded breakdown lines rather than the
  // accumulated float, matching the backend (DeliveryPricingService sums its
  // rounded lines). Otherwise a multi-line quote could drift by a cent between
  // this mirror and the server-authoritative fee. Fall back to the running fee
  // when there are no lines (e.g. a $0 quote with no rules).
  const lineTotal = breakdown.reduce((sum, l) => sum + (l.amount || 0), 0);
  return { fee: round2(Math.max(0, breakdown.length ? lineTotal : fee)), breakdown };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function packageSizeMatches(size: DeliveryPackageSizeConfig, ctx: DeliveryQuoteContext): boolean {
  const maxW = size.max_weight_kg;
  const maxV = size.max_volume_l;
  const hasW = maxW !== null && maxW !== undefined && Number(maxW) > 0;
  const hasV = maxV !== null && maxV !== undefined && Number(maxV) > 0;
  if (!hasW && !hasV) return true; // catch-all tier
  if (hasW) {
    if (ctx.weightKg == null) return false;
    if (Number(ctx.weightKg) > Number(maxW)) return false;
  }
  if (hasV) {
    if (ctx.volumeL == null) return false;
    if (Number(ctx.volumeL) > Number(maxV)) return false;
  }
  return true;
}

/** Per-unit overage on a matched package-size tier: charge `overage_fee`
 *  for every `overage_step` units of `overage_unit` beyond
 *  `overage_included`. Block-billed — a partial step rounds up — so
 *  "included 5, step 2, fee 1" bills +$1 at 6 kg and +$2 at 8 kg. Returns
 *  null (no line) when overage is disabled, the order's weight/volume is
 *  unknown, or the package is within the included allowance. Mirrored in
 *  DeliveryPricingService::packageOverage. */
function packageOverage(
  size: DeliveryPackageSizeConfig,
  ctx: DeliveryQuoteContext,
): { amount: number; label: string } | null {
  const unit = size.overage_unit;
  const fee = Number(size.overage_fee) || 0;
  const step = Number(size.overage_step) || 0;
  if ((unit !== 'kg' && unit !== 'l') || fee <= 0 || step <= 0) return null;
  const measure = unit === 'l' ? ctx.volumeL : ctx.weightKg;
  if (measure == null || !Number.isFinite(Number(measure))) return null;
  const included = Math.max(0, Number(size.overage_included) || 0);
  const over = Number(measure) - included;
  if (over <= 0) return null;
  const steps = Math.ceil(over / step);
  const amount = steps * fee;
  if (amount <= 0) return null;
  return {
    amount,
    label: `Overage: ${steps} × $${fee.toFixed(2)} per ${step} ${unit} over ${included} ${unit}`,
  };
}

function surchargeApplies(s: DeliverySurchargeConfig, when: Date, timezone?: string): boolean {
  // Day-of-week + minutes-of-day are read on the MERCHANT wall clock when a
  // timezone is supplied, so the window match agrees with the backend (which
  // evaluates surcharges in the tenant tz) and with what the order is actually
  // charged. With no timezone we keep the browser-local clock, preserving the
  // Settings-preview hour-picker's round-trip behavior.
  const { dow, minutes } = wallParts(when, timezone);
  const days = s.days || [];
  if (days.length > 0 && !days.includes(dow)) return false;
  const start = parseHm(s.start_time);
  const end = parseHm(s.end_time);
  if (start == null || end == null) return false;
  if (start <= end) return minutes >= start && minutes <= end;
  // Window wraps past midnight.
  return minutes >= start || minutes <= end;
}

/** Day-of-week (0=Sun…6=Sat) and minutes-since-midnight of `when`, read in
 *  `timezone` (an IANA zone) when given, else in the browser-local zone. Uses
 *  `Intl.DateTimeFormat` so it is DST-aware; any formatting failure falls back
 *  to the browser-local getters so a bad tz can never throw mid-quote. */
function wallParts(when: Date, timezone?: string): { dow: number; minutes: number } {
  if (!timezone) {
    return { dow: when.getDay(), minutes: when.getHours() * 60 + when.getMinutes() };
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(when);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    const dowMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    let hour = Number(get('hour'));
    if (hour === 24) hour = 0; // some engines emit "24" for midnight under hour12:false
    const minute = Number(get('minute'));
    return {
      dow: dowMap[get('weekday')] ?? when.getDay(),
      minutes: (Number.isFinite(hour) ? hour : 0) * 60 + (Number.isFinite(minute) ? minute : 0),
    };
  } catch {
    return { dow: when.getDay(), minutes: when.getHours() * 60 + when.getMinutes() };
  }
}

function parseHm(t: string | null | undefined): number | null {
  if (!t) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t).trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mn = Number(m[2]);
  if (h < 0 || h > 23 || mn < 0 || mn > 59) return null;
  return h * 60 + mn;
}

/**
 * Server-authoritative quote — calls the backend's
 * DeliveryPricingService::quote so the answer matches what an order
 * created right now would actually be charged. Use this when you
 * have all four inputs (type, distance, postcode, time) and want to
 * surface the fee without risking client/server math drift.
 */
export interface DeliveryQuoteRequest {
  delivery_type?: DeliveryFeeType;
  distance_km?: number | null;
  postcode?: string | null;
  /** Package weight in kg — fed to package-size tier matching. Omit/null
   *  when the caller has no weight to quote against. */
  weight_kg?: number | null;
  /** Package volume in liters — fed to package-size tier matching. */
  volume_l?: number | null;
  /** ISO-8601 timestamp; omit for "now". */
  when?: string;
}

export interface DeliveryQuoteResponse {
  fee: number;
  breakdown: { label: string; amount: number }[];
  base_fee: number;
  delivery_type: DeliveryFeeType;
  /** Every configured delivery type priced through the same engine against
   *  the SAME context as `fee` — so a type chip can advertise the full fee
   *  selecting it would produce instead of the bare base rate. Returned by
   *  the customer endpoint only; the merchant wizard composes the equivalent
   *  locally from the pricing config it already holds. Optional so both
   *  callers can share this type. */
  types?: { key: string; label: string; fee: number }[];
}

export async function quoteDeliveryFeeRemote(req: DeliveryQuoteRequest): Promise<DeliveryQuoteResponse> {
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { ...req };
  if (tenantId) body.tenant_id = tenantId;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/delivery-pricing/quote`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  }, { label: 'settings post delivery-pricing quote' });

  const envelope = await parseApiEnvelope<DeliveryQuoteResponse>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to compute delivery quote');
  }
  return envelope.data;
}

/**
 * Customer-facing variant of {@link quoteDeliveryFeeRemote}. Hits the
 * tenant-scoped storefront route so a logged-in customer can preview
 * the same fee the merchant flow would, without needing owner/admin
 * privileges to read the pricing config. Tenant is resolved via the
 * `tenant` middleware (subdomain), not via tenant_id.
 */
export async function quoteDeliveryFeeForCustomer(req: DeliveryQuoteRequest): Promise<DeliveryQuoteResponse> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/customer/delivery-quote`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(req),
  }, { label: 'settings post customer delivery-quote' });

  const envelope = await parseApiEnvelope<DeliveryQuoteResponse>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to compute delivery quote');
  }
  return envelope.data;
}

/** One merchant-configured delivery type as the storefront may see it —
 *  the customer-safe subset of the owner settings payload. `rate` is the
 *  effective per-type fee (override merged over default), i.e. the same
 *  base fee order creation bills for this type. */
export interface CustomerDeliveryRate {
  key: string;
  label: string;
  description: string;
  rate: number;
}

/** Customer-safe payload of /customer/delivery-rates — the merchant's
 *  configured types + effective rates plus the NAME of the pricing model
 *  (never its rules), so the wizard knows whether picking a delivery type
 *  changes the fee (flat/hybrid) or the fee is model-derived and the type
 *  chips should hide (distance/zones/package_size). */
export interface CustomerDeliveryRatesPayload {
  delivery_types: CustomerDeliveryRate[];
  /** null when the backend predates the field — callers treat that as
   *  "type affects price" (the legacy chips behaviour). */
  pricing_strategy: DeliveryPricingStrategy | null;
}

const PRICING_STRATEGIES: readonly DeliveryPricingStrategy[] = ['flat', 'distance', 'zones', 'package_size', 'hybrid'];

/** The merchant's configured delivery types with real rates, scoped to the
 *  signed-in customer's tenant (subdomain middleware). Prices the customer
 *  wizard's delivery-type chips so they always match what order creation
 *  will charge — no overrides/defaults/pricing rules are disclosed. */
export async function fetchCustomerDeliveryRates(): Promise<CustomerDeliveryRatesPayload> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/customer/delivery-rates`, {
    method: 'GET',
    headers: authHeaders(),
  }, { label: 'settings get customer delivery-rates' });

  const envelope = await parseApiEnvelope<{ delivery_types: CustomerDeliveryRate[]; pricing_strategy?: string }>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to load delivery rates');
  }
  const rawStrategy = envelope.data.pricing_strategy;
  return {
    delivery_types: envelope.data.delivery_types,
    pricing_strategy: PRICING_STRATEGIES.includes(rawStrategy as DeliveryPricingStrategy)
      ? (rawStrategy as DeliveryPricingStrategy)
      : null,
  };
}

/* ===== Notification preferences ===== */

/** Per-channel toggles the merchant has set for transactional notifications.
 *  Each channel (email / push / WhatsApp / Telegram) carries the same
 *  eight-event shape, so the UI can render one matrix without duplicating
 *  types per channel. Booleans only — the channel destination (email address,
 *  device token, WhatsApp number, Telegram chat) is configured elsewhere. */
export interface NotificationChannelMatrix {
  order_created: boolean;
  order_status_changed: boolean;
  payment_received: boolean;
  driver_assigned: boolean;
  delivery_failed: boolean;
  refund_issued: boolean;
  review_received: boolean;
  payout_processed: boolean;
}

export interface NotificationPreferences {
  email: NotificationChannelMatrix;
  push: NotificationChannelMatrix;
  whatsapp: NotificationChannelMatrix;
  telegram: NotificationChannelMatrix;
}

export async function fetchNotificationPreferences(): Promise<NotificationPreferences> {
  const tenantId = getTenantId();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/settings/notifications${qs}`, {
    method: 'GET',
    headers: authHeaders(),
  }, { label: 'settings get notification-preferences' });

  const envelope = await parseApiEnvelope<NotificationPreferences>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to load notification preferences');
  }
  return envelope.data;
}

export async function updateNotificationPreferences(payload: NotificationPreferences): Promise<NotificationPreferences> {
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/settings/notifications`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(body),
  }, { label: 'settings put notification-preferences' });

  const envelope = await parseApiEnvelope<NotificationPreferences>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to update notification preferences');
  }
  return envelope.data;
}

/* ===== Notification destinations (where WhatsApp / Telegram alerts land) ===== */

/** Public-safe destination config — the WhatsApp receive number, whether the
 *  platform's WhatsApp Cloud API credentials are configured, whether Telegram
 *  is linked, and the bot username the connect button needs. */
export interface NotificationDestinations {
  whatsapp_to: string;
  /** True when platform-level WhatsApp credentials + at least one approved
   *  template exist, so a saved number can actually receive alerts. Mirrors
   *  the Telegram bot-username gate. */
  whatsapp_configured: boolean;
  /** True when the saved number can also send commands (the platform can
   *  verify incoming WhatsApp messages). Absent on an older API. */
  whatsapp_commands?: boolean;
  /** True when the store has connected its own WhatsApp Business account, so
   *  its alerts leave from its own number. Absent on an older API. */
  whatsapp_own_account?: boolean;
  /** True when a chat is linked to Routeit's shared Telegram bot. */
  telegram_connected: boolean;
  /** True when the store's OWN Telegram bot is connected and has a linked
   *  chat, so it can deliver alerts. Absent on an older API. */
  telegram_own_bot?: boolean;
  telegram_bot_username: string;
}

export async function fetchNotificationDestinations(): Promise<NotificationDestinations> {
  const tenantId = getTenantId();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/settings/notification-destinations${qs}`, {
    method: 'GET',
    headers: authHeaders(),
  }, { label: 'settings get notification-destinations' });

  const envelope = await parseApiEnvelope<NotificationDestinations>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to load notification destinations');
  }
  return envelope.data;
}

export async function updateNotificationDestinations(payload: { whatsapp_to: string }): Promise<NotificationDestinations> {
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { ...payload };
  if (tenantId) body.tenant_id = tenantId;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/settings/notification-destinations`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(body),
  }, { label: 'settings put notification-destinations' });

  const envelope = await parseApiEnvelope<NotificationDestinations>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to update notification destinations');
  }
  return envelope.data;
}

/** Mint a Telegram connect deep link (t.me/<bot>?start=<token>). The merchant
 *  opens it and presses Start; the bot webhook then binds their chat. */
export async function createTelegramLink(): Promise<{ deep_link: string; expires_in: number }> {
  const tenantId = getTenantId();
  const body: Record<string, unknown> = {};
  if (tenantId) body.tenant_id = tenantId;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/settings/notification-destinations/telegram/link`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  }, { label: 'settings post telegram-link' });

  const envelope = await parseApiEnvelope<{ deep_link: string; expires_in: number }>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to create Telegram link');
  }
  return envelope.data;
}

/* ===== MCP (AI assistants) connection ===== */

/** Status of the merchant's MCP connection — metadata only, never a secret.
 *  `tools` mirrors the live server registry, so a refresh here picks up any
 *  tools added on the backend automatically. */
export interface McpStatus {
  enabled: boolean;
  server_url: string;
  api_key: { key_id: string; last4: string; created_at: string | null } | null;
  auth_token: { last4: string; created_at: string | null } | null;
  /** OAuth "sign in and approve" connections (one per connected assistant). */
  oauth?: { connections: number };
  last_used_at: string | null;
  /** Whether a connected assistant may only read, or also change things.
   *  Absent on an older API, which only ever read. */
  access?: 'read' | 'write';
  /** `changes` marks a tool that changes something; those are only offered
   *  to an assistant when `access` is 'write'. */
  tools: Array<{ name: string; description: string; changes?: boolean }>;
}

async function mcpRequest<T>(method: string, path = '', body?: Record<string, unknown>): Promise<T> {
  const tenantId = getTenantId();
  const qs = method === 'GET' || method === 'DELETE' ? (tenantId ? `?tenant_id=${tenantId}` : '') : '';
  const payload = method === 'GET' || method === 'DELETE' ? undefined : JSON.stringify({ ...(body ?? {}), ...(tenantId ? { tenant_id: tenantId } : {}) });
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/settings/mcp${path}${qs}`, {
    method,
    headers: authHeaders(),
    ...(payload ? { body: payload } : {}),
  }, { label: `settings ${method.toLowerCase()} mcp${path}` });

  const envelope = await parseApiEnvelope<T>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'MCP request failed');
  }
  return envelope.data;
}

export const fetchMcpStatus = () => mcpRequest<McpStatus>('GET');
export const updateMcpEnabled = (enabled: boolean) => mcpRequest<McpStatus>('PUT', '', { enabled });
/** Read only, or read and change — what a connected assistant may do. */
export const updateMcpAccess = (access: 'read' | 'write') => mcpRequest<McpStatus>('PUT', '', { access });
/** Generates (or rotates) the API key + secret. Plaintext returned once. */
export const generateMcpKey = () => mcpRequest<{ key_id: string; secret: string; bearer: string }>('POST', '/key');
export const revokeMcpKey = () => mcpRequest<McpStatus>('DELETE', '/key');
/** Generates (or rotates) the account authentication token. Plaintext returned once. */
export const generateMcpAuthToken = () => mcpRequest<{ token: string }>('POST', '/auth-token');
export const revokeMcpAuthToken = () => mcpRequest<McpStatus>('DELETE', '/auth-token');
/** Disconnects every OAuth-connected assistant ("sign in and approve" tokens). */
export const revokeMcpOauthConnections = () => mcpRequest<McpStatus>('DELETE', '/oauth-connections');

/** Consent page → backend: mint the OAuth authorization code after the
 *  merchant approves. 409 carries a workspace list when the account belongs
 *  to several tenants; the page shows a picker and retries with tenant_id. */
export async function issueMcpOauthCode(params: {
  client_id: string;
  redirect_uri: string;
  code_challenge: string;
  code_challenge_method: string;
  scope?: string;
  tenant_id?: string;
}): Promise<
  | { kind: 'code'; code: string; clientName: string }
  | { kind: 'choose_tenant'; tenants: Array<{ id: string; name: string }> }
> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/mcp/oauth/code`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  }, { label: 'mcp oauth code' });
  const envelope = await parseApiEnvelope<{ code?: string; client_name?: string; tenants?: Array<{ id: string; name: string }> }>(response);
  if (response.status === 409 && envelope.data?.tenants) {
    return { kind: 'choose_tenant', tenants: envelope.data.tenants };
  }
  if (!response.ok || !envelope.success || !envelope.data?.code) {
    throw new Error(envelope.message || 'Could not authorize the connection');
  }
  return { kind: 'code', code: envelope.data.code, clientName: envelope.data.client_name || 'AI assistant' };
}

export async function unlinkTelegramDestination(): Promise<NotificationDestinations> {
  const tenantId = getTenantId();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/settings/notification-destinations/telegram${qs}`, {
    method: 'DELETE',
    headers: authHeaders(),
  }, { label: 'settings delete telegram-link' });

  const envelope = await parseApiEnvelope<NotificationDestinations>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to disconnect Telegram');
  }
  return envelope.data;
}

/* ===== Third-party integrations ===== */

/** A single integration row as the API returns it. Secrets inside `config`
 *  are masked to `***` + last 4 on GET; PUT preserves the prior value when
 *  the incoming value starts with `***`, so the UI can safely echo masked
 *  strings back without leaking or overwriting credentials. */
export interface MerchantIntegration {
  slug: string;
  name: string;
  enabled: boolean;
  config: Record<string, string | null>;
  last_synced_at?: string | null;
}

export async function fetchSettingsIntegrations(): Promise<MerchantIntegration[]> {
  const tenantId = getTenantId();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/settings/integrations${qs}`, {
    method: 'GET',
    headers: authHeaders(),
  }, { label: 'settings get integrations' });

  const envelope = await parseApiEnvelope<{ integrations: MerchantIntegration[] }>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to load integrations');
  }
  return envelope.data.integrations;
}

/** `disconnect: true` removes everything saved for that integration and switches it off. */
export async function updateSettingsIntegrations(
  rows: Array<Pick<MerchantIntegration, 'slug' | 'enabled' | 'config'> & { disconnect?: boolean }>,
): Promise<MerchantIntegration[]> {
  const tenantId = getTenantId();
  const body: Record<string, unknown> = { integrations: rows };
  if (tenantId) body.tenant_id = tenantId;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/settings/integrations`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(body),
  }, { label: 'settings put integrations' });

  const envelope = await parseApiEnvelope<{ integrations: MerchantIntegration[] }>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Failed to update integrations');
  }
  return envelope.data.integrations;
}

/** Best-effort postcode extraction from a free-form address — mirrors
 *  the server-side regex in OrderService::extractPostcode so the
 *  client preview matches what the backend will compute. */
export function extractPostcodeFromAddress(address: string | null | undefined): string | null {
  if (!address) return null;
  // Scan every comma-separated segment, not just the string tail — geocoded
  // addresses routinely END with a country/state name ("…, 1996, Bangladesh"),
  // which made the old tail-anchored regex return null so no pricing zone
  // could ever match (the "zone fee is always $0" bug). The LAST digit-bearing
  // postcode-shaped segment wins, since postcodes sit after street numbers.
  const segments = address.trim().split(',');
  for (let i = segments.length - 1; i >= 0; i--) {
    const seg = segments[i].trim();
    // A postcode segment is a short token (3–11 chars) containing a digit and
    // nothing but alphanumerics / hyphen / space — "1996", "10001", "SW1A 1AA".
    if (!/^[A-Za-z0-9][A-Za-z0-9\- ]{1,9}[A-Za-z0-9]$/u.test(seg)) continue;
    if (!/\d/.test(seg)) continue;
    // Skip segments that are clearly street numbers glued to words ("12 Main
    // st") — a postcode segment has at most 2 space-separated tokens.
    const tokens = seg.split(/\s+/);
    if (tokens.length > 2) continue;
    // "NY 10001" → the digit token is the postcode; "SW1A 1AA" (both tokens
    // carry digits, UK style) stays whole.
    if (tokens.length === 2) {
      const digitTokens = tokens.filter((t) => /\d/.test(t));
      if (digitTokens.length === 1) return digitTokens[0];
    }
    return seg;
  }
  return null;
}

/** Great-circle distance in km. Returns null when either coord is
 *  missing so callers can short-circuit the distance dimension.
 *  Null-tolerant wrapper over the single shared implementation in
 *  services/routing (haversineDistanceKm) — do not re-implement the
 *  math here. */
export function haversineKm(
  a: { lat: number | null | undefined; lng: number | null | undefined },
  b: { lat: number | null | undefined; lng: number | null | undefined },
): number | null {
  if (a.lat == null || a.lng == null || b.lat == null || b.lng == null) return null;
  return haversineDistanceKm({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng });
}
