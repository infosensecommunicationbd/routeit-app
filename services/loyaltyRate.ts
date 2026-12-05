import { formatMoney } from '../utils/money';

/**
 * Single source of truth for how the rewards earn rate is *worded and computed*
 * on every surface — the merchant's Settings → Rewards tab and the customer's
 * Rewards page must describe the same program in the same terms.
 *
 * The math here mirrors `LoyaltyService::accruePointsForOrder` exactly:
 * whole spend increments only, integer rewards, floored per order. Anything that
 * shows a customer "what you earn" has to use these helpers rather than
 * re-deriving the rate, or the two pages drift (a 0.0025 rate rendered through a
 * default `Intl.NumberFormat` reads as "0.003", which is not the rate the
 * merchant saved).
 */

/** Rate numbers are small and can be fractional — never round them to 3 digits. */
const RATE_FORMAT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 });

/** The earn rate exactly as the merchant saved it — "0.0025", "1", "2.5". */
export const formatRewardsRate = (rate: number): string =>
  RATE_FORMAT.format(Number.isFinite(rate) ? rate : 0);

/**
 * Rewards awarded for `amount` spent (major units), mirroring the backend:
 * only whole `spendIncrement` increments count, and the result is floored to a
 * whole reward. Cents-integer math so a float quotient sitting a hair below an
 * exact increment doesn't drop one.
 */
export function rewardsForSpend(amount: number, rate: number, spendIncrement: number): number {
  if (!Number.isFinite(amount) || !Number.isFinite(rate) || rate <= 0) return 0;
  const incrementCents = Math.max(1, Math.round((spendIncrement > 0 ? spendIncrement : 1) * 100));
  const increments = Math.floor(Math.max(0, Math.round(amount * 100)) / incrementCents);
  return Math.max(0, Math.floor(increments * rate));
}

/**
 * Spend needed on a single order to earn one whole reward. Returns null when
 * the program awards nothing.
 */
export function spendPerReward(rate: number, spendIncrement: number): number | null {
  if (!Number.isFinite(rate) || rate <= 0) return null;
  return (spendIncrement > 0 ? spendIncrement : 1) / rate;
}

export interface EarnRateCopy {
  /** Compact chip form — "earn 1 reward per $400.00". */
  short: string;
  /** Full sentence — "Earn 1 reward for every $400.00 spent on an order." */
  sentence: string;
  /** False when the configured rate awards no rewards at all. */
  earns: boolean;
}

/**
 * The one earn-rate wording used by both the merchant settings preview and the
 * customer rewards page.
 *
 * Rates below 1 are expressed as the spend needed for a single reward, because
 * that is what the customer actually experiences: rewards are whole numbers
 * floored per order, so "0.0025 rewards per $1" means nothing until $400 lands
 * on one order.
 */
export function earnRateCopy(rate: number, spendIncrement: number, currency: string): EarnRateCopy {
  const increment = spendIncrement > 0 ? spendIncrement : 1;
  if (!Number.isFinite(rate) || rate <= 0) {
    return {
      short: 'no rewards on orders yet',
      sentence: 'Orders are not earning rewards right now.',
      earns: false,
    };
  }

  if (rate < 1) {
    const threshold = formatMoney(increment / rate, currency);
    return {
      short: `earn 1 reward per ${threshold}`,
      sentence: `Earn 1 reward for every ${threshold} spent on an order.`,
      earns: true,
    };
  }

  const amount = formatMoney(increment, currency);
  const plural = rate === 1 ? 'reward' : 'rewards';
  const rounding = Number.isInteger(rate) ? '' : ' Rewards are rounded down to a whole number on each order.';
  return {
    short: `earn ${formatRewardsRate(rate)} ${plural} per ${amount}`,
    sentence: `Earn ${formatRewardsRate(rate)} ${plural} for every ${amount} spent on an order.${rounding}`,
    earns: true,
  };
}
