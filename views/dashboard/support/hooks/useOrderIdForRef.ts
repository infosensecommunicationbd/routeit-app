import { useEffect, useState } from 'react';
import { fetchOrders } from '../../../../services/orders';

const normalize = (ref: string) => ref.trim().replace(/^#/, '').toLowerCase();

/**
 * A ticket only stores the order's reference ("#1005"), but the order page is
 * keyed by id. Look the id up so the ticket details can link to the order;
 * stays null (plain text, no link) when no order matches the reference.
 */
export function useOrderIdForRef(orderRef: string | undefined): number | null {
  const [orderId, setOrderId] = useState<number | null>(null);

  useEffect(() => {
    setOrderId(null);
    if (!orderRef) return;
    let cancelled = false;
    fetchOrders({ search: normalize(orderRef), per_page: 10 })
      .then(({ orders }) => {
        if (cancelled) return;
        const hit = orders.find((o) => normalize(o.order_number) === normalize(orderRef));
        setOrderId(hit ? hit.id : null);
      })
      // Non-fatal: the reference just renders without a link.
      .catch(() => { if (!cancelled) setOrderId(null); });
    return () => { cancelled = true; };
  }, [orderRef]);

  return orderId;
}
