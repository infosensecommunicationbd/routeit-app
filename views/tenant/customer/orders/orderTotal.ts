import type { CustomerOrder } from '../orderData';

/**
 * What an order cost the customer: the stored order total plus any tip.
 *
 * The stored total leaves the tip out (it goes from the customer to the
 * driver, not to the store), but the customer paid both, so every amount the
 * customer is shown for an order includes it. The Orders table, the order
 * cards and the "Total spent" tile all read this one function, so the tile
 * always adds up to the rows beneath it.
 */
export const customerOrderTotal = (order: Pick<CustomerOrder, 'total' | 'tipCents'>): number =>
  order.total + (order.tipCents ?? 0) / 100;
