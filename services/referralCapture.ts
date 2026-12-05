/**
 * Referral invite-link capture.
 *
 * A driver's referral link points at `/driver/register?ref=CODE` (built by the
 * backend's getReferralInfo), and the signup page reads `?ref` straight into
 * its referral-code field. This sessionStorage stash is a belt-and-suspenders
 * fallback for users who reach `/driver/login?ref=` first and then click
 * through to register (where the query is dropped): we capture the code when it
 * first appears in the URL on either page, then the signup submit falls back to
 * it when the visible field is empty.
 */

const STORAGE_KEY = 'routeit_driver_ref';

/** Read `?ref` from the current URL and persist it for the signup step. */
export function captureRefFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const ref = new URLSearchParams(window.location.search).get('ref');
    if (ref && ref.trim()) {
      window.sessionStorage.setItem(STORAGE_KEY, ref.trim());
    }
  } catch {
    /* sessionStorage can throw in private/locked-down contexts — ignore. */
  }
}

/** Return the stored referral code (without clearing it). */
export function peekStoredRef(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.sessionStorage.getItem(STORAGE_KEY);
    return value && value.trim() ? value.trim() : null;
  } catch {
    return null;
  }
}

/** Return the stored referral code and clear it (use on a successful signup). */
export function consumeStoredRef(): string | null {
  const value = peekStoredRef();
  if (value !== null) {
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }
  return value;
}
