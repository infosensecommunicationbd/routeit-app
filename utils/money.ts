import { getAuthSession } from '../services/auth';
import { getCachedMerchantBrand } from '../services/merchantBrand';

/**
 * The merchant's ISO 4217 currency code — the single currency every money
 * surface formats in. Reads the session tenant first (present after login for
 * merchant, driver, and customer actors), then the cached merchant brand
 * (merchant surfaces before the session refresh), then falls back to USD.
 * Mirrors `getMerchantTimezone()` in `utils/date`. Never throws.
 */
export function getMerchantCurrency(): string {
  return getAuthSession()?.tenant?.currency || getCachedMerchantBrand().currency || 'USD';
}

/**
 * Format a numeric amount with an ISO 4217 currency code. Used by labels,
 * orders tables, and invoices so every monetary cell in the dashboard renders
 * with the merchant's configured currency. Falls back to the raw code + plain
 * fixed-decimal output when the runtime Intl formatter can't handle the code
 * (e.g. a merchant typed "TK" or a custom legacy value).
 */
export function formatMoney(amount: number, currency: string | undefined | null): string {
  const code = (currency || 'USD').toUpperCase();
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${code} ${amount.toFixed(2)}`;
  }
}

/**
 * Format a major-unit (dollars) amount as US-locale USD — "$1,234.56".
 * Locale is pinned to 'en-US' (unlike formatMoney above, which follows the
 * browser locale), so output is identical on every machine.
 */
export const formatUsd = (n: number): string =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

/**
 * Format a minor-unit (cents) amount as a US-locale currency string.
 * Nullish/zero-ish cents collapse to $0.00.
 */
export const formatCentsAsCurrency = (cents: number, currency = 'USD'): string =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format((cents || 0) / 100);

/**
 * Narrow currency symbol for a bare numeric input adornment (e.g. "$", "€",
 * "৳"). `formatMoney` handles fully-formatted figures; an editable price field
 * shows just the leading glyph in front of a plain number field. Falls back to
 * "$" for codes the runtime formatter can't resolve.
 */
export const currencySymbol = (currency: string | undefined | null): string => {
  const code = (currency || 'USD').toUpperCase();
  try {
    return (
      new Intl.NumberFormat('en-US', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
        .formatToParts(0)
        .find((p) => p.type === 'currency')?.value ?? '$'
    );
  } catch {
    return '$';
  }
};
