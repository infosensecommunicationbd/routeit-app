import { formatMoney } from '../../../../utils/money';
import type { DiscountType } from '../../../../services/loyalty';

/**
 * Human label for a coupon/reward discount. `value` is in UI units:
 *   - fixed   → major currency units → "$5.00 off"
 *   - percent → a percent            → "10% off"
 *
 * `currency` is the merchant's ISO 4217 code; the fixed branch renders the
 * amount in that currency (defaults to USD when omitted).
 */
export function formatDiscount(type: DiscountType, value: number, currency = 'USD'): string {
  if (type === 'percent') {
    const pct = Number.isInteger(value) ? String(value) : value.toFixed(1);
    return `${pct}% off`;
  }
  return `${formatMoney(value, currency)} off`;
}
