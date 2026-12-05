/**
 * Shared auth-form validation utilities used by every login / signup / reset
 * form in the merchant, customer, and driver modules.
 *
 * These rules mirror the server-side rules in
 * routeit-api/app/Domains/Identity/Support/AuthValidationRules.php — keep them
 * in sync. Frontend validation is for UX only; the backend is authoritative.
 */

import { EMAIL_REGEX } from './validation';

// ── Error code contract (must match backend AuthErrorCodes.php) ──────────

export const AUTH_ERROR_CODES = {
  VALIDATION_FAILED: 'validation_failed',
  TENANT_REQUIRED: 'tenant_required',
  TENANT_INACTIVE: 'tenant_inactive',
  NETWORK_ERROR: 'network_error',
  SERVER_ERROR: 'server_error',
  INVALID_CREDENTIALS: 'invalid_credentials',
  ACCOUNT_NOT_FOUND: 'account_not_found',
  EMAIL_NOT_VERIFIED: 'email_not_verified',
  PHONE_NOT_VERIFIED: 'phone_not_verified',
  ACCOUNT_DEACTIVATED: 'account_deactivated',
  ACCOUNT_LOCKED: 'account_locked',
  WRONG_AUTH_METHOD: 'wrong_auth_method',
  WRONG_WORKSPACE: 'wrong_workspace',
  EMAIL_ALREADY_EXISTS: 'email_already_exists',
  PHONE_ALREADY_EXISTS: 'phone_already_exists',
  REGISTRATION_FAILED: 'registration_failed',
  /** The email/phone belongs to a Routeit account on another merchant and the
   *  password did not match it. The server's `data.field` says which one. */
  ACCOUNT_EXISTS_PASSWORD_MISMATCH: 'account_exists_password_mismatch',
  /** The email is one existing account and the phone is a different one. */
  IDENTIFIER_CONFLICT: 'identifier_conflict',
  /** The store is not open for business, so it takes no new customer or
   *  driver accounts. Existing accounts can still sign in. */
  STORE_NOT_ACCEPTING_SIGNUPS: 'store_not_accepting_signups',
  /** The email/phone already holds a different kind of account at this store
   *  (a driver signing up as a customer). The server's `data.field` says
   *  which identifier. */
  ACCOUNT_ROLE_CONFLICT: 'account_role_conflict',
  RESET_TOKEN_INVALID: 'reset_token_invalid',
  RESET_TOKEN_EXPIRED: 'reset_token_expired',
  /** The account exists but no password was ever set on it (e.g. a
   *  merchant-created driver whose invite was never used). */
  PASSWORD_NOT_SET: 'password_not_set',
  /** The merchant-issued temporary password was presented after its
   *  72-hour window closed; the merchant must re-issue one. */
  TEMP_PASSWORD_EXPIRED: 'temp_password_expired',
  CURRENT_PASSWORD_INCORRECT: 'current_password_incorrect',
  PASSWORD_TOO_WEAK: 'password_too_weak',
  VERIFICATION_INVALID: 'verification_invalid',
  VERIFICATION_EXPIRED: 'verification_expired',
  OTP_NOT_CONFIGURED: 'otp_not_configured',
  OTP_INVALID: 'otp_invalid',
  OTP_EXPIRED: 'otp_expired',
  OTP_SEND_FAILED: 'otp_send_failed',
  RATE_LIMITED: 'rate_limited',
  TOO_MANY_ATTEMPTS: 'too_many_attempts',
} as const;

export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[keyof typeof AUTH_ERROR_CODES];

/** Map a backend error code (or unknown) to a polished, user-friendly message. */
export function describeAuthError(code: string | undefined, fallback?: string, retryAfterSeconds?: number): string {
  switch (code) {
    case AUTH_ERROR_CODES.INVALID_CREDENTIALS:
      return "The email/phone or password you entered is incorrect. Please try again.";
    case AUTH_ERROR_CODES.ACCOUNT_NOT_FOUND:
      return "We couldn't find an account with those details. Check your input or sign up.";
    case AUTH_ERROR_CODES.EMAIL_NOT_VERIFIED:
      return "Please verify your email address before signing in. Check your inbox for the verification link.";
    case AUTH_ERROR_CODES.PHONE_NOT_VERIFIED:
      return "Please verify your phone number before signing in. We can text you a verification code.";
    case AUTH_ERROR_CODES.ACCOUNT_DEACTIVATED:
      return "This account has been deactivated. Contact support if you believe this is an error.";
    case AUTH_ERROR_CODES.ACCOUNT_LOCKED:
      if (typeof retryAfterSeconds === 'number' && Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
        const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
        return `Too many failed attempts. Your account is temporarily locked - please try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
      }
      return "Too many failed attempts. Your account is temporarily locked - please try again in a few minutes.";
    case AUTH_ERROR_CODES.WRONG_AUTH_METHOD:
      return "This account was created with a different sign-in method. Please use the correct option.";
    case AUTH_ERROR_CODES.WRONG_WORKSPACE:
      return "This is not your workspace. Please use your assigned merchant subdomain.";
    case AUTH_ERROR_CODES.EMAIL_ALREADY_EXISTS:
      return "An account with this email already exists. Try signing in or reset your password.";
    case AUTH_ERROR_CODES.PHONE_ALREADY_EXISTS:
      return "An account with this phone number already exists. Try signing in or use a different number.";
    case AUTH_ERROR_CODES.REGISTRATION_FAILED:
      return "We couldn't create your account. Please check your details and try again.";
    case AUTH_ERROR_CODES.ACCOUNT_EXISTS_PASSWORD_MISMATCH:
      // The server names the identifier (email or phone); its message is the
      // more precise one, so prefer it.
      return fallback || "This email or phone number already has a Routeit account. Enter that account's password to add this store to it, or use a different one.";
    case AUTH_ERROR_CODES.IDENTIFIER_CONFLICT:
      return fallback || "This email address and phone number belong to two different Routeit accounts. Use a different phone number, or sign in with the account that matches the email.";
    case AUTH_ERROR_CODES.STORE_NOT_ACCEPTING_SIGNUPS:
      return fallback || "This store isn't taking new accounts right now. Please try again later, or contact the store.";
    case AUTH_ERROR_CODES.ACCOUNT_ROLE_CONFLICT:
      // The server names both the identifier and the kind of account it
      // already holds here; its message is the precise one, so prefer it.
      return fallback || "This email address or phone number already has a different kind of account with this store. Use a different one to sign up.";
    case AUTH_ERROR_CODES.RESET_TOKEN_INVALID:
    case AUTH_ERROR_CODES.RESET_TOKEN_EXPIRED:
      return "This reset link has expired or is invalid. Please request a new one.";
    case AUTH_ERROR_CODES.PASSWORD_NOT_SET:
      return "This account hasn't been activated yet. Ask your merchant for a temporary password.";
    case AUTH_ERROR_CODES.TEMP_PASSWORD_EXPIRED:
      return "Your temporary password has expired. Ask your merchant to re-issue one.";
    case AUTH_ERROR_CODES.CURRENT_PASSWORD_INCORRECT:
      return "Your current password is incorrect.";
    case AUTH_ERROR_CODES.PASSWORD_TOO_WEAK:
      return "Choose a stronger password - it must include uppercase, lowercase, a number, and a special character.";
    case AUTH_ERROR_CODES.VERIFICATION_INVALID:
    case AUTH_ERROR_CODES.VERIFICATION_EXPIRED:
      return "This verification link is invalid or has expired. Please request a new one.";
    case AUTH_ERROR_CODES.OTP_NOT_CONFIGURED:
      return "Phone verification is not available for this merchant. Please use email instead.";
    case AUTH_ERROR_CODES.OTP_INVALID:
    case AUTH_ERROR_CODES.OTP_EXPIRED:
      return "The verification code is invalid or has expired. Please request a new code.";
    case AUTH_ERROR_CODES.OTP_SEND_FAILED:
      return "We couldn't send the verification code. Please try again in a moment.";
    case AUTH_ERROR_CODES.RATE_LIMITED:
    case AUTH_ERROR_CODES.TOO_MANY_ATTEMPTS:
      return "You're going too fast. Please wait a moment before trying again.";
    case AUTH_ERROR_CODES.TENANT_REQUIRED:
    case AUTH_ERROR_CODES.TENANT_INACTIVE:
      return "This workspace is unavailable. Please contact your merchant.";
    case AUTH_ERROR_CODES.NETWORK_ERROR:
      return "We couldn't reach the server. Check your internet connection and try again.";
    case AUTH_ERROR_CODES.SERVER_ERROR:
      return "Something went wrong on our side. Please try again in a moment.";
    case AUTH_ERROR_CODES.VALIDATION_FAILED:
      return fallback || "Some fields need your attention. Please review and try again.";
    default:
      return fallback || "Something went wrong. Please try again or contact support if the issue persists.";
  }
}

// ── Field validators ─────────────────────────────────────────────────────

export interface ValidationResult {
  ok: boolean;
  error?: string;
  hint?: string;
}

export const VALID_RESULT: ValidationResult = { ok: true };

// Email validity uses the shared EMAIL_REGEX from ./validation (single source).
// Simple by design — good enough for client UX. Server uses RFC validation.

// Letters (any unicode), spaces, hyphens, apostrophes only.
const NAME_REGEX = /^[\p{L}][\p{L}\s'\-]*$/u;

// Company names are not person names: real businesses carry digits and a
// little punctuation ("E2E Logistics", "Route 66 Diner", "Smith & Sons").
// The server accepts them — company_name is a plain string rule — so the
// client must not strip or reject what the server would happily store.
const COMPANY_NAME_REGEX = /^[\p{L}0-9][\p{L}0-9\s'\-&.]*$/u;

// Optional leading + then digits only.
const PHONE_REGEX = /^\+?[0-9]{7,16}$/;

const COMMON_TLD_TYPOS: Record<string, string> = {
  '.con': '.com',
  '.cmo': '.com',
  '.comm': '.com',
  '.ccom': '.com',
  '.vom': '.com',
  '.xom': '.com',
  '.col': '.com',
  '.co.': '.co.',
  '.con.': '.com.',
  '.ne': '.net',
  '.nett': '.net',
  '.ogr': '.org',
  '.orgg': '.org',
  '.ogr.': '.org.',
  '.gmial.com': '.gmail.com',
  '.gmal.com': '.gmail.com',
  '.gmai.com': '.gmail.com',
  '.gnail.com': '.gmail.com',
  '.yaho.com': '.yahoo.com',
  '.yahooo.com': '.yahoo.com',
  '.hotnail.com': '.hotmail.com',
  '.outlok.com': '.outlook.com',
};

/**
 * Detect common email typos and return a friendly suggestion if found.
 * Example: "user@example.con" → "Did you mean user@example.com?"
 */
export function suggestEmailFix(email: string): string | undefined {
  if (!email || !email.includes('@')) return undefined;
  const lower = email.toLowerCase();
  for (const [typo, fix] of Object.entries(COMMON_TLD_TYPOS)) {
    if (lower.endsWith(typo)) {
      const fixed = email.slice(0, email.length - typo.length) + fix;
      return `Did you mean ${fixed}?`;
    }
  }
  return undefined;
}

/** True when the value looks like an email (contains @ and a dot after it). */
export function looksLikeEmail(value: string): boolean {
  if (!value) return false;
  const at = value.indexOf('@');
  return at > 0 && value.indexOf('.', at) > at + 1;
}

export interface NameValidationOptions {
  fieldLabel?: string;
  min?: number;
  max?: number;
  /** Company names only: allow digits and business punctuation. Person names stay letters-only. */
  allowNumbers?: boolean;
}

export function validateName(value: string, opts: NameValidationOptions = {}): ValidationResult {
  const label = opts.fieldLabel || 'Name';
  const min = opts.min ?? 2;
  const max = opts.max ?? 100;
  const trimmed = value.trim();

  if (!trimmed) return { ok: false, error: `${label} is required.` };

  if (looksLikeEmail(trimmed)) {
    return { ok: false, error: `This looks like an email - use the email field below.` };
  }

  if (!opts.allowNumbers && /[0-9]/.test(trimmed)) {
    return { ok: false, error: `${label} cannot contain numbers.` };
  }

  if (!(opts.allowNumbers ? COMPANY_NAME_REGEX : NAME_REGEX).test(trimmed)) {
    return {
      ok: false,
      error: opts.allowNumbers
        ? `${label} can only contain letters, numbers, spaces, hyphens, apostrophes, ampersands and periods.`
        : `${label} can only contain letters, spaces, hyphens and apostrophes.`,
    };
  }

  if (trimmed.length < min) {
    return { ok: false, error: `${label} must be at least ${min} characters.` };
  }

  if (trimmed.length > max) {
    return { ok: false, error: `${label} must be at most ${max} characters.` };
  }

  return VALID_RESULT;
}

export interface EmailValidationOptions {
  required?: boolean;
}

export function validateEmail(value: string, opts: EmailValidationOptions = {}): ValidationResult {
  const required = opts.required ?? true;
  const trimmed = value.trim();

  if (!trimmed) {
    return required ? { ok: false, error: 'Email is required.' } : VALID_RESULT;
  }

  if (/\s/.test(value)) {
    return { ok: false, error: 'Email cannot contain spaces.' };
  }

  if (!EMAIL_REGEX.test(trimmed)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  if (trimmed.length > 254) {
    return { ok: false, error: 'Email address is too long.' };
  }

  const hint = suggestEmailFix(trimmed);
  return hint ? { ok: true, hint } : VALID_RESULT;
}

export interface PhoneValidationOptions {
  required?: boolean;
  /** When provided, the country dial code is excluded from min-digit checks. */
  countryCode?: string;
}

export function validatePhone(value: string, opts: PhoneValidationOptions = {}): ValidationResult {
  const required = opts.required ?? true;
  const trimmed = value.trim();

  if (!trimmed) {
    return required ? { ok: false, error: 'Phone number is required.' } : VALID_RESULT;
  }

  if (!/^[0-9+]+$/.test(trimmed)) {
    return { ok: false, error: 'Phone number can only contain digits and an optional leading +.' };
  }

  const digitCount = trimmed.replace(/\D/g, '').length;
  if (digitCount < 7) {
    return { ok: false, error: 'Phone number is too short.' };
  }
  if (digitCount > 16) {
    return { ok: false, error: 'Phone number is too long.' };
  }

  const combined = `${opts.countryCode || ''}${trimmed}`;
  if (!PHONE_REGEX.test(combined.replace(/\s+/g, ''))) {
    return { ok: false, error: 'Please enter a valid phone number for the selected country.' };
  }

  return VALID_RESULT;
}

// ── Password strength ────────────────────────────────────────────────────

export interface PasswordRequirements {
  hasMinLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  hasNoSpaces: boolean;
}

export interface PasswordStrengthResult extends PasswordRequirements {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too weak' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  isValid: boolean;
  unmet: string[];
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const reqs: PasswordRequirements = {
    hasMinLength: password.length >= 8,
    hasUppercase: /[A-Z]/.test(password),
    hasLowercase: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSpecial: /[!@#$%^&*(),.?":{}|<>\-_+=\[\]\\\/;'`~]/.test(password),
    hasNoSpaces: !/\s/.test(password),
  };

  const passed = Number(reqs.hasMinLength) +
    Number(reqs.hasUppercase) +
    Number(reqs.hasLowercase) +
    Number(reqs.hasNumber) +
    Number(reqs.hasSpecial);

  const long = password.length >= 12;
  const score = (long && passed === 5 ? 4 : Math.min(passed, 4)) as 0 | 1 | 2 | 3 | 4;

  const labels: PasswordStrengthResult['label'][] = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];
  const unmet: string[] = [];
  if (!reqs.hasMinLength) unmet.push('At least 8 characters');
  if (!reqs.hasUppercase) unmet.push('1 uppercase letter');
  if (!reqs.hasLowercase) unmet.push('1 lowercase letter');
  if (!reqs.hasNumber) unmet.push('1 number');
  if (!reqs.hasSpecial) unmet.push('1 special character');
  if (!reqs.hasNoSpaces) unmet.push('No spaces');

  return {
    ...reqs,
    score,
    label: labels[score],
    isValid: passed === 5 && reqs.hasNoSpaces,
    unmet,
  };
}

/**
 * Live-typing feedback only. An empty confirm field is "not wrong yet" rather
 * than invalid, so the user isn't shouted at before they've typed anything.
 *
 * Because of that it must NEVER be the thing a submit handler gates on — use
 * `validatePasswordConfirmation` there. Signup forms that reused this one let
 * an account be created with the confirm box left blank entirely.
 */
export function validatePasswordMatch(password: string, confirm: string): ValidationResult {
  if (!confirm) return VALID_RESULT;
  return password === confirm
    ? VALID_RESULT
    : { ok: false, error: 'Passwords do not match.' };
}

/** Submit-time rule: the confirm field is required and must match. */
export function validatePasswordConfirmation(password: string, confirm: string): ValidationResult {
  if (!confirm) return { ok: false, error: 'Re-enter your password to confirm it.' };
  return validatePasswordMatch(password, confirm);
}

// ── Sanitizers (block disallowed characters as the user types) ───────────

/** Strip everything that isn't a letter, space, hyphen, or apostrophe, capped at maxLen. */
export function sanitizeName(raw: string, maxLen = 100): string {
  return raw.replace(/[^\p{L}\s'\-]/gu, '').slice(0, maxLen);
}

/** Like sanitizeName, but for company names: digits and business punctuation survive typing. */
export function sanitizeCompanyName(raw: string, maxLen = 100): string {
  return raw.replace(/[^\p{L}0-9\s'\-&.]/gu, '').slice(0, maxLen);
}

/** Strip whitespace and cap email at 254 chars. */
export function sanitizeEmailInput(raw: string): string {
  return raw.replace(/\s+/g, '').slice(0, 254);
}

/** Strip everything except digits and underscores/hyphens; cap at maxLen. Used for usernames. */
export function sanitizeUsername(raw: string, maxLen = 32): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
}

// ── Helpers for forms ────────────────────────────────────────────────────

/**
 * Focus & smooth-scroll the first invalid form field found by data-field name.
 * Pass the form ref (or the form element itself) and a list of field names in priority order.
 */
export function focusFirstInvalid(form: HTMLFormElement | null | undefined, fields: string[]): void {
  if (!form) return;
  for (const name of fields) {
    const el = form.querySelector<HTMLElement>(`[data-field="${name}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Try to focus the first focusable inside the wrapper.
      const focusable = el.querySelector<HTMLElement>('input, select, textarea, button');
      (focusable || el).focus({ preventScroll: true });
      return;
    }
  }
}
