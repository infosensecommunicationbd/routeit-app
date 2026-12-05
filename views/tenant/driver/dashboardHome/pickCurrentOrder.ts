import type { DriverOrder } from '../../../../services/driverApp';

/*
 * Which of a driver's deliveries is "the current one" — the local copy of the
 * rule the API applies when it sends `current_order_id` with the active
 * orders. Only used against an API that predates that field; keep the two in
 * step (routeit-api `DriverOrderService::pickCurrentOrderId`).
 *
 *   1. Furthest along wins — on the way, then picked up, then assigned.
 *   2. Among orders on the way / picked up: the one advanced most recently
 *      (that is the one in the driver's hands right now).
 *   3. Among orders only assigned: the one due FIRST — its scheduled time if
 *      it has one, else the longest-waiting assignment. A new assignment
 *      joins the back of the queue instead of jumping it.
 *   4. Lowest id breaks any tie left.
 *
 * The card used to take the first row of the list, which is the NEWEST order:
 * a delivery assigned a minute ago replaced the one being driven.
 */

const STAGE_RANK: Partial<Record<DriverOrder['status'], number>> = {
  in_transit: 0,
  picked_up: 1,
  assigned: 2,
};

/** The moment an order is ranked by, per stage. */
const rankingMoment = (order: DriverOrder): string | null | undefined => {
  switch (order.status) {
    case 'in_transit':
      return order.in_transit_at ?? order.picked_up_at ?? order.assigned_at ?? order.created_at;
    case 'picked_up':
      return order.picked_up_at ?? order.assigned_at ?? order.created_at;
    default:
      return order.scheduled_at ?? order.assigned_at ?? order.created_at;
  }
};

/** Whole seconds, like the server's comparison — two orders stamped inside
 *  the same second tie there, so they must tie here too. Unparseable → 0. */
const toSeconds = (iso: string | null | undefined): number => {
  const ms = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : 0;
};

type RankKey = [stage: number, moment: number, id: number];

const isBefore = (a: RankKey, b: RankKey): boolean => {
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
};

export function pickCurrentDriverOrder(orders: DriverOrder[]): DriverOrder | null {
  let best: DriverOrder | null = null;
  let bestKey: RankKey | null = null;

  for (const order of orders) {
    const stage = STAGE_RANK[order.status];
    if (stage === undefined) continue;

    const at = toSeconds(rankingMoment(order));
    // Smaller sorts first: assigned by oldest, the rest by newest.
    const key: RankKey = [stage, order.status === 'assigned' ? at : -at, order.id];
    if (bestKey === null || isBefore(key, bestKey)) {
      best = order;
      bestKey = key;
    }
  }

  return best;
}
