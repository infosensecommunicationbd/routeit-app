/**
 * The one client-side revenue rule. Mirrors routeit-api
 * app/Domains/Orders/Support/OrderRevenue.php: only delivered orders count (a
 * collected store pickup is the same `delivered` status), net of the money
 * refunded on them (the API sends approved + refunded refunds as
 * `refunded_total_cents`). Tips are not part of `total`, so they never count.
 */
import type { OrderStatus } from '../services/orderStatus';

/** The order statuses whose total counts as earned. */
export const REVENUE_STATUSES: readonly OrderStatus[] = ['delivered'];

export interface RevenueOrderLike {
  status: string;
  total?: number | string | null;
  refunded_total_cents?: number | null;
}

/** Cents an order contributes to revenue: 0 unless delivered/collected, else
 *  total minus refunds, never below zero. */
export function orderRevenueCents(order: RevenueOrderLike): number {
  if (!REVENUE_STATUSES.includes(order.status as OrderStatus)) return 0;
  const totalCents = Math.round(Number(order.total || 0) * 100);
  const refunded = Math.max(0, Math.round(Number(order.refunded_total_cents || 0)));
  return Math.max(0, totalCents - refunded);
}

/** Sum of {@link orderRevenueCents} over a list, in cents. */
export function sumOrderRevenueCents(orders: readonly RevenueOrderLike[]): number {
  return orders.reduce((sum, o) => sum + orderRevenueCents(o), 0);
}
