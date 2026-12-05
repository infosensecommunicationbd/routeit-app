import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import { AUTH_ERROR_CODES, type AuthErrorCode } from '../utils/authValidation';
import { prepareImageForUpload } from '../utils/imageUpload';

/**
 * Error thrown by every auth service call when the API returns an error.
 * Always carries a stable `code` (one of AUTH_ERROR_CODES) so the UI can
 * branch on the failure mode without inspecting message text.
 */
export class AuthError extends Error {
  constructor(
    public readonly code: AuthErrorCode | string,
    message: string,
    public readonly status: number = 0,
    public readonly fieldErrors?: Record<string, string[]>,
    public readonly retryAfter?: number,
    public readonly extra?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

function buildAuthError(payload: { message?: string; error_code?: string; errors?: Record<string, string[]>; data?: unknown }, status: number): AuthError {
  const code = (payload.error_code as string | undefined) || AUTH_ERROR_CODES.SERVER_ERROR;
  const data = (payload.data && typeof payload.data === 'object') ? payload.data as Record<string, unknown> : undefined;
  const retry = data && typeof data.retry_after === 'number' ? data.retry_after : undefined;
  return new AuthError(code, payload.message || 'Authentication failed', status, payload.errors, retry, data);
}

export interface AuthUser {
  id: number;
  name: string;
  email?: string | null;
  phone?: string | null;
  /** Profile photo URL the app renders (header avatar, profile card). Mirrors
   *  the backend `avatar_url` — see `normalizeAuthUser`. */
  photo?: string | null;
  /** Raw backend field. The server returns an absolute URL here; we copy it
   *  into `photo` so every existing `user.photo` reader keeps working. */
  avatar_url?: string | null;
  email_verified_at?: string | null;
  phone_verified_at?: string | null;
  is_platform_admin?: boolean;
  /** Set on driver users who were invited by a merchant with a temporary
   *  password. The dashboard / driver portal must force them through the
   *  existing change-password flow before allowing other navigation. */
  must_change_password?: boolean;
  /** Account creation timestamp (ISO 8601) from the backend. Rendered as a
   *  "Member since …" line on the profile card; absent on legacy sessions. */
  created_at?: string | null;
  /** Per-channel notification opt-ins. Round-trips through `updateProfile`. */
  notification_preferences?: { email: boolean; sms: boolean } | null;
}

interface PlatformAuthPayload {
  token: string;
  sso_token?: string;
  user: AuthUser;
  actor_type: string;
  /** Platform-admin sessions only: the console role this admin holds
   *  (`platform_super_admin`, `platform_finance`, …). */
  role?: string | null;
  /** Platform-admin sessions only: effective `platform.*` permission names.
   *  The console filters its own navigation from these; the API enforces the
   *  same set on every route, so a tampered local copy widens nothing. */
  permissions?: string[] | null;
  needs_verification?: boolean;
  email?: string;
  tenant?: {
    id: string;
    name: string;
    domain: string;
    role?: string;
    /** Merchant IANA timezone — the clock every app renders in. */
    timezone?: string;
  };
  /** Set when the backend short-circuits login because 2FA is enabled.
   *  When `true`, `token` is the short-lived challenge token and the
   *  caller must prompt for a code, then call `challengeTwoFactor` to
   *  exchange it for the real session token. */
  requires_2fa?: boolean;
  challenge_token?: string;
}

export class EmailNotVerifiedError extends AuthError {
  constructor(public email: string, message?: string) {
    super(
      AUTH_ERROR_CODES.EMAIL_NOT_VERIFIED,
      message || 'Please verify your email address before logging in.',
      403,
    );
    this.name = 'EmailNotVerifiedError';
  }
}

export interface RegisterVerificationPending {
  needsVerification: true;
  email: string;
  /** False when the account was created but the mail provider refused the
   *  verification email — the person is told to resend rather than to check
   *  an inbox nothing reached. Undefined on older API builds (treated as sent). */
  emailSent?: boolean;
}

/**
 * Tenant register can require verification over either channel: email (a link
 * is mailed) or phone (an SMS OTP). `verificationChannel` says which — `email`
 * is populated for the email channel, `phone` for the phone channel. Phone
 * verification only applies when the tenant has an SMS/OTP provider configured;
 * otherwise the backend issues a session directly (graceful degradation).
 */
export interface TenantRegisterVerificationPending {
  needsVerification: true;
  verificationChannel: 'email' | 'phone';
  email?: string;
  phone?: string;
  /** The identifier already belonged to a Routeit account (on this or another
   *  store) and the supplied password matched, so sign-up attached that
   *  account here rather than creating a new one. Surfaced so the user is told
   *  their existing account was used instead of it happening silently. */
  linkedExistingAccount?: boolean;
  /** See RegisterVerificationPending.emailSent. */
  emailSent?: boolean;
  /** A repeat of a sign-up that was never verified: nothing new was created,
   *  the server re-sent the verification link to the account that already
   *  exists. Handled exactly like a first sign-up awaiting verification. */
  alreadyRegistered?: boolean;
  /** The server's own wording for the outcome. Only populated alongside
   *  `alreadyRegistered`, where the default "Account created" copy would be
   *  untrue. */
  message?: string;
}

export type PlatformRegisterResult =
  | { needsVerification: false; payload: PlatformAuthPayload }
  | RegisterVerificationPending;

export type TenantRegisterResult =
  | { needsVerification: false; payload: TenantAuthPayload; linkedExistingAccount?: boolean }
  | TenantRegisterVerificationPending;

/**
 * Every actor type the app knows about. Backed by what each login
 * service writes into `localStorage.routeit_auth_actor_type`:
 * - Platform domain merchant owner → `merchant_owner`
 * - Platform admin → `platform_admin`
 * - Tenant subdomain merchant → `tenant_merchant`
 * - Tenant subdomain customer → `tenant_customer`
 * - Tenant subdomain driver → `tenant_driver`
 */
export type ActorType =
  | 'merchant_owner'
  | 'platform_admin'
  | 'tenant_merchant'
  | 'tenant_customer'
  | 'tenant_driver';

/**
 * Where to silently redirect each actor when they land on a portal
 * that isn't theirs (e.g., a logged-in customer who manually navigates
 * to `/dashboard/orders`). Keyed by `actorType`; consumed by
 * `<ActorGuard>` and the per-layout fallback checks.
 */
export const ACTOR_HOMES: Record<ActorType, string> = {
  merchant_owner:  '/dashboard',
  platform_admin:  '/admin',
  tenant_merchant: '/dashboard',
  tenant_customer: '/customer/dashboard',
  tenant_driver:   '/driver/dashboard',
};

export interface AuthSession {
  token: string;
  user: AuthUser;
  actorType: string;
  /** Dashboard (staff) sessions only: the member's real role on this tenant
   *  (`owner`, `admin`, `dispatcher`, custom role names). Absent on customer/
   *  driver sessions and on legacy sessions that pre-date role-aware login. */
  staffRole?: string | null;
  /** Dashboard (staff) sessions only: effective permission names. `null` on
   *  legacy/owner-apex sessions — treat null as "unknown, be permissive; the
   *  server enforces". Read via `can()` in services/team.ts. */
  permissions?: string[] | null;
  /** Platform-admin sessions only: the console role. Kept separate from
   *  `staffRole` so merchant-side readers of that field are never handed a
   *  platform role name. Read via `adminRole()` in services/platformAdmin. */
  platformRole?: string | null;
  tenant?: {
    id: string;
    /** Short, human-readable merchant code (e.g. `ALCA`, `WALM`,
     *  `ALCA2`). Allocated by the backend at registration, immutable
     *  to the merchant, doubles as the per-merchant order-number
     *  prefix (`#ALCA-1006`). May be absent on legacy sessions that
     *  pre-date the column; callers should fall back to deriving a
     *  prefix from `name`. */
    code?: string;
    /** Optional merchant-set sub-prefix that gets injected between
     *  the system `code` and the order sequence number — orders
     *  become `#ALCA-URGNT-1006` instead of `#ALCA-1006`. Null/
     *  undefined falls back to the plain `#code-NNNN` shape.
     *  Editable from Settings → Business profile. */
    order_prefix?: string | null;
    name: string;
    domain: string;
    role?: string;
    /** Merchant IANA timezone (e.g. `America/New_York`). The single clock
     *  every app — merchant, driver, customer — renders dates/times in.
     *  Supplied by the backend in the login / `/auth/me` tenant block for
     *  all actor types; read via `getMerchantTimezone()` in `utils/date`. */
    timezone?: string;
    /** Merchant ISO 4217 currency code (e.g. `USD`, `BDT`). Carried in the
     *  login / `/auth/me` tenant block alongside `timezone` so brand-less
     *  money surfaces format in the merchant's currency instead of defaulting
     *  to USD. Absent on legacy sessions; read via `getMerchantCurrency()` in
     *  `utils/money`. */
    currency?: string;
    /** Merchant operating country (nnjeim/world id). Carried in the login /
     *  `/auth/me` tenant block so this tenant's customers and drivers inherit
     *  it (locked) on every address/country field. Absent on legacy sessions;
     *  read via `getMerchantCountryId()` in `utils/regional`. */
    country_id?: number | null;
    /** The merchant's plan: name, state, and the feature switches it turns
     *  on. Carried on every merchant session payload so the dashboard can
     *  gate navigation without a second request. Absent on legacy sessions
     *  and treated as unrestricted; read via `services/planFeatures`. */
    plan?: SessionPlan | null;
  };
}

export const AUTH_SESSION_UPDATED_EVENT = 'routeit-auth-updated';
import type { SessionPlan } from './planFeatures';

export interface MerchantSummary {
  id: string;
  name: string;
  domain: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
  owners: Array<{
    id: number;
    name: string;
    email?: string | null;
    phone?: string | null;
    email_verified_at?: string | null;
  }>;
}

export interface MerchantProfile {
  business_name: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  website?: string | null;
  timezone: string;
  currency: string;
  language: string;
  logo_url?: string | null;
  /** Optional merchant-set sub-prefix injected into order numbers
   *  between the system `code` and the sequence — e.g. `ALCA-URGNT-0001`.
   *  Null/empty falls back to the plain `#ALCA-0001` shape. */
  order_prefix?: string | null;
}

export interface MerchantLocation {
  id: number;
  name: string;
  address: string;
  phone?: string | null;
  is_active: boolean;
  operating_hours?: Record<string, { open: string; close: string; closed: boolean }>;
  created_at?: string;
  updated_at?: string;
}

export interface MerchantSettingsPayload {
  tenant: {
    id: string;
    /** Merchant code (`ALCA`, `WALM`, …). See `AuthSession.tenant.code`. */
    code?: string;
    /** Merchant-set order sub-prefix (`URGNT`). See `AuthSession.tenant.order_prefix`. */
    order_prefix?: string | null;
    name: string;
    domain: string;
    is_active: boolean;
  };
  profile: MerchantProfile;
  locations: MerchantLocation[];
}

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

async function request<T>(path: string, body: Record<string, string | number | null | undefined>): Promise<T> {
  const sanitizedBody = Object.fromEntries(
    Object.entries(body).filter(([, value]) => value !== undefined && value !== '')
  );

  let response: Response;
  try {
    response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(sanitizedBody),
    }, { label: `auth request ${path}` });
  } catch (err) {
    throw new AuthError(
      AUTH_ERROR_CODES.NETWORK_ERROR,
      err instanceof Error ? err.message : 'Network request failed',
      0,
    );
  }

  const payload = await parseApiEnvelope<T>(response);

  if (!response.ok || !payload.success || !payload.data) {
    throw buildAuthError(payload, response.status);
  }

  return payload.data;
}

/**
 * Build headers for an authorized request, auto-forwarding X-Tenant-Domain
 * from the stored session when present. Required so tenant-scoped endpoints
 * (which run behind the `tenant` middleware) can resolve the correct tenant
 * even though the API lives on its own host. Platform routes ignore the header.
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

async function authorizedGet<T>(path: string, token: string): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers: authHeaders(token),
  }, { label: `auth get ${path}` });

  const payload = await parseApiEnvelope<T>(response);

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data;
}

async function authorizedPatch<T>(path: string, token: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'PATCH',
    headers: authHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  }, { label: `auth patch ${path}` });

  const payload = await parseApiEnvelope<T>(response);

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data;
}

async function authorizedPut<T>(path: string, token: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'PUT',
    headers: authHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  }, { label: `auth put ${path}` });

  const payload = await parseApiEnvelope<T>(response);

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data;
}

async function authorizedPost<T>(path: string, token: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: authHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  }, { label: `auth post ${path}` });

  const payload = await parseApiEnvelope<T>(response);

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data;
}

async function authorizedDelete<T>(path: string, token: string): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  }, { label: `auth delete ${path}` });

  const payload = await parseApiEnvelope<T>(response);

  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }

  return (payload.data as T) ?? ({} as T);
}

async function authorizedDeleteWithBody<T>(path: string, token: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'DELETE',
    headers: authHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  }, { label: `auth delete ${path}` });

  const payload = await parseApiEnvelope<T>(response);

  if (!response.ok || !payload.success) {
    // AuthError (not a bare Error) so callers can read the Laravel-shaped
    // `errors` map and render them under the matching field.
    throw buildAuthError(payload, response.status);
  }

  return (payload.data as T) ?? ({} as T);
}

async function requestWithVerificationCheck<T>(path: string, body: Record<string, string | undefined>): Promise<T> {
  const sanitizedBody = Object.fromEntries(
    Object.entries(body).filter(([, value]) => value !== undefined && value !== '')
  );

  let response: Response;
  try {
    response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(sanitizedBody),
    }, { label: `auth request ${path}` });
  } catch (err) {
    throw new AuthError(
      AUTH_ERROR_CODES.NETWORK_ERROR,
      err instanceof Error ? err.message : 'Network request failed',
      0,
    );
  }

  const payload = await parseApiEnvelope<T & { needs_verification?: boolean; email?: string }>(response);

  if (response.status === 403 && payload.data && (payload.data as { needs_verification?: boolean }).needs_verification) {
    const data = payload.data as { needs_verification: boolean; email: string };
    throw new EmailNotVerifiedError(data.email, payload.message);
  }

  if (!response.ok || !payload.success || !payload.data) {
    throw buildAuthError(payload, response.status);
  }

  return payload.data as T;
}

export async function platformLogin(params: {
  email?: string;
  phone?: string;
  password: string;
  tenantDomain?: string;
}): Promise<PlatformAuthPayload> {
  return requestWithVerificationCheck<PlatformAuthPayload>('/platform/auth/login', {
    email: params.email,
    phone: params.phone,
    password: params.password,
    tenant_domain: params.tenantDomain,
  });
}

export async function platformAdminLogin(params: { email?: string; phone?: string; password: string }): Promise<PlatformAuthPayload> {
  return request<PlatformAuthPayload>('/platform/admin/auth/login', {
    email: params.email,
    phone: params.phone,
    password: params.password,
  });
}

export async function platformRegister(
  name: string,
  email: string,
  password: string,
  companyName: string,
  phone?: string,
  countryId?: number | null,
  timezone?: string,
): Promise<PlatformRegisterResult> {
  const data = await request<PlatformAuthPayload & { verification_email_sent?: boolean }>('/platform/auth/register', {
    name,
    email,
    phone,
    password,
    company_name: companyName,
    country_id: countryId ?? null,
    // Optional at signup — `request()` drops empty/undefined, so a blank
    // value simply isn't sent and the backend keeps its tenant default.
    timezone,
  });
  if (data.needs_verification && data.email) {
    return { needsVerification: true, email: data.email, emailSent: data.verification_email_sent !== false };
  }
  return { needsVerification: false, payload: data };
}

export async function platformForgotPassword(params: { email?: string; phone?: string } | string): Promise<{ method: 'email' | 'phone'; expires_in?: number }> {
  // Backwards-compat: callers that still pass a bare email string get the
  // same email behavior they had before.
  const body = typeof params === 'string'
    ? { email: params }
    : { email: params.email, phone: params.phone };
  return request<{ method: 'email' | 'phone'; expires_in?: number }>('/platform/auth/forgot-password', body);
}

export async function platformResetPassword(params: {
  email?: string;
  token?: string;
  phone?: string;
  code?: string;
  password: string;
}): Promise<void> {
  await request<Record<string, never>>('/platform/auth/reset-password', {
    email: params.email,
    token: params.token,
    phone: params.phone,
    code: params.code,
    password: params.password,
  });
}

// ── Cross-subdomain SSO + logout propagation ──
// Both use cookies scoped to .routeit.live so apex and subdomains can see them.

const LOGOUT_COOKIE = 'routeit_logout';
const SSO_COOKIE = 'routeit_sso';

function cookieDomain(): string | null {
  const host = window.location.hostname.toLowerCase();
  if (host.endsWith('routeit.live')) return '.routeit.live';
  return null; // localhost/vercel: can't share across subdomains anyway
}

function writeSsoCookie(ssoToken: string): void {
  const domain = cookieDomain();
  const parts = [
    `${SSO_COOKIE}=${encodeURIComponent(ssoToken)}`,
    'path=/',
    'max-age=2592000', // 30 days
    'samesite=lax',
  ];
  if (domain) parts.push(`domain=${domain}`);
  if (window.location.protocol === 'https:') parts.push('secure');
  document.cookie = parts.join('; ');
}

function readSsoCookie(): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${SSO_COOKIE}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

/** True when a `.routeit.live` SSO cookie is present. Lets the tenant merchant
 *  login surface decide whether to attempt a silent SSO self-heal before
 *  showing the form — a merchant who still holds a valid cookie recovers
 *  automatically instead of re-typing credentials. */
export function hasSsoCookie(): boolean {
  return readSsoCookie() !== null;
}

function deleteSsoCookie(): void {
  const domain = cookieDomain();
  const parts = [`${SSO_COOKIE}=`, 'path=/', 'max-age=0', 'samesite=lax'];
  if (domain) parts.push(`domain=${domain}`);
  document.cookie = parts.join('; ');
}

function writeLogoutCookie(userId: number): void {
  const payload = JSON.stringify({ uid: userId, at: Date.now() });
  const domain = cookieDomain();
  const parts = [
    `${LOGOUT_COOKIE}=${encodeURIComponent(payload)}`,
    'path=/',
    'max-age=2592000', // 30 days
    'samesite=lax',
  ];
  if (domain) parts.push(`domain=${domain}`);
  if (window.location.protocol === 'https:') parts.push('secure');
  document.cookie = parts.join('; ');
}

function readLogoutCookie(): { uid: number; at: number } | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${LOGOUT_COOKIE}=([^;]*)`));
  if (!match) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(match[1]));
    if (typeof parsed?.uid === 'number' && typeof parsed?.at === 'number') return parsed;
  } catch { /* ignore */ }
  return null;
}

/** If a logout cookie exists for the currently-stored user, clear the local session.
 *  Call this once at app startup to propagate cross-subdomain logouts. */
export function detectCrossDomainLogout(): void {
  const userRaw = localStorage.getItem('routeit_auth_user');
  const sessionAtRaw = localStorage.getItem('routeit_auth_session_at');
  if (!userRaw) return;
  const cookie = readLogoutCookie();
  if (!cookie) return;
  try {
    const user = JSON.parse(userRaw) as AuthUser;
    const sessionAt = sessionAtRaw ? parseInt(sessionAtRaw, 10) : 0;
    if (user.id === cookie.uid && cookie.at > sessionAt) {
      // same user, and the logout happened after this session was created → clear
      localStorage.removeItem('routeit_auth_token');
      localStorage.removeItem('routeit_auth_user');
      localStorage.removeItem('routeit_auth_actor_type');
      localStorage.removeItem('routeit_auth_tenant');
      localStorage.removeItem('routeit_auth_session_at');
    }
  } catch { /* ignore */ }
}

/** Resolve a backend `/storage/...` avatar path to an absolute URL. The API is
 *  served from a different origin than the SPA, so a relative path on an
 *  `<img src>` would resolve against the SPA host and 404. Already-absolute
 *  (http) URLs pass through. Mirrors `resolveAvatarUrl` in services/customers. */
function resolveAvatarUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const host = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${host}${path.startsWith('/') ? '' : '/'}${path}`;
}

/**
 * Copy the backend `avatar_url` into the `photo` field every UI surface reads
 * (resolving it to an absolute URL). The server is the source of truth for the
 * profile photo, so doing this at the storage boundary is what makes an uploaded
 * photo survive a logout/login — previously the photo lived only in localStorage
 * and vanished on re-login because login responses never carried it.
 */
export function normalizeAuthUser(user: AuthUser): AuthUser {
  if (!user) return user;
  const photo = user.photo ?? resolveAvatarUrl(user.avatar_url) ?? null;
  return { ...user, photo };
}

export function persistAuthSession(payload: PlatformAuthPayload): void {
  // Wrapped in try-catch because Safari Private and Firefox Private throw
  // QuotaExceededError on every localStorage write. Without this guard the
  // login flow throws here and the user bounces straight back to /login
  // with no error — looks exactly like a wrong-password loop.
  try {
    localStorage.setItem('routeit_auth_token', payload.token);
    localStorage.setItem('routeit_auth_user', JSON.stringify(normalizeAuthUser(payload.user)));
    localStorage.setItem('routeit_auth_actor_type', payload.actor_type);
    localStorage.setItem('routeit_auth_session_at', String(Date.now()));

    // Platform-admin role + permissions. Permissions share the key the
    // dashboard already uses so `can()` works unchanged for both actors;
    // the role gets its own key so it never shadows a merchant staff role.
    if (payload.permissions) {
      localStorage.setItem('routeit_auth_permissions', JSON.stringify(payload.permissions));
    }
    if (payload.role) {
      localStorage.setItem('routeit_auth_platform_role', payload.role);
    }

    if (payload.tenant) {
      localStorage.setItem('routeit_auth_tenant', JSON.stringify(payload.tenant));
    } else {
      localStorage.removeItem('routeit_auth_tenant');
    }
  } catch {
    // Private mode or quota — session lives in memory for this tab only.
  }

  // Persist SSO token for cross-subdomain merchant sessions
  if (payload.sso_token) {
    try {
      localStorage.setItem('routeit_sso_token', payload.sso_token);
    } catch {
      // Same private-mode degradation.
    }
    writeSsoCookie(payload.sso_token);
  }
}

export function getAuthSession(): AuthSession | null {
  const token = localStorage.getItem('routeit_auth_token');
  const userRaw = localStorage.getItem('routeit_auth_user');
  const actorType = localStorage.getItem('routeit_auth_actor_type');
  const tenantRaw = localStorage.getItem('routeit_auth_tenant');

  if (!token || !userRaw || !actorType) {
    return null;
  }

  try {
    const user = JSON.parse(userRaw) as AuthUser;
    const tenant = tenantRaw ? (JSON.parse(tenantRaw) as AuthSession['tenant']) : undefined;
    const staffRole = localStorage.getItem('routeit_auth_staff_role');
    const permissionsRaw = localStorage.getItem('routeit_auth_permissions');
    let permissions: string[] | null = null;
    if (permissionsRaw) {
      const parsed = JSON.parse(permissionsRaw);
      if (Array.isArray(parsed)) permissions = parsed as string[];
    }

    return {
      token,
      user,
      actorType,
      tenant,
      staffRole,
      permissions,
      platformRole: localStorage.getItem('routeit_auth_platform_role'),
    };
  } catch {
    return null;
  }
}

/**
 * Stamp the stored session user as verified — only when the verify link was
 * for THAT user. A link opened in a browser still signed in as somebody else
 * must not mark the wrong account verified.
 */
export function markLocalUserEmailVerified(userId: number): void {
  const raw = localStorage.getItem('routeit_auth_user');
  if (!raw) return;
  try {
    const user = JSON.parse(raw) as AuthUser;
    if (Number(user.id) !== userId) return;
    user.email_verified_at = new Date().toISOString();
    localStorage.setItem('routeit_auth_user', JSON.stringify(user));
  } catch {
    // ignore
  }
}

export function syncStoredAuthUser(user: AuthUser): void {
  localStorage.setItem('routeit_auth_user', JSON.stringify(user));
  window.dispatchEvent(new CustomEvent(AUTH_SESSION_UPDATED_EVENT, { detail: { user } }));
}

/**
 * Merge updates into the persisted tenant slice of the current
 * session. Used by Settings → Profile when the merchant edits a
 * tenant-level field (business name, order prefix, …) so other
 * surfaces — the Add Order wizard's prefix display, the dashboard
 * header — see the change without waiting for a re-login.
 */
export function syncStoredTenant(patch: Partial<NonNullable<AuthSession['tenant']>>): void {
  const raw = localStorage.getItem('routeit_auth_tenant');
  if (!raw) return;
  try {
    const tenant = JSON.parse(raw) as NonNullable<AuthSession['tenant']>;
    const merged = { ...tenant, ...patch };
    localStorage.setItem('routeit_auth_tenant', JSON.stringify(merged));
    window.dispatchEvent(new CustomEvent(AUTH_SESSION_UPDATED_EVENT, { detail: { tenant: merged } }));
  } catch {
    // Stored tenant was malformed — drop it rather than crashing.
  }
}

/**
 * Drop the locally stored session ONLY — no server-side revoke, no
 * cross-subdomain logout broadcast, and the shared `.routeit.live` SSO
 * cookie is left in place.
 *
 * This is the "our token is provably dead" path, not a user logout: the
 * server answered 401, so there is nothing left to revoke, and the other
 * origins (a tenant dashboard signed in with its own `tenant_merchant`
 * token) must NOT be logged out as collateral. Keeping the SSO cookie is
 * what lets `trySsoExchange` immediately mint a working replacement.
 */
export function forgetLocalAuthSession(): void {
  for (const key of [
    'routeit_auth_token',
    'routeit_auth_user',
    'routeit_auth_actor_type',
    'routeit_auth_tenant',
    'routeit_auth_session_at',
    'routeit_auth_staff_role',
    'routeit_auth_permissions',
    'routeit_auth_platform_role',
  ]) {
    try { localStorage.removeItem(key); } catch { /* private mode / quota */ }
  }
  // Re-render the header/account menu against the now-empty session.
  window.dispatchEvent(new CustomEvent(AUTH_SESSION_UPDATED_EVENT, { detail: {} }));
}

export function clearAuthSession(): void {
  // Broadcast logout to other subdomains BEFORE clearing localStorage
  const userRaw = localStorage.getItem('routeit_auth_user');
  if (userRaw) {
    try {
      const user = JSON.parse(userRaw) as AuthUser;
      if (typeof user?.id === 'number') writeLogoutCookie(user.id);
    } catch { /* ignore */ }
  }

  // Revoke SSO token server-side + delete shared cookie (fire and forget)
  const ssoToken = localStorage.getItem('routeit_sso_token') || readSsoCookie();
  if (ssoToken) {
    void fetch(`${API_BASE_URL}/platform/auth/sso/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ sso_token: ssoToken }),
    }).catch(() => { /* ignore */ });
  }
  deleteSsoCookie();

  // Revoke the Sanctum access token server-side too (fire and forget). The
  // SSO revoke above only kills the cross-subdomain SSO token; without this
  // the per-actor access token stays valid on the server until natural
  // expiry even after logout, so a token lifted from localStorage keeps
  // working. Pick the logout endpoint by actor (same routing every authed
  // request uses) and send the matching Authorization (+ X-Tenant-Domain).
  const session = getAuthSession();
  if (session?.token) {
    const logoutPath = session.actorType === 'platform_admin'
      ? '/platform/admin/auth/logout'
      : session.actorType === 'merchant_owner'
        ? '/platform/auth/logout'
        : session.actorType.startsWith('tenant_')
          ? '/auth/logout'
          : null;
    if (logoutPath) {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${session.token}`,
      };
      // Tenant logout runs behind ResolveTenant — it needs the domain.
      if (logoutPath === '/auth/logout' && session.tenant?.domain) {
        headers['X-Tenant-Domain'] = session.tenant.domain;
      }
      void fetch(`${API_BASE_URL}${logoutPath}`, { method: 'POST', headers })
        .catch(() => { /* best-effort: never block local logout on the network */ });
    }
  }

  localStorage.removeItem('routeit_auth_token');
  localStorage.removeItem('routeit_auth_user');
  localStorage.removeItem('routeit_auth_actor_type');
  localStorage.removeItem('routeit_auth_tenant');
  localStorage.removeItem('routeit_auth_session_at');
  localStorage.removeItem('routeit_auth_staff_role');
  localStorage.removeItem('routeit_auth_permissions');
  localStorage.removeItem('routeit_auth_platform_role');
  localStorage.removeItem('routeit_sso_token');

  // Also sweep layout/brand keys that aren't actor-scoped on write but
  // would otherwise bleed from one actor's session into the next when
  // the same browser switches actors. The auth keys above are the
  // identity carrier; these are the visual artefacts that follow.
  for (const k of [
    'routeit_dashboard_sidebar_collapsed',
    'routeit_customer_sidebar_collapsed',
    'routeit_driver_sidebar_collapsed',
    'routeit_driver_card_view',
    'routeit_company_name',
    'routeit_company_logo_url',
  ]) {
    try { localStorage.removeItem(k); } catch { /* ignore */ }
  }
}

/**
 * If no local merchant session exists but a .routeit.live SSO cookie does,
 * exchange the cookie for a fresh session. Call once at app startup.
 * Returns true if a session was established.
 */
// ── SSO exchange resilience ──
// The apex→subdomain hand-off carries the merchant session across origins via
// the shared `.routeit.live` cookie ALONE; the subdomain must trade it for a
// real session on first load. A single transient failure here — a Cloudflare
// gateway error (520/522/524, surfaced by parseApiEnvelope as a non-JSON
// `success:false`), an origin 5xx, a rate-limit, a request timeout, or a plain
// network blip — used to BOTH fail to seat a session AND delete the shared
// cookie, stranding the merchant on the tenant `/login` until a brand-new apex
// re-login re-minted it. The token is reusable (backend `consume()` never
// deletes it: 30-day TTL, unthrottled), so retrying the exact same token is
// always safe. We now retry transient failures and delete the cookie ONLY on a
// definitive 401 (invalid/expired/consumed token, or platform admin).
const SSO_EXCHANGE_TIMEOUT_MS = 8000;
const SSO_EXCHANGE_MAX_ATTEMPTS = 3;
const SSO_EXCHANGE_TRANSIENT_STATUS = new Set([408, 429, 500, 502, 503, 504, 520, 522, 524]);

function ssoExchangeBackoffMs(attempt: number): number {
  // attempt is 1-based; back off ~0.5s then ~1.5s, with mild jitter so parallel
  // tabs don't retry in lockstep.
  const base = attempt === 1 ? 500 : 1500;
  return base + Math.floor(Math.random() * 250);
}

const ssoSleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function trySsoExchange(context: 'platform' | 'tenant', tenantDomain?: string): Promise<boolean> {
  // Skip if we already have a local session
  if (getAuthSession()) return false;

  const ssoToken = readSsoCookie();
  if (!ssoToken) return false;

  const path = context === 'tenant' ? '/auth/sso/exchange' : '/platform/auth/sso/exchange';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (context === 'tenant' && tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  for (let attempt = 1; attempt <= SSO_EXCHANGE_MAX_ATTEMPTS; attempt++) {
    let response: Response;
    try {
      response = await fetchWithDiagnostics(
        `${API_BASE_URL}${path}`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ sso_token: ssoToken }),
        },
        { timeoutMs: SSO_EXCHANGE_TIMEOUT_MS, label: `SSO exchange ${path}` },
      );
    } catch (err) {
      // Thrown ⇒ timeout or network failure ⇒ transient. NEVER delete the
      // cookie here — a blip must not nuke an otherwise-valid session carrier.
      if (attempt < SSO_EXCHANGE_MAX_ATTEMPTS) {
        await ssoSleep(ssoExchangeBackoffMs(attempt));
        continue;
      }
      console.warn('[auth] SSO exchange failed (network/timeout) after retries:', err);
      return false;
    }

    // Definitive "this token is invalid/expired/consumed" (or platform admin) —
    // the ONLY branch that clears the shared cookie so we don't retry a dead
    // token forever. Checked before parsing the body.
    if (response.status === 401) {
      deleteSsoCookie();
      return false;
    }

    // Definitive but NOT a bad-token signal — keep the cookie so a later reload
    // or self-heal can still recover: 400 = no tenant context, 403 = not an
    // owner of this tenant, 404 = tenant host not resolvable. Short-circuiting
    // 403 here (before parseApiEnvelope) also keeps the exchange's own 403 away
    // from `maybeRecoverFromStaleSession`, which only reacts to "actor scope".
    if (response.status === 400 || response.status === 403 || response.status === 404) {
      return false;
    }

    const payload = await parseApiEnvelope<PlatformAuthPayload | TenantAuthPayload>(response);

    if (response.ok && payload.success && payload.data) {
      if (context === 'platform') {
        const data = payload.data as PlatformAuthPayload;
        persistAuthSession({ ...data, actor_type: data.actor_type || 'merchant_owner' });
      } else {
        const data = payload.data as TenantAuthPayload;
        // Tenant exchange always returns role='owner' for merchants — map to 'merchant'
        persistTenantAuthSession({ ...data, role: 'merchant' });
      }
      return true;
    }

    // Retryable 5xx/52x/429/408, or a 2xx with a malformed `success:false`
    // body — back off and try again with the SAME reusable token; on the last
    // attempt give up WITHOUT deleting the cookie so a reload/self-heal can
    // still recover.
    if (attempt < SSO_EXCHANGE_MAX_ATTEMPTS && (SSO_EXCHANGE_TRANSIENT_STATUS.has(response.status) || !payload.success)) {
      await ssoSleep(ssoExchangeBackoffMs(attempt));
      continue;
    }
    return false;
  }

  return false;
}

/**
 * Refresh the apex (platform) session's stored user from the server.
 *
 * The apex domain (routeit.live) and each merchant's dashboard subdomain are
 * separate origins with separate localStorage. The apex merchant session is
 * hydrated once — at login or via `trySsoExchange` (which bails the moment a
 * session already exists) — and then never refreshed. So when a merchant
 * changes their profile photo in the dashboard, only the dashboard-origin
 * session picks it up; the apex session keeps its stale `avatar_url`, which is
 * why the marketing header showed an old avatar while the dashboard showed the
 * new one.
 *
 * Re-fetching `/platform/auth/me` and syncing the normalized user back into the
 * stored session brings the apex avatar/name/email current. The landing header
 * (and any other apex surface) re-renders via the AUTH_SESSION_UPDATED_EVENT
 * that `syncStoredAuthUser` fires. Best-effort: a network or permission failure
 * leaves the cached session untouched rather than logging the user out.
 *
 * Scoped to `merchant_owner` — the only actor whose session lives on a
 * different origin than where it's edited. Platform admins edit their profile
 * on the apex origin itself, so their session self-heals without a round-trip.
 */
export async function refreshPlatformAuthUser(): Promise<void> {
  const session = getAuthSession();
  if (!session || session.actorType !== 'merchant_owner') return;
  try {
    const response = await fetchWithDiagnostics(
      `${API_BASE_URL}/platform/auth/me`,
      { method: 'GET', headers: authHeaders(session.token) },
      { label: 'auth get /platform/auth/me' },
    );

    // A 401 here is not a transient failure: Sanctum could not resolve the
    // bearer token at all, so the apex session we are holding is dead (the
    // token row was revoked by a logout elsewhere or pruned by the
    // one-session-per-device sweep). Keeping it means every authed apex
    // surface — the Help Center support page most visibly — renders the raw
    // "Unauthenticated." error while the header still shows an avatar. Drop
    // the local keys and let the shared `.routeit.live` SSO cookie (reusable,
    // 30-day TTL) mint a fresh one; if that fails the user is simply signed
    // out on apex, which is the truth.
    if (response.status === 401) {
      forgetLocalAuthSession();
      await trySsoExchange('platform');
      return;
    }

    const payload = await parseApiEnvelope<{ user: AuthUser }>(response);
    if (!response.ok || !payload.success || !payload.data?.user) return;
    syncStoredAuthUser(normalizeAuthUser(payload.data.user));
  } catch {
    // Best-effort refresh — a stale avatar must never break the page.
  }
}

/**
 * Refresh the signed-in dashboard member's real role + permission set from
 * the server (tenant `/auth/me`) and re-persist them into the session.
 *
 * Login and the SSO exchange write these once, but two situations leave a
 * session stale — and because `can()` is permissive when the list is
 * absent, both read as "member has full access" in the UI:
 *   1. sessions created before role-aware login shipped (no permissions
 *      key at all), and
 *   2. an admin editing a role's permissions while the member is signed
 *      in (old list persists until re-login).
 * The same call brings the tenant's PLAN block current. Login writes it
 * once, and an admin approving a plan request (or assigning a plan) changes
 * it server-side while the merchant is signed in — without this, the "Your
 * plan" card, the plan-gated navigation and the branding banner kept naming
 * the old plan until the merchant logged out and back in.
 *
 * DashboardLayout calls this on mount and window focus, and the billing tab
 * calls it after every load; listeners re-run the nav/tab gating off
 * AUTH_SESSION_UPDATED_EVENT. Best-effort — a network failure never breaks
 * the dashboard, the server still enforces.
 */
export async function refreshTenantSessionPermissions(): Promise<void> {
  const session = getAuthSession();
  if (!session?.token || session.actorType !== 'tenant_merchant' || !session.tenant?.domain) return;
  try {
    const response = await fetchWithDiagnostics(`${API_BASE_URL}/auth/me`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${session.token}`,
        'X-Tenant-Domain': session.tenant.domain,
      },
    }, { label: 'auth me (permissions refresh)' });
    const payload = await parseApiEnvelope<{
      staff_role?: string | null;
      permissions?: string[] | null;
      tenant?: { plan?: SessionPlan | null } | null;
    }>(response);
    if (!response.ok || !payload.success || !payload.data) return;

    const staffRole = payload.data.staff_role ?? null;
    const permissions = Array.isArray(payload.data.permissions) ? payload.data.permissions : null;
    // Only a payload that carries the block may overwrite it: an older
    // backend that omits `tenant.plan` must not wipe what login stored.
    const planUpdate = payload.data.tenant && 'plan' in payload.data.tenant
      ? { plan: payload.data.tenant.plan ?? null }
      : null;
    try {
      if (staffRole) localStorage.setItem('routeit_auth_staff_role', staffRole);
      else localStorage.removeItem('routeit_auth_staff_role');
      if (permissions) localStorage.setItem('routeit_auth_permissions', JSON.stringify(permissions));
      else localStorage.removeItem('routeit_auth_permissions');
      if (planUpdate) {
        const tenantRaw = localStorage.getItem('routeit_auth_tenant');
        if (tenantRaw) {
          const tenant = JSON.parse(tenantRaw) as NonNullable<AuthSession['tenant']>;
          localStorage.setItem('routeit_auth_tenant', JSON.stringify({ ...tenant, ...planUpdate }));
        }
      }
    } catch { /* private mode / quota — session stays in-memory only */ }

    window.dispatchEvent(new CustomEvent(AUTH_SESSION_UPDATED_EVENT, { detail: { staffRole, permissions, plan: planUpdate?.plan } }));
  } catch {
    // Best-effort refresh — the server-side gates remain authoritative.
  }
}

/**
 * Bring the stored plan's access level in line with the billing endpoint.
 *
 * The session refresh above only runs for tenant-merchant sessions, so an
 * owner session can carry a stale "restricted" after a trial has started —
 * and the dashboard's subscription gate would then send them straight back
 * to the pricing step. The billing payload's `has_access` comes from the
 * same server-side check the API enforces, so it is safe to mirror.
 */
export function syncSessionPlanAccess(hasAccess: boolean): void {
  try {
    const tenantRaw = localStorage.getItem('routeit_auth_tenant');
    if (!tenantRaw) return;
    const tenant = JSON.parse(tenantRaw) as NonNullable<AuthSession['tenant']>;
    const plan = tenant.plan;
    if (!plan) return;
    const locked = plan.access_level === 'restricted';
    if (locked !== hasAccess) return;
    const next: SessionPlan = {
      ...plan,
      access_level: hasAccess ? 'full' : 'restricted',
      grants_access: hasAccess,
      has_subscription: hasAccess ? true : plan.has_subscription,
    };
    localStorage.setItem('routeit_auth_tenant', JSON.stringify({ ...tenant, plan: next }));
    window.dispatchEvent(new CustomEvent(AUTH_SESSION_UPDATED_EVENT, { detail: { plan: next } }));
  } catch { /* private mode / quota — the server still enforces */ }
}

export async function fetchAdminMerchants(token: string): Promise<MerchantSummary[]> {
  const payload = await authorizedGet<{ merchants: MerchantSummary[] }>('/platform/admin/merchants', token);
  return payload.merchants;
}

export async function updateMerchantStatus(token: string, merchantId: string, isActive: boolean): Promise<MerchantSummary> {
  const payload = await authorizedPatch<{ merchant: MerchantSummary }>(
    `/platform/admin/merchants/${merchantId}/status`,
    token,
    { is_active: isActive }
  );

  return payload.merchant;
}

// ── Tenant Auth (customer/driver on merchant subdomain) ──

export interface TenantAuthPayload {
  token: string;
  sso_token?: string;
  user: AuthUser;
  role: string;
  tenant: {
    id: string;
    /** Merchant code (`ALCA`, `WALM`, …). See `AuthSession.tenant.code`. */
    code?: string;
    /** Merchant-set order sub-prefix (`URGNT`). See `AuthSession.tenant.order_prefix`. */
    order_prefix?: string | null;
    name: string;
    domain: string;
    /** Merchant IANA timezone — the clock every app renders in. */
    timezone?: string;
  };
  /** Set when the backend short-circuits login because 2FA is enabled.
   *  When `true`, `challenge_token` is a short-lived sanctum token and
   *  the caller must prompt for a code, then call `challengeTwoFactor`
   *  to exchange it for the real session token. The other fields
   *  (`token`, `user`, `role`) are NOT populated in this case. */
  requires_2fa?: boolean;
  challenge_token?: string;
  /** Set when the backend short-circuits login because the account is
   *  still on a merchant-issued temporary password. When `true`,
   *  `challenge_token` is a short-lived token that can ONLY call
   *  PUT /auth/password — exchange it via `completeForcedPasswordChange`
   *  (temporary password + a new personal password) for the real session
   *  payload. The other fields (`token`, `role`) are NOT populated in
   *  this case; `user` and `tenant` are. */
  must_change_password?: boolean;
  /** Dashboard (staff) sessions only: the member's REAL role on this tenant
   *  (`owner`, `admin`, `dispatcher`, or a custom role name). `role` above is
   *  normalized to `merchant` for every staff session so the actor scope and
   *  routing stay uniform; this field carries the granular identity. */
  staff_role?: string;
  /** Dashboard (staff) sessions only: the member's effective permission
   *  names (e.g. `orders.view`). Owners get the full catalog. Consumed by
   *  `can()` in services/team.ts to gate navigation and actions. */
  permissions?: string[];
}

/**
 * POST to a tenant auth endpoint and return the whole success envelope —
 * `data` plus the server's `message`. Most callers only want `data` (see
 * `tenantRequest`); sign-up also reads the message, which carries wording the
 * client cannot derive for outcomes such as a repeated unverified sign-up.
 */
async function tenantRequestEnvelope<T>(
  path: string,
  body: Record<string, string | boolean | undefined>,
  tenantDomain: string
): Promise<{ data: T; message?: string }> {
  const sanitizedBody = Object.fromEntries(
    Object.entries(body).filter(([, value]) => value !== undefined && value !== '')
  );

  let response: Response;
  try {
    response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Tenant-Domain': tenantDomain,
      },
      body: JSON.stringify(sanitizedBody),
    }, { label: `tenant auth ${path}` });
  } catch (err) {
    throw new AuthError(
      AUTH_ERROR_CODES.NETWORK_ERROR,
      err instanceof Error ? err.message : 'Network request failed',
      0,
    );
  }

  const payload = await parseApiEnvelope<T & { needs_verification?: boolean; email?: string }>(response);

  if (response.status === 403 && payload.data && (payload.data as { needs_verification?: boolean }).needs_verification) {
    const data = payload.data as { needs_verification: boolean; verification_channel?: string; email?: string; phone?: string };
    // Only the email channel raises the dedicated EmailNotVerifiedError (the
    // login pages render an email-verification screen from it). The phone
    // channel falls through to a generic AuthError carrying the backend's
    // phone_not_verified code + message.
    if (data.verification_channel !== 'phone' && data.email) {
      throw new EmailNotVerifiedError(data.email, payload.message);
    }
  }

  if (!response.ok || !payload.success || !payload.data) {
    throw buildAuthError(payload, response.status);
  }

  return { data: payload.data as T, message: payload.message };
}

async function tenantRequest<T>(
  path: string,
  body: Record<string, string | boolean | undefined>,
  tenantDomain: string
): Promise<T> {
  return (await tenantRequestEnvelope<T>(path, body, tenantDomain)).data;
}

export class WrongWorkspaceError extends AuthError {
  constructor(public correctDomain: string, public correctName?: string, message?: string) {
    super(
      AUTH_ERROR_CODES.WRONG_WORKSPACE,
      message || 'This is not your workspace.',
      403,
      undefined,
      undefined,
      { correct_domain: correctDomain, correct_name: correctName },
    );
    this.name = 'WrongWorkspaceError';
  }
}

export async function tenantMerchantLogin(params: {
  email?: string;
  phone?: string;
  password: string;
  tenantDomain: string;
}): Promise<TenantAuthPayload> {
  const sanitizedBody = Object.fromEntries(
    Object.entries({ email: params.email, phone: params.phone, password: params.password })
      .filter(([, value]) => value !== undefined && value !== '')
  );

  let response: Response;
  try {
    response = await fetchWithDiagnostics(`${API_BASE_URL}/auth/merchant/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Tenant-Domain': params.tenantDomain,
      },
      body: JSON.stringify(sanitizedBody),
    }, { label: 'tenant auth /auth/merchant/login' });
  } catch (err) {
    throw new AuthError(
      AUTH_ERROR_CODES.NETWORK_ERROR,
      err instanceof Error ? err.message : 'Network request failed',
      0,
    );
  }

  const payload = await parseApiEnvelope<TenantAuthPayload & { correct_domain?: string; correct_name?: string }>(response);

  if (response.status === 403 && payload.data) {
    const d = payload.data as { correct_domain?: string; correct_name?: string; needs_verification?: boolean; email?: string };
    if (d.needs_verification && d.email) {
      throw new EmailNotVerifiedError(d.email, payload.message);
    }
    if (d.correct_domain) {
      throw new WrongWorkspaceError(d.correct_domain, d.correct_name, payload.message);
    }
  }

  if (!response.ok || !payload.success || !payload.data) {
    throw buildAuthError(payload, response.status);
  }

  return payload.data as TenantAuthPayload;
}

export async function tenantLogin(params: {
  email?: string;
  phone?: string;
  password: string;
  tenantDomain: string;
  /**
   * Intended role for this login attempt. Sent to the backend so it
   * can reject when the credential is valid but the user isn't a
   * member of this tenant in the requested role — prevents a customer
   * from signing in via the driver form (and vice versa), and stops
   * a merchant owner from accidentally arriving via the wrong portal
   * just because they happen to have multiple pivot rows on this
   * tenant.
   */
  role: 'customer' | 'driver';
}): Promise<TenantAuthPayload> {
  return tenantRequest<TenantAuthPayload>('/auth/login', {
    email: params.email,
    phone: params.phone,
    password: params.password,
    role: params.role,
  }, params.tenantDomain);
}

export async function tenantRegister(params: {
  name: string;
  email?: string;
  phone?: string;
  password: string;
  role: 'customer' | 'driver';
  tenantDomain: string;
  /** Optional referral code a driver pastes at signup so the driver who
   *  referred them gets credited. Ignored by the backend for non-driver roles
   *  and for unknown codes. */
  referralCode?: string;
}): Promise<TenantRegisterResult> {
  const { data, message } = await tenantRequestEnvelope<TenantAuthPayload & { needs_verification?: boolean; verification_channel?: 'email' | 'phone'; email?: string; phone?: string; linked_existing_account?: boolean; verification_email_sent?: boolean; already_registered?: boolean }>('/auth/register', {
    name: params.name,
    email: params.email,
    phone: params.phone,
    password: params.password,
    role: params.role,
    referral_code: params.referralCode || undefined,
  }, params.tenantDomain);
  if (data.needs_verification) {
    const channel = data.verification_channel === 'phone' ? 'phone' : 'email';
    // Signing up again with an email that was never verified creates nothing:
    // the server re-sends the link and answers 200 with `already_registered`.
    // It is the same "go and verify" outcome, but only the server's message
    // describes it truthfully, so that rides along.
    const alreadyRegistered = data.already_registered === true;
    return {
      needsVerification: true,
      verificationChannel: channel,
      email: data.email,
      phone: data.phone,
      linkedExistingAccount: !!data.linked_existing_account,
      emailSent: data.verification_email_sent !== false,
      alreadyRegistered,
      message: alreadyRegistered ? (message || undefined) : undefined,
    };
  }
  return { needsVerification: false, payload: data, linkedExistingAccount: !!data.linked_existing_account };
}

export async function resendVerificationPublic(email: string, context: 'platform' | 'tenant', tenantDomain?: string): Promise<void> {
  const path = context === 'tenant' ? '/auth/resend-verification-public' : '/platform/auth/resend-verification-public';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (context === 'tenant' && tenantDomain) {
    headers['X-Tenant-Domain'] = tenantDomain;
  }

  let response: Response;
  try {
    response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ email }),
    }, { label: `resend verify ${path}` });
  } catch (err) {
    throw new AuthError(
      AUTH_ERROR_CODES.NETWORK_ERROR,
      err instanceof Error ? err.message : 'Network request failed',
      0,
    );
  }

  const payload = await parseApiEnvelope<Record<string, never>>(response);
  if (!response.ok || !payload.success) {
    throw buildAuthError(payload, response.status);
  }
}

/** Verification delivery channels (WhatsApp / Telegram). Kept in sync with
 *  the `VerificationChannel` type in services/settings.ts. */
export type VerificationChannel = 'whatsapp' | 'telegram';

export async function sendOtp(
  phone: string,
  tenantDomain: string,
  channel?: VerificationChannel,
): Promise<{ expires_in: number }> {
  return tenantRequest<{ expires_in: number }>('/auth/otp/send', { phone, channel }, tenantDomain);
}

export async function verifyOtp(phone: string, code: string, tenantDomain: string): Promise<void> {
  await tenantRequest<Record<string, never>>('/auth/otp/verify', { phone, code }, tenantDomain);
}

/* ===== Self-service contact changes (verified email / phone updates) =====
 * Changing the account email or phone requires proving control of the NEW
 * value first: email via a 6-digit code mailed to it, phone via the tenant's
 * SMS OTP. The `verify` calls return the updated user (email/phone applied +
 * marked verified). These are separate from `updateProfile` so name /
 * notification saves are never gated on a code. */

export async function sendEmailChangeCode(
  token: string,
  newEmail: string,
  context: 'tenant' | 'platform' = 'tenant',
): Promise<{ expires_in: number }> {
  const path = context === 'tenant' ? '/auth/email-change/send-code' : '/platform/auth/email-change/send-code';
  return authorizedPost<{ expires_in: number }>(path, token, { email: newEmail });
}

export async function verifyEmailChange(
  token: string,
  newEmail: string,
  code: string,
  context: 'tenant' | 'platform' = 'tenant',
): Promise<{ user: AuthUser }> {
  const path = context === 'tenant' ? '/auth/email-change/verify' : '/platform/auth/email-change/verify';
  const data = await authorizedPost<{ user: AuthUser }>(path, token, { email: newEmail, code });
  return { user: normalizeAuthUser(data.user) };
}

export async function sendPhoneChangeCode(
  token: string,
  newPhone: string,
  context: 'tenant' | 'platform' = 'tenant',
  channel?: VerificationChannel,
): Promise<{ expires_in: number }> {
  const path = context === 'tenant' ? '/auth/phone-change/send-code' : '/platform/auth/phone-change/send-code';
  return authorizedPost<{ expires_in: number }>(path, token, { phone: newPhone, channel });
}

export async function verifyPhoneChange(
  token: string,
  newPhone: string,
  code: string,
  context: 'tenant' | 'platform' = 'tenant',
): Promise<{ user: AuthUser }> {
  const path = context === 'tenant' ? '/auth/phone-change/verify' : '/platform/auth/phone-change/verify';
  const data = await authorizedPost<{ user: AuthUser }>(path, token, { phone: newPhone, code });
  return { user: normalizeAuthUser(data.user) };
}

export async function tenantForgotPassword(params: {
  email?: string;
  phone?: string;
  channel?: VerificationChannel;
  tenantDomain: string;
}): Promise<{ method: 'email' | 'phone'; expires_in?: number }> {
  return tenantRequest<{ method: 'email' | 'phone'; expires_in?: number }>(
    '/auth/forgot-password',
    { email: params.email, phone: params.phone, channel: params.channel },
    params.tenantDomain
  );
}

export async function tenantResetPassword(params: {
  email?: string;
  token?: string;
  phone?: string;
  code?: string;
  password: string;
  tenantDomain: string;
}): Promise<void> {
  await tenantRequest<Record<string, never>>(
    '/auth/reset-password',
    {
      email: params.email,
      token: params.token,
      phone: params.phone,
      code: params.code,
      password: params.password,
    },
    params.tenantDomain
  );
}

/**
 * Tenant-side SMS password-reset request. Always returns the same opaque
 * success envelope from the backend (the server intentionally does not
 * reveal whether the phone is registered) — callers should surface the
 * generic "if that phone is registered…" message regardless. Rate-limited
 * to 5/hour per phone server-side; a 429 surfaces as an AuthError with the
 * server's message.
 */
export async function requestTenantPasswordResetSms(
  phone: string,
  tenantDomain: string,
  channel?: VerificationChannel,
): Promise<{ message: string }> {
  // tenantRequest, not request(): these endpoints sit behind the tenant
  // gate, and the API resolves the tenant ONLY from the X-Tenant-Domain
  // header (every call goes to the single API host, so the host itself
  // never identifies a tenant). The headerless helper made the API
  // answer 404 "Invalid tenant" before any controller ran — the
  // customer/driver "forgot password page does not load" reports
  // (round 3, #50/#51). The merchant flow never hit this: it stays on
  // the email channel, which already used tenantRequest.
  return tenantRequest<{ message: string }>(
    '/auth/tenant/forgot-password/sms',
    { phone, channel },
    tenantDomain,
  );
}

/**
 * Tenant-side SMS password-reset confirmation. Posts the OTP code + new
 * password; on success the backend resets the password and revokes all
 * sanctum tokens for the user. Errors (invalid code / expired / etc.)
 * surface as AuthError so the UI can keep the user on the OTP step.
 */
export async function verifyTenantPasswordResetSms(params: {
  phone: string;
  code: string;
  new_password: string;
  tenantDomain: string;
}): Promise<{ message: string }> {
  // tenantRequest for the same reason as the request step above (#50/#51).
  return tenantRequest<{ message: string }>(
    '/auth/tenant/forgot-password/sms/verify',
    {
      phone: params.phone,
      code: params.code,
      new_password: params.new_password,
    },
    params.tenantDomain,
  );
}

export async function changePassword(
  token: string,
  currentPassword: string,
  newPassword: string,
  newPasswordConfirmation: string,
  context: 'tenant' | 'platform' = 'platform'
): Promise<void> {
  const path = context === 'tenant' ? '/auth/password' : '/platform/auth/password';
  await authorizedPut<Record<string, never>>(path, token, {
    current_password: currentPassword,
    password: newPassword,
    password_confirmation: newPasswordConfirmation,
  });
}

/**
 * Which account a verified email belongs to on this store, as the API reports
 * it: the customer or driver sign-in is theirs, 'merchant' means the
 * dashboard one. Null on the apex (merchant owners) or when unknown.
 */
export type VerifiedAccountType = 'customer' | 'driver' | 'merchant' | null;

export async function verifyEmail(params: {
  userId: number;
  token: string;
  tenantDomain?: string;
}): Promise<{ accountType: VerifiedAccountType }> {
  const path = params.tenantDomain ? '/auth/verify-email' : '/platform/auth/verify-email';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (params.tenantDomain) {
    headers['X-Tenant-Domain'] = params.tenantDomain;
  }

  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ user_id: params.userId, token: params.token }),
  }, { label: `verify email ${path}` });

  const payload = await parseApiEnvelope<{ account_type?: string | null }>(response);

  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Verification failed');
  }

  const type = payload.data?.account_type;
  return { accountType: type === 'customer' || type === 'driver' || type === 'merchant' ? type : null };
}

export async function resendVerification(
  token: string,
  context: 'tenant' | 'platform' = 'platform'
): Promise<void> {
  const path = context === 'tenant' ? '/auth/resend-verification' : '/platform/auth/resend-verification';
  await authorizedPost<Record<string, never>>(path, token, {});
}

export async function updateProfile(
  token: string,
  data: { name?: string; email?: string; phone?: string; notification_preferences?: { email: boolean; sms: boolean } },
  context: 'tenant' | 'platform' = 'platform'
): Promise<{ user: AuthUser }> {
  const path = context === 'tenant' ? '/auth/profile' : '/platform/auth/profile';
  // `data` is forwarded verbatim as the request body: name/email/phone keep
  // working, and notification_preferences is only sent when the caller supplies
  // it (omitted keys never appear in the JSON).
  const res = await authorizedPut<{ user: AuthUser }>(path, token, data);
  return { user: normalizeAuthUser(res.user) };
}

/**
 * Upload the signed-in user's profile photo. Multipart — the file field must be
 * `avatar`. Hits the tenant (`/auth/avatar`) or platform (`/platform/auth/avatar`)
 * endpoint depending on context. Returns the updated user with an absolute,
 * server-stored `avatar_url` (normalised into `photo`) so the new photo persists
 * across logout/login instead of living only in localStorage.
 */
export async function uploadOwnAvatar(
  token: string,
  file: File,
  context: 'tenant' | 'platform' = 'platform',
): Promise<{ user: AuthUser }> {
  const path = context === 'tenant' ? '/auth/avatar' : '/platform/auth/avatar';
  const formData = new FormData();
  formData.append('avatar', await prepareImageForUpload(file, { maxDimension: 1024, format: 'jpeg' }));
  // authHeaders without a Content-Type override — the browser sets the
  // multipart boundary itself.
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    { method: 'POST', headers: authHeaders(token), body: formData },
    { label: `auth post ${path}` },
  );
  const payload = await parseApiEnvelope<{ user: AuthUser }>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Failed to upload photo');
  }
  return { user: normalizeAuthUser(payload.data.user) };
}

/** Remove the signed-in user's profile photo (server-side), so the removal
 *  also survives re-login. */
export async function deleteOwnAvatar(
  token: string,
  context: 'tenant' | 'platform' = 'platform',
): Promise<{ user: AuthUser }> {
  const path = context === 'tenant' ? '/auth/avatar' : '/platform/auth/avatar';
  const data = await authorizedDelete<{ user: AuthUser }>(path, token);
  return { user: normalizeAuthUser(data.user) };
}

export interface SessionInfo {
  id: number;
  name: string;
  ip_address?: string | null;
  device_name?: string | null;
  last_used_at: string | null;
  created_at: string | null;
  is_current: boolean;
}

export async function fetchSessions(
  token: string,
  context: 'tenant' | 'platform' = 'platform'
): Promise<SessionInfo[]> {
  const path = context === 'tenant' ? '/auth/sessions' : '/platform/auth/sessions';
  const payload = await authorizedGet<{ sessions: SessionInfo[] }>(path, token);
  return payload.sessions;
}

export async function revokeAllSessions(
  token: string,
  context: 'tenant' | 'platform' = 'platform'
): Promise<void> {
  const path = context === 'tenant' ? '/auth/sessions' : '/platform/auth/sessions';
  await authorizedDelete<Record<string, never>>(path, token);
}

export async function revokeSession(
  token: string,
  tokenId: number,
  context: 'tenant' | 'platform' = 'platform'
): Promise<void> {
  const path = context === 'tenant' ? `/auth/sessions/${tokenId}` : `/platform/auth/sessions/${tokenId}`;
  await authorizedDelete<Record<string, never>>(path, token);
}

/**
 * Permanently delete the signed-in user's account. The API requires both the
 * current password and the literal confirmation word (`DELETE`); on 422 it
 * returns field errors under `errors.password` / `errors.confirmation`, and
 * on a policy refusal (e.g. workspace owners) a top-level `message`. Use
 * `parseDeleteAccountError` to split those for the dialog.
 */
export async function deleteAccount(
  token: string,
  password: string,
  confirmation: string,
  context: 'tenant' | 'platform' = 'platform'
): Promise<void> {
  const path = context === 'tenant' ? '/auth/account' : '/platform/auth/account';
  await authorizedDeleteWithBody<Record<string, never>>(path, token, { password, confirmation });
}

export interface DeleteAccountErrors {
  /** Dialog-level error line (top-level `message`, or a fallback). */
  message: string;
  /** `errors.password[0]` — render under the password field. */
  password?: string;
  /** `errors.confirmation[0]` — render under the "type DELETE" field. */
  confirmation?: string;
}

/**
 * Map a `deleteAccount` failure onto the dialog's three error slots. When the
 * server only sent field errors, the dialog line is left empty so the same
 * text isn't shown twice.
 */
export function parseDeleteAccountError(err: unknown, fallback = 'Failed to delete the account.'): DeleteAccountErrors {
  if (err instanceof AuthError) {
    const password = err.fieldErrors?.password?.[0];
    const confirmation = err.fieldErrors?.confirmation?.[0];
    const hasFieldErrors = Boolean(password || confirmation);
    const message = err.message && err.message !== 'Authentication failed' ? err.message : fallback;
    return { message: hasFieldErrors ? '' : message, password, confirmation };
  }
  return { message: err instanceof Error && err.message ? err.message : fallback };
}

/* ===== Two-factor authentication (TOTP) ===== */

export interface TwoFactorStatus {
  two_factor_enabled: boolean;
  two_factor_confirmed_at: string | null;
  recovery_codes_remaining: number;
}

export interface TwoFactorSetupResponse {
  /** Base32 secret to seed an authenticator app. Show only during setup;
   *  not returned again after `confirm2FA` succeeds. */
  secret: string;
  /** otpauth:// URI for QR-code generators (or manual paste). */
  otpauth_uri: string;
  /** One-time backup codes — show once, instruct the user to save. */
  recovery_codes: string[];
}

const twoFactorPath = (context: 'tenant' | 'platform', sub: string) =>
  context === 'tenant' ? `/auth/2fa/${sub}` : `/platform/auth/2fa/${sub}`;

/** Read whether 2FA is currently active for the signed-in user. */
export async function fetchTwoFactorStatus(
  token: string,
  context: 'tenant' | 'platform' = 'platform',
): Promise<TwoFactorStatus> {
  return authorizedGet<TwoFactorStatus>(twoFactorPath(context, 'status'), token);
}

/** Begin enrollment: returns secret + provisioning URI + recovery codes
 *  to display once. Calling again rotates the secret (so a half-finished
 *  setup doesn't leave a stale secret on the user record). */
export async function setupTwoFactor(
  token: string,
  context: 'tenant' | 'platform' = 'platform',
): Promise<TwoFactorSetupResponse> {
  return authorizedPost<TwoFactorSetupResponse>(twoFactorPath(context, 'setup'), token, {});
}

/** Verify the first 6-digit code from the authenticator and activate 2FA. */
export async function confirmTwoFactor(
  token: string,
  code: string,
  context: 'tenant' | 'platform' = 'platform',
): Promise<{ two_factor_enabled: boolean; two_factor_confirmed_at: string | null }> {
  return authorizedPost(twoFactorPath(context, 'confirm'), token, { code });
}

/** Disable 2FA — requires the password as a re-auth check. */
export async function disableTwoFactor(
  token: string,
  password: string,
  context: 'tenant' | 'platform' = 'platform',
): Promise<{ two_factor_enabled: boolean }> {
  return authorizedPost(twoFactorPath(context, 'disable'), token, { password });
}

/** Exchange a 2fa-pending challenge token + a code (or recovery code) for
 *  the full session payload. Called by the login screen when the initial
 *  login response carried `requires_2fa: true`. */
export async function challengeTwoFactor(
  challengeToken: string,
  payload: { code?: string; recovery_code?: string; tenant_domain?: string },
  context: 'tenant' | 'platform' = 'platform',
  tenantDomain?: string,
): Promise<TenantAuthPayload | PlatformAuthPayload> {
  const path = twoFactorPath(context, 'challenge');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Bearer ${challengeToken}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  }, { label: `2fa challenge ${path}` });
  const body = await parseApiEnvelope<TenantAuthPayload | PlatformAuthPayload>(response);
  if (!response.ok || !body.success || !body.data) {
    throw new Error(body.message || 'Two-factor verification failed');
  }
  return body.data;
}

/** Exchange a password-change-pending challenge token (issued at login to
 *  a temporary-password holder) for the full session payload: submits the
 *  temporary password as the current password plus the user's new personal
 *  password to PUT /auth/password. The API verifies the challenge token,
 *  clears must_change_password, burns the challenge token, and returns the
 *  real login payload. Mirrors `challengeTwoFactor`'s explicit-header
 *  shape — there is no stored session yet, so the tenant domain and the
 *  challenge credential travel on the request itself. */
export async function completeForcedPasswordChange(
  challengeToken: string,
  payload: { current_password: string; password: string; password_confirmation: string },
  tenantDomain: string,
): Promise<TenantAuthPayload> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Bearer ${challengeToken}`,
    'X-Tenant-Domain': tenantDomain,
  };
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/auth/password`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  }, { label: 'forced password change /auth/password' });
  const body = await parseApiEnvelope<TenantAuthPayload>(response);
  if (!response.ok || !body.success || !body.data) {
    throw buildAuthError(body, response.status);
  }
  return body.data;
}

/** Route a temporary-password holder is confined to until they set their
 *  own password — the driver settings Security tab, which hosts the
 *  existing change-password form. */
export const FORCED_PASSWORD_CHANGE_ROUTE = '/driver/dashboard/settings?tab=security';

/** The driver-portal guard: returns the route the user must be redirected
 *  to when their stored session still carries a merchant-issued temporary
 *  password, or null when navigation is unrestricted. The settings area
 *  itself is exempt (it hosts the form); every other portal page is
 *  blocked until the flag clears. Pure so the layout and tests share it. */
export function forcedPasswordChangeRedirect(
  user: AuthUser | null | undefined,
  pathname: string,
): string | null {
  if (!user?.must_change_password) return null;
  if (pathname.startsWith('/driver/dashboard/settings')) return null;
  return FORCED_PASSWORD_CHANGE_ROUTE;
}

export function persistTenantAuthSession(payload: TenantAuthPayload): void {
  localStorage.setItem('routeit_auth_token', payload.token);
  localStorage.setItem('routeit_auth_user', JSON.stringify(normalizeAuthUser(payload.user)));
  localStorage.setItem('routeit_auth_actor_type', `tenant_${payload.role}`);
  localStorage.setItem('routeit_auth_tenant', JSON.stringify(payload.tenant));
  localStorage.setItem('routeit_auth_session_at', String(Date.now()));

  // Staff (dashboard) sessions carry the member's real role + effective
  // permission set for client-side gating. Cleared (not left stale) when
  // absent so a customer/driver login on the same browser can't inherit a
  // previous staffer's grants.
  if (payload.staff_role) {
    localStorage.setItem('routeit_auth_staff_role', payload.staff_role);
  } else {
    localStorage.removeItem('routeit_auth_staff_role');
  }
  if (Array.isArray(payload.permissions)) {
    localStorage.setItem('routeit_auth_permissions', JSON.stringify(payload.permissions));
  } else {
    localStorage.removeItem('routeit_auth_permissions');
  }

  // Persist SSO token for merchant cross-subdomain sessions (role='merchant' only)
  if (payload.sso_token && payload.role === 'merchant') {
    localStorage.setItem('routeit_sso_token', payload.sso_token);
    writeSsoCookie(payload.sso_token);
  }
}
