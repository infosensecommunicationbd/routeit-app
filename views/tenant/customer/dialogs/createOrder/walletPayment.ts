/**
 * Paying for an order from the customer's wallet — the one place the wizard
 * decides whether the balance is enough.
 *
 * The rule mirrors the server's: the wallet pays the WHOLE order or nothing
 * (no part-payments), compared in cents so a float such as 12.1 vs 12.10 never
 * flips the answer. The server re-checks under a lock when the order is
 * placed; this only decides what the wizard offers.
 */
export const toCents = (amount: number): number => Math.round((Number.isFinite(amount) ? amount : 0) * 100);

/** Does the balance cover the whole order? An unknown balance never does. */
export const walletCoversOrder = (balance: number | null, orderTotal: number): boolean =>
  balance !== null && toCents(balance) >= toCents(orderTotal);

/** What is left in the wallet after this order, never below zero. */
export const walletBalanceAfter = (balance: number, orderTotal: number): number =>
  Math.max(0, (toCents(balance) - toCents(orderTotal)) / 100);
