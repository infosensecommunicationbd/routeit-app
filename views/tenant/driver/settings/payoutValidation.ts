import { useEffect, useState } from 'react';
import { fetchCountries, findCountryById } from '../../../../services/world';
import { getMerchantCountryId } from '../../../../utils/regional';

/**
 * Plausibility checks for a bank payout destination. They only guard against a
 * typo (a 2-digit account number, a 4-digit US routing number) — the merchant
 * still verifies every destination before money moves.
 */

export const ACCOUNT_NUMBER_MIN_DIGITS = 4;
export const ACCOUNT_NUMBER_MAX_DIGITS = 17;
export const US_ROUTING_DIGITS = 9;
export const OTHER_ROUTING_MIN_DIGITS = 4;
export const OTHER_ROUTING_MAX_DIGITS = 11;

/** Spaces and hyphens are how people write these numbers; they are not digits
 *  of the number. */
const digitsOnly = (raw: string): string | null => {
  const cleaned = raw.replace(/[\s-]/g, '');
  return /^\d+$/.test(cleaned) ? cleaned : null;
};

/** Error text for a bank account number, or null when it looks right. */
export function validateAccountNumber(raw: string): string | null {
  if (!raw.trim()) return 'Enter the account number.';
  const digits = digitsOnly(raw);
  if (digits === null) return 'Use digits only.';
  if (digits.length < ACCOUNT_NUMBER_MIN_DIGITS || digits.length > ACCOUNT_NUMBER_MAX_DIGITS) {
    return `Account number must be ${ACCOUNT_NUMBER_MIN_DIGITS} to ${ACCOUNT_NUMBER_MAX_DIGITS} digits.`;
  }
  return null;
}

/** Error text for a routing / sort code: exactly 9 digits in the United
 *  States, 4 to 11 elsewhere. Null when it looks right. */
export function validateRoutingNumber(raw: string, isUnitedStates: boolean): string | null {
  if (!raw.trim()) return 'Enter the routing number.';
  const digits = digitsOnly(raw);
  if (digits === null) return 'Use digits only.';
  if (isUnitedStates) {
    return digits.length === US_ROUTING_DIGITS ? null : `Routing number must be ${US_ROUTING_DIGITS} digits.`;
  }
  return digits.length >= OTHER_ROUTING_MIN_DIGITS && digits.length <= OTHER_ROUTING_MAX_DIGITS
    ? null
    : `Routing number must be ${OTHER_ROUTING_MIN_DIGITS} to ${OTHER_ROUTING_MAX_DIGITS} digits.`;
}

/** True when the merchant's operating country is the United States. Unknown
 *  (no country on the session, countries not loaded yet) reads as false, which
 *  applies the looser non-US range. */
export function useMerchantIsUnitedStates(): boolean {
  const [isUs, setIsUs] = useState(false);
  useEffect(() => {
    const countryId = getMerchantCountryId();
    if (!countryId) return;
    let cancelled = false;
    fetchCountries()
      .then((countries) => {
        if (!cancelled) setIsUs(findCountryById(countries, countryId)?.iso2 === 'US');
      })
      .catch(() => { /* keep the looser rule */ });
    return () => { cancelled = true; };
  }, []);
  return isUs;
}
