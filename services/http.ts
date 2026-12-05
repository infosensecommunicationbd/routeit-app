import { getDeviceId } from '../utils/deviceId';
import { rememberUserEnteredText } from '../utils/userEnteredText';

export interface ApiResponseEnvelope<T> {
  success: boolean;
  message: string;
  data?: T;
  /** Stable machine code returned by structured auth endpoints. */
  error_code?: string;
  /** Field-level validation errors (Laravel-shaped). */
  errors?: Record<string, string[]>;
  /** First invalid field name (when error_code is validation_failed). */
  first_field?: string;
}

interface ApiFetchOptions {
  timeoutMs?: number;
  label?: string;
}

const DEFAULT_API_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT_MS || 15000);
const API_DEBUG_ENABLED = import.meta.env.DEV || import.meta.env.VITE_API_DEBUG === 'true';
const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

/**
 * Sign-in requests carry the browser's device ID so the API's one-session-
 * per-device rule can tell two PCs on the same browser version apart (see
 * utils/deviceId). Every session-minting endpoint lives under an `/auth/`
 * path, so the header goes nowhere else: other API calls would gain a CORS
 * preflight for nothing, and third-party hosts would reject the header.
 */
function withDeviceId(url: string, headers: HeadersInit | undefined): HeadersInit | undefined {
  if (!url.startsWith(API_BASE_URL) || !url.slice(API_BASE_URL.length).includes('/auth/')) return headers;
  const merged = new Headers(headers || {});
  if (!merged.has('X-Device-Id')) merged.set('X-Device-Id', getDeviceId());
  return merged;
}

function sanitizeHeaders(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};

  headers.forEach((value, key) => {
    if (key.toLowerCase() === 'authorization') {
      out[key] = value.startsWith('Bearer ') ? 'Bearer ***' : '***';
      return;
    }
    out[key] = value;
  });

  return out;
}

export async function fetchWithDiagnostics(
  url: string,
  init: RequestInit = {},
  options: ApiFetchOptions = {}
): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase();
  const timeoutMs = options.timeoutMs ?? DEFAULT_API_TIMEOUT_MS;
  const requestId = Math.random().toString(36).slice(2, 10);
  const label = options.label || `${method} ${url}`;
  const startedAt = Date.now();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const { signal: externalSignal, ...restInit } = init;
  if (externalSignal) {
    externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  const requestInit: RequestInit = {
    ...restInit,
    headers: withDeviceId(url, restInit.headers),
    signal: controller.signal,
  };

  if (API_DEBUG_ENABLED) {
    const headers = new Headers(requestInit.headers || {});
    console.info(`[api:${requestId}] -> ${label}`, {
      url,
      method,
      timeoutMs,
      headers: sanitizeHeaders(headers),
    });
  }

  try {
    const response = await fetch(url, requestInit);
    const durationMs = Date.now() - startedAt;

    if (API_DEBUG_ENABLED || !response.ok) {
      const level = response.ok ? 'info' : 'warn';
      console[level](`[api:${requestId}] <- ${response.status} ${response.statusText} ${label} (${durationMs}ms)`);
    }

    return response;
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const timedOut = controller.signal.aborted;

    if (timedOut) {
      // This message reaches the screen wherever a page shows `error.message`,
      // so it says what happened in plain words. The request details stay in
      // the console, where a developer looks for them.
      const timeoutError = new Error('The request timed out. Check your connection and try again.');
      timeoutError.name = 'TimeoutError';
      console.error(`[api:${requestId}] xx timeout after ${timeoutMs}ms ${method} ${url} (${durationMs}ms)`);
      throw timeoutError;
    }

    console.error(`[api:${requestId}] xx network failure ${label} (${durationMs}ms)`, error);
    throw error instanceof Error ? error : new Error('Network request failed');
  } finally {
    clearTimeout(timer);
  }
}

export async function parseApiEnvelope<T>(response: Response): Promise<ApiResponseEnvelope<T>> {
  const rawBody = await response.text();

  if (!rawBody) {
    const envelope: ApiResponseEnvelope<T> = {
      success: response.ok,
      message: response.ok ? '' : `Request failed with HTTP ${response.status}`,
    };
    maybeRecoverFromStaleSession(response, envelope);
    return envelope;
  }

  let envelope: ApiResponseEnvelope<T>;
  try {
    envelope = JSON.parse(rawBody) as ApiResponseEnvelope<T>;
  } catch {
    const snippet = rawBody.replace(/\s+/g, ' ').slice(0, 180);
    const isGatewayFailure = response.status === 522 || response.status === 520 || response.status === 524;
    const message = isGatewayFailure
      ? `Gateway error (HTTP ${response.status}). Cloudflare reached an unavailable or slow origin server.`
      : `Received a non-JSON response (HTTP ${response.status}).`;

    console.error('[api] Non-JSON response body', {
      url: response.url,
      status: response.status,
      snippet,
    });

    envelope = { success: false, message };
  }

  maybeRecoverFromStaleSession(response, envelope);
  maybeAnnounceSubscriptionRestricted(response, envelope);
  // Names, plates, emails… in the payload must render as typed — the runtime
  // sentence-case pass (App.tsx) skips the values remembered here.
  rememberUserEnteredText(envelope);
  return envelope;
}

/**
 * The event fired when the server refuses a write because the merchant's
 * subscription has lapsed.
 *
 * Carries the refusal's `data` block (access level, plan name, period end)
 * as `detail`, so a listener can render the wall without a second request.
 */
export const SUBSCRIPTION_RESTRICTED_EVENT = 'routeit-subscription-restricted';

/**
 * Catch the lapsed-subscription refusal, once, for every call site.
 *
 * The server freezes writes in one global middleware and answers 402 with
 * `error_code: subscription_restricted`. Handling that per screen would mean
 * the merchant gets a clear explanation on the screens somebody remembered
 * and a bare \"Request failed\" everywhere else — the same reason the server
 * side is one middleware rather than fifty guards.
 *
 * This does NOT swallow the error. The caller still gets the envelope and
 * still shows its own message (the server writes a usable one). What it adds
 * is the session refresh that makes the dashboard banner appear immediately,
 * rather than the next time something happens to reload the session — a
 * merchant who clicks Create and is refused should see WHY on the same page
 * view, not discover it later.
 *
 * Refreshing the session is deliberately how the banner is driven, rather
 * than caching the 402's payload: the session plan block is the one source
 * the banner already reads, and a second source would be a second truth.
 */
function maybeAnnounceSubscriptionRestricted<T>(
  response: Response,
  envelope: ApiResponseEnvelope<T>,
): void {
  if (typeof window === 'undefined') return;
  if (response.status !== 402) return;
  if (envelope.error_code !== 'subscription_restricted') return;

  try {
    window.dispatchEvent(
      new CustomEvent(SUBSCRIPTION_RESTRICTED_EVENT, { detail: envelope.data ?? null }),
    );
  } catch {
    /* A browser that cannot dispatch the event must not break the call. */
  }
}

/**
 * Stale-token recovery.
 *
 * Every authorized API call funnels through `parseApiEnvelope`, so this
 * is the one place where we can catch a "Token has no actor scope" 403
 * (Sanctum token in localStorage was issued before the actor-scope
 * middleware was deployed, so the backend rejects every authed call)
 * without touching dozens of call sites (orders, drivers, customers,
 * settings, notifications, …).
 *
 * We deliberately do NOT trigger on "Wrong actor type" — that 403 means
 * the token is valid but the user has wandered onto a wrong-portal
 * endpoint, which `ActorGuard` already handles on the FE side. Auto-
 * logging out a legitimate cross-portal click would be a regression.
 *
 * Recovery is merchant-only because the SSO mechanism is merchant-only.
 * On `/dashboard/*`: clear local session keys, keep the `.routeit.live`
 * SSO cookie + mirror, reload. `trySsoExchange` then reads the cookie
 * and mints a fresh `actor:tenant_merchant` token, so the dashboard
 * reloads cleanly with the user never seeing the bug.
 *
 * On `/customer/*` and `/driver/*` we early-return without recovering.
 * Customer/driver logins do NOT issue an SSO cookie (see
 * `TenantAuthService::issueTenantToken` — `sso_token` is only attached
 * for `owner`), so a reload would just have `trySsoExchange` consume a
 * leftover merchant cookie and mint a `tenant_merchant` token, which
 * the portal's `ActorGuard` then bounces back to login — the symptom
 * that surfaced as "logs out automatically on
 * /customer/dashboard/tracking". Those pages already swallow 403s in
 * their own catch blocks (the order-tracking page falls back to seed
 * rows), so leaving them alone preserves the pre-recovery behaviour
 * and never auto-logs-out a tenant user.
 *
 * `recoveryInProgress` (module-level) prevents reload loops when
 * several parallel API calls all 403 at once. The merchant reload path
 * additionally uses `RECOVERY_ATTEMPT_KEY` in sessionStorage as a
 * cross-reload attempt cap — if the SSO exchange itself returns a
 * scope-less token, the next 403 nukes the SSO cookie and falls back
 * to `/login` instead of looping. The cap is a timestamp, not a flag a
 * successful response clears (see `RECOVERY_WINDOW_MS`), so a later
 * stale-token 403 in the same tab still gets a fresh attempt.
 */
let recoveryInProgress = false;
const RECOVERY_ATTEMPT_KEY = 'routeit_stale_token_recovery_attempted';
const SSO_COOKIE_NAME = 'routeit_sso';

function ssoCookieDomain(): string | null {
  const host = window.location.hostname.toLowerCase();
  if (host.endsWith('routeit.live')) return '.routeit.live';
  return null;
}

function nukeSsoState(): void {
  try {
    window.localStorage.removeItem('routeit_sso_token');
  } catch { /* ignore */ }
  try {
    const domain = ssoCookieDomain();
    const parts = [`${SSO_COOKIE_NAME}=`, 'path=/', 'max-age=0', 'samesite=lax'];
    if (domain) parts.push(`domain=${domain}`);
    document.cookie = parts.join('; ');
  } catch { /* ignore */ }
}

/**
 * How long one recovery reload "counts" for.
 *
 * The cap used to be a flag cleared by any successful response — but the SSO
 * exchange that runs on every reload IS a successful response, so the flag
 * was wiped before the next 403 could see it and a scope-less token reloaded
 * the page forever (the first-login "keeps reloading" report). A time window
 * cannot be reset by the very request the reload triggers.
 */
const RECOVERY_WINDOW_MS = 60_000;

/**
 * Set when the fetch layer sends a signed-in visitor back to a sign-in page
 * because the server stopped accepting their session. The sign-in pages read
 * it to explain the bounce, and ignore it once it is old: a merchant whose
 * session was silently re-minted never reaches the sign-in page at all.
 */
export const SESSION_EXPIRED_NOTICE_KEY = 'routeit_session_expired_at';
const SESSION_EXPIRED_NOTICE_MAX_AGE_MS = 5 * 60_000;

/** Whether a fresh "session ended" marker is waiting to be shown. */
export function sessionExpiredNoticePending(): boolean {
  try {
    const at = Number(window.sessionStorage.getItem(SESSION_EXPIRED_NOTICE_KEY) || 0);
    return at > 0 && Date.now() - at < SESSION_EXPIRED_NOTICE_MAX_AGE_MS;
  } catch {
    return false;
  }
}

export function clearSessionExpiredNotice(): void {
  try { window.sessionStorage.removeItem(SESSION_EXPIRED_NOTICE_KEY); } catch { /* ignore */ }
}

/**
 * Every key that carries the signed-in identity. Mirrors
 * forgetLocalAuthSession in services/auth, which cannot be imported here
 * without a cycle (auth imports this module).
 */
const SESSION_KEYS = [
  'routeit_auth_token',
  'routeit_auth_user',
  'routeit_auth_actor_type',
  'routeit_auth_tenant',
  'routeit_auth_session_at',
  'routeit_auth_staff_role',
  'routeit_auth_permissions',
  'routeit_auth_platform_role',
];

function forgetSessionKeys(): void {
  for (const key of SESSION_KEYS) {
    try { window.localStorage.removeItem(key); } catch { /* private mode / quota — best-effort */ }
  }
}

/**
 * The signed-in surfaces and where each one signs in. Anything else (the
 * apex landing pages, the public help centre) handles its own 401s — the
 * support page, for one, falls back to a guest form rather than bouncing.
 */
const AUTH_SURFACES: ReadonlyArray<{ prefix: string; login: string }> = [
  { prefix: '/dashboard', login: '/login' },
  { prefix: '/customer/', login: '/customer/login' },
  { prefix: '/driver/', login: '/driver/login' },
  { prefix: '/admin', login: '/admin/login' },
];
const PUBLIC_AUTH_PATH = /\/(login|register|signup|forgot-password|reset-password|verify)/;

/**
 * The framework's envelope for a missing or revoked token. A wrong password,
 * an invalid SSO token or a bad 2FA code all answer with other messages, so
 * matching on this cannot sign somebody out for mistyping.
 */
function isDeadSessionEnvelope<T>(envelope: ApiResponseEnvelope<T>): boolean {
  return envelope.error_code === 'unauthenticated' || envelope.message === 'Unauthenticated.';
}

/**
 * Dead-session recovery: the stored token was refused outright (401).
 *
 * That happens when the account signed in somewhere else on the same device
 * (one session per device), used "sign out other devices", or was changed by
 * an admin. Without this the dashboard kept rendering as signed in while
 * every panel showed a raw "Unauthenticated." — the drivers list, the
 * customers list, the plan card and the support-ticket form all at once.
 *
 * Merchants reload once so trySsoExchange can silently re-mint from the apex
 * cookie, capped the same way as the scope-less-token path below; customers,
 * drivers and admins have no SSO cookie and go straight to their sign-in
 * page. Either way the sign-in page is told why (SESSION_EXPIRED_NOTICE_KEY).
 * Guests are never bounced: without a stored token there is no session to
 * have lost, and a logout that already cleared the keys is left alone.
 */
function recoverFromDeadSession(): void {
  const path = window.location.pathname;
  if (PUBLIC_AUTH_PATH.test(path)) return;
  const surface = AUTH_SURFACES.find((s) => path.startsWith(s.prefix));
  if (!surface) return;

  let hadToken = false;
  try { hadToken = !!window.localStorage.getItem('routeit_auth_token'); } catch { /* ignore */ }
  if (!hadToken) return;

  recoveryInProgress = true;
  forgetSessionKeys();
  try { window.sessionStorage.setItem(SESSION_EXPIRED_NOTICE_KEY, String(Date.now())); } catch { /* ignore */ }

  if (surface.prefix !== '/dashboard') {
    window.location.replace(surface.login);
    return;
  }

  let alreadyAttempted = false;
  try {
    const attemptedAt = Number(window.sessionStorage.getItem(RECOVERY_ATTEMPT_KEY) || 0);
    alreadyAttempted = attemptedAt > 0 && Date.now() - attemptedAt < RECOVERY_WINDOW_MS;
  } catch { /* ignore */ }

  if (alreadyAttempted) {
    try { window.sessionStorage.removeItem(RECOVERY_ATTEMPT_KEY); } catch { /* ignore */ }
    nukeSsoState();
    window.location.replace('/login');
    return;
  }

  try { window.sessionStorage.setItem(RECOVERY_ATTEMPT_KEY, String(Date.now())); } catch { /* ignore */ }
  window.location.reload();
}

function maybeRecoverFromStaleSession<T>(response: Response, envelope: ApiResponseEnvelope<T>): void {
  if (recoveryInProgress) return;
  if (typeof window === 'undefined') return;
  if (response.ok) return;

  if (response.status === 401 && isDeadSessionEnvelope(envelope)) {
    recoverFromDeadSession();
    return;
  }

  if (response.status !== 403) return;
  const message = envelope.message || '';
  // "Token has no actor scope" only — see doc-comment above for why we
  // intentionally skip "Wrong actor type".
  if (!message.includes('actor scope')) return;

  // Recovery is merchant-only. Customer/driver logins never issue an
  // SSO cookie, so reloading there would just have `trySsoExchange`
  // consume a leftover merchant cookie and mint a merchant token —
  // which the portal's `ActorGuard` then bounces to its own login,
  // surfacing as the "logs out automatically on /customer/dashboard/
  // tracking" regression the user reported. Customer/driver pages
  // already swallow 403s in their own catch blocks (the order-tracking
  // page falls back to seed rows), so leaving them alone preserves the
  // pre-recovery behaviour and never auto-logs-out a tenant user.
  const path = window.location.pathname;
  if (path.startsWith('/customer/') || path.startsWith('/driver/')) return;

  let alreadyAttempted = false;
  try {
    const attemptedAt = Number(window.sessionStorage.getItem(RECOVERY_ATTEMPT_KEY) || 0);
    alreadyAttempted = attemptedAt > 0 && Date.now() - attemptedAt < RECOVERY_WINDOW_MS;
  } catch { /* ignore */ }

  recoveryInProgress = true;
  forgetSessionKeys();

  if (alreadyAttempted) {
    // We already reloaded once and the SSO exchange handed us another
    // scope-less token. Stop the loop: clear the SSO cookie + mirror so
    // trySsoExchange can't re-rehydrate, then send the user to login.
    try { window.sessionStorage.removeItem(RECOVERY_ATTEMPT_KEY); } catch { /* ignore */ }
    nukeSsoState();
    window.location.replace('/login');
    return;
  }

  try { window.sessionStorage.setItem(RECOVERY_ATTEMPT_KEY, String(Date.now())); } catch { /* ignore */ }
  window.location.reload();
}
