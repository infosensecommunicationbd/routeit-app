/**
 * Phone cells from an imported spreadsheet, turned into the E.164 form the API
 * accepts (`+` and 7–16 digits) — or a reason the merchant can act on.
 *
 * Spreadsheets damage phone numbers in two ways, and this undoes what it can:
 *
 * - **Dropped `+` / leading 0.** Excel reads "+8801712345678" as the number
 *   8801712345678 and "01712345678" as 1712345678. The digits survive, so
 *   with the merchant's dial code the number is rebuilt: digits that start
 *   with the dial code and still leave a full national number get their `+`
 *   back; anything else is treated as a national number (one trunk `0`
 *   stripped) and prefixed with it. Where the two readings genuinely
 *   collide, or the merchant country is unknown, the cell is refused — a
 *   wrong number that still looks valid is worse than asking.
 * - **Scientific notation.** A long number in a General cell is displayed as
 *   "8.80E+12", and a CSV export writes the display text — the digits are
 *   gone. That cannot be repaired, so it is refused with the fix spelled out
 *   rather than imported as garbage or silently dropped.
 */

/** `error` is null when the cell is usable; `phone` is then the E.164 number,
 *  or undefined for an empty cell. */
export interface ImportedPhone {
  phone: string | undefined;
  error: string | null;
}

const SCIENTIFIC = /^[+-]?\d+(?:[.,]\d+)?e[+-]?\d+$/i;

export function isScientificNotation(raw: string): boolean {
  return SCIENTIFIC.test(raw.trim());
}

/**
 * @param dialCode The merchant country's calling code ("880", "+1"), or
 *   nullish when unknown — numbers without a `+` are then read as already
 *   international.
 */
export function normalizeImportedPhone(raw: string | null | undefined, dialCode?: string | null): ImportedPhone {
  const value = (raw ?? '').trim();
  if (value === '') return { phone: undefined, error: null };

  if (isScientificNotation(value)) {
    return {
      phone: undefined,
      error: `Phone "${value}" was shortened by Excel. Format the phone column as text, re-enter the number, and import again.`,
    };
  }

  // "8801712345678.0" — a number cell written with a decimal part.
  const withoutDecimal = /^\+?\d+\.0+$/.test(value) ? value.replace(/\.0+$/, '') : value;
  const digits = withoutDecimal.replace(/\D/g, '');
  const dial = (dialCode ?? '').replace(/\D/g, '');

  const needsCountryCode = {
    phone: undefined,
    error: `Phone "${value}" is missing its country code. Write it as +<country code><number>, with the phone column formatted as text.`,
  };

  let phone: string;
  if (withoutDecimal.startsWith('+')) {
    phone = `+${digits}`;
  } else if (digits.startsWith('00')) {
    phone = `+${digits.slice(2)}`;
  } else if (!dial) {
    // No merchant country to anchor on: guessing would save a wrong number
    // that still looks valid, so ask for the + form instead.
    return needsCountryCode;
  } else if (digits.startsWith(dial)) {
    // Starts with the dial-code digits: either an international number that
    // lost its "+", or a national number that happens to begin with those
    // digits (India 91…, Brazil area code 55…). Only accept the international
    // reading when it is long enough to leave a full national number after
    // the code (10+ digits — US, India, Bangladesh, UK, Brazil all qualify);
    // anything shorter is ambiguous and is refused rather than misread.
    const rest = digits.length - dial.length;
    if (rest >= 10) phone = `+${digits}`;
    else return needsCountryCode;
  } else {
    // National number — Excel may also have eaten a trunk 0, which is fine.
    phone = `+${dial}${digits.replace(/^0/, '')}`;
  }

  if (!/^\+\d{7,16}$/.test(phone)) {
    return { phone: undefined, error: `Phone "${value}" is not a valid number.` };
  }
  return { phone, error: null };
}
