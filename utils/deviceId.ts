/**
 * A random ID per browser, sent with sign-in requests so the API can tell
 * two PCs apart.
 *
 * The API keeps one session per device. It used to recognise a device by its
 * user-agent text alone, but every PC on the same browser version sends the
 * same text — so signing in on a second PC silently ended the first PC's
 * session (the "Unauthenticated." panels), and the first PC's automatic
 * re-sign-in then ended the second's. With this ID the API matches sessions
 * by browser instead (routeit-api `TokenContext`).
 *
 * Deliberately NOT a session key: signing out keeps it, so signing back in
 * from the same browser still replaces that browser's old session rather than
 * stacking a new one. It names a browser profile, not a person, and is only
 * sent to Routeit's own sign-in endpoints (see `services/http.ts`).
 */
const DEVICE_ID_KEY = 'routeit_device_id';

/** Same shape the API accepts; anything else is replaced with a fresh ID. */
const DEVICE_ID_PATTERN = /^[A-Za-z0-9-]{16,64}$/;

let unsavedId: string | null = null;

function randomId(): string {
  try {
    // randomUUID needs a secure context (https or localhost).
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch { /* fall through */ }
  try {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  }
}

export function getDeviceId(): string {
  try {
    const stored = window.localStorage.getItem(DEVICE_ID_KEY);
    if (stored && DEVICE_ID_PATTERN.test(stored)) return stored;
    const fresh = randomId();
    window.localStorage.setItem(DEVICE_ID_KEY, fresh);
    return fresh;
  } catch {
    // Storage blocked (private mode, sandboxed frame): keep one ID for the
    // life of this page so its sign-ins at least agree with each other.
    unsavedId ??= randomId();
    return unsavedId;
  }
}
