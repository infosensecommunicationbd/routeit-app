import { useCallback, useEffect, useRef, useState } from 'react';
import { getAuthSession, hasSsoCookie, trySsoExchange } from '../../../services/auth';

export function useLockoutCountdown() {
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const t = setInterval(() => setLockoutSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  return { lockoutSeconds, setLockoutSeconds };
}

export function useOtpCountdown() {
  const [otpCountdown, setOtpCountdown] = useState(0);
  const ref = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (otpCountdown <= 0) {
      if (ref.current) clearInterval(ref.current);
      return;
    }
    ref.current = setInterval(() => {
      setOtpCountdown((prev) => {
        if (prev <= 1) {
          if (ref.current) clearInterval(ref.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (ref.current) clearInterval(ref.current);
    };
  }, [otpCountdown]);
  return { otpCountdown, setOtpCountdown };
}

export function useSpaceWarning(timeoutMs = 3000) {
  const [spaceWarning, setSpaceWarning] = useState<Record<string, boolean>>({});
  const showSpaceWarning = useCallback(
    (field: string) => {
      setSpaceWarning((prev) => ({ ...prev, [field]: true }));
      setTimeout(() => setSpaceWarning((prev) => ({ ...prev, [field]: false })), timeoutMs);
    },
    [timeoutMs],
  );
  return { spaceWarning, showSpaceWarning };
}

export function useTouchedFields() {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const markTouched = useCallback((field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }, []);
  return { touched, markTouched, setTouched };
}

/**
 * Silent SSO self-heal for the tenant MERCHANT login surface.
 *
 * A merchant who logs in on the apex origin is handed to
 * `<slug>.routeit.live/dashboard` carrying only the shared `.routeit.live`
 * `routeit_sso` cookie. If the boot-time exchange missed on a transient blip,
 * `ActorGuard` drops them on `/login` even though a valid cookie is still
 * present. Rather than make them re-type credentials, attempt one more exchange
 * on mount: on success, hard-navigate to the dashboard; otherwise reveal the
 * login form.
 *
 * Merchant-only by construction — it runs only when a `routeit_sso` cookie
 * exists, and customers/drivers never receive one (`persistTenantAuthSession`
 * writes it for `role === 'merchant'` only), so it can never consume a leftover
 * merchant cookie on a customer/driver page.
 *
 * StrictMode-safe: the `attempted` ref collapses React's dev
 * mount→cleanup→mount double-invoke to a single exchange, and we deliberately
 * do NOT abort the in-flight request on cleanup (that would cancel the only
 * attempt). On success we hard-navigate (never setState on a possibly-unmounted
 * instance); the failure path's `setHealing(false)` runs on the live instance.
 *
 * Returns `true` while a heal is in progress — the caller shows a splash and
 * withholds the form until it resolves.
 */
export function useSsoSelfHeal(tenantDomain: string): boolean {
  const [healing, setHealing] = useState(() => !getAuthSession() && hasSsoCookie());
  const attempted = useRef(false);

  useEffect(() => {
    if (!healing || attempted.current) return;
    attempted.current = true;
    void trySsoExchange('tenant', tenantDomain).then((ok) => {
      if (ok) {
        // Session now seated on this origin — hard-navigate so ActorGuard sees
        // it (AuthRedirectGuard memoizes its session once at mount and won't
        // react to a post-mount session).
        window.location.assign('/dashboard');
        return;
      }
      setHealing(false);
    });
  }, [healing, tenantDomain]);

  return healing;
}
