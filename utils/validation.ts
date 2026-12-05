/**
 * Shared, dependency-free form validators. Kept in one place so the Add Driver
 * dialog, the Edit Driver page, and any future form validate the same way
 * instead of each re-deriving its own regex.
 */

/** Canonical email-validity pattern. Single source of truth — auth validation
 *  and the scanner create forms import this instead of re-deriving their own. */
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** True when `value` looks like a valid email address. Mirrors the check the
 *  Add Driver dialog uses so create and edit agree on what a valid email is. */
export const isValidEmail = (value: string): boolean => EMAIL_REGEX.test(value);

/**
 * Normalise a website the merchant typed into a URL the API accepts.
 *
 * The API's `url` rule requires a scheme, so "example.com" — the way
 * people actually type their website — came back "invalid" with no
 * hint why (a reviewer flagged exactly this). When no scheme is
 * present we assume https; anything already carrying one (http://,
 * https://, protocol-relative) is left untouched, as is blank input.
 * Applied on blur so the merchant sees the value that will be saved.
 */
export const normalizeWebsiteUrl = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) || trimmed.startsWith('//')) return trimmed;
  return `https://${trimmed}`;
};
