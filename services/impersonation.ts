import { persistTenantAuthSession, getAuthSession } from './auth';
import type { ImpersonationState } from '../components/common/ImpersonationBanner';

/**
 * The merchant-dashboard half of impersonation.
 *
 * The console hands the session over by navigating to the merchant subdomain
 * with the token in the URL **fragment**. A fragment rather than a query
 * string on purpose: fragments are never sent to the server, so the bearer
 * token stays out of access logs, proxy logs, and `Referer` headers on the
 * next outbound request. Short-lived or not, a token in a server log is a
 * token somebody can find later.
 *
 * `consumeHandoff` runs once at app boot, before anything reads the session.
 */

const HANDOFF_KEY = 'impersonate';
const STATE_KEY = 'routeit_impersonation';

/**
 * Read an impersonation handoff out of the URL fragment and install it as the
 * active session. Returns true when one was consumed.
 */
export function consumeImpersonationHandoff(): boolean {
  const hash = window.location.hash;
  if (!hash || !hash.includes(`${HANDOFF_KEY}=`)) return false;

  try {
    const raw = hash.slice(hash.indexOf(`${HANDOFF_KEY}=`) + HANDOFF_KEY.length + 1);
    const params = new URLSearchParams(decodeURIComponent(raw));

    const token = params.get('token');
    const tenantId = params.get('tenant');
    if (!token || !tenantId) return false;

    // Replace whatever session this browser held for the merchant origin.
    // Merging would leave an admin half signed in as two different people.
    persistTenantAuthSession({
      token,
      user: { id: 0, name: 'Support session' },
      actor_type: 'merchant_owner',
      role: 'merchant',
      tenant: { id: tenantId, name: '', domain: window.location.host },
    } as Parameters<typeof persistTenantAuthSession>[0]);

    try {
      localStorage.setItem(
        STATE_KEY,
        JSON.stringify({
          active: true,
          read_only: params.get('mode') !== 'write',
          expires_at: params.get('expires'),
        }),
      );
    } catch {
      // Private mode — the banner falls back to what /auth/me reports.
    }

    // Strip the fragment so the token does not survive in history, a
    // bookmark, or a screenshot of the address bar.
    window.history.replaceState(null, '', window.location.pathname + window.location.search);

    return true;
  } catch {
    return false;
  }
}

/**
 * The impersonation state for the banner.
 *
 * Prefers what the server reported on `/auth/me` — that is the authority, and
 * it is what a session resumed in a new tab has to rely on. The local copy is
 * only a first-paint shortcut so the banner is present before the first
 * round trip completes.
 */
export function readImpersonationState(serverState?: ImpersonationState | null): ImpersonationState | null {
  if (serverState?.active) return serverState;

  // A server that explicitly said "not impersonating" wins over any stale
  // local flag — otherwise ending a session would leave the banner up.
  if (serverState && !serverState.active) {
    clearLocalImpersonationState();
    return null;
  }

  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<ImpersonationState>;
    if (!parsed.active) return null;

    // Expired locally: drop it rather than show a countdown at zero.
    if (parsed.expires_at && new Date(parsed.expires_at).getTime() <= Date.now()) {
      clearLocalImpersonationState();
      return null;
    }

    return {
      active: true,
      admin_id: parsed.admin_id ?? null,
      admin_name: parsed.admin_name ?? null,
      read_only: parsed.read_only ?? true,
      expires_at: parsed.expires_at ?? null,
    };
  } catch {
    return null;
  }
}

export function clearLocalImpersonationState(): void {
  try {
    localStorage.removeItem(STATE_KEY);
  } catch {
    // Nothing to clear in private mode.
  }
}

/** True when the current session is an impersonation of any kind. */
export function isImpersonating(): boolean {
  return readImpersonationState()?.active === true && Boolean(getAuthSession());
}
