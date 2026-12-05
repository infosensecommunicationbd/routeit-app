/**
 * Shared phone number validation utilities.
 * Rules:
 *  - Only digits (0-9) and an optional leading '+'
 *  - Maximum 16 total characters (up to 16 digits, or '+' plus up to 15 digits)
 *  - No spaces, dashes, or special characters
 */

/** Strip everything except digits and a leading '+', then enforce the 16-char limit. */
export function sanitizePhone(raw: string): string {
  const stripped = raw.replace(/[^0-9+]/g, '').replace(/(?!^)\+/g, '');
  const digits = stripped.replace(/\+/, '');
  const maxDigits = stripped.startsWith('+') ? 15 : 16;
  if (digits.length > maxDigits) {
    return stripped.startsWith('+') ? '+' + digits.slice(0, 15) : digits.slice(0, 16);
  }
  return stripped;
}

/** Returns true when the raw value has more digits than allowed. */
export function isPhoneOverLimit(raw: string): boolean {
  const digits = raw.replace(/[^0-9]/g, '');
  return digits.length > 16;
}
