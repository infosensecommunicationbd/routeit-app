import { normalizeOrderNumber, type CustomerOrder as ApiCustomerOrder } from '../../../../services/orders';
import type { CustomerDeliveryType, CustomerOrder } from '../orderData';
import { toCustomerOrderStatus } from '../orderData';
import type { ActivityItem } from './types';
import { formatInMerchantTz } from '../../../../utils/date';

/**
 * Collapse the wider backend status set + delivery types into the four
 * UI buckets the dashboard renders. Same logic as CustomerOrdersView's
 * mapper — kept inline so each view owns its own mapping concern.
 */
export function apiOrderToLocal(o: ApiCustomerOrder): CustomerOrder {
  // Carry the granular backend status straight through so the customer home
  // reads the same 5-step lifecycle as every other surface.
  const status = toCustomerOrderStatus(o.status);

  const deliveryType: CustomerDeliveryType =
    o.delivery_type === 'express' || o.delivery_type === 'scheduled' || o.delivery_type === 'standard'
      ? (o.delivery_type as CustomerDeliveryType)
      : 'standard';

  const payment: CustomerOrder['paymentMethod'] =
    o.payment_method === 'card' || o.payment_method === 'cash' || o.payment_method === 'online' || o.payment_method === 'wallet'
      ? o.payment_method
      : 'online';

  const priority: CustomerOrder['priority'] =
    o.priority === 'high' || o.priority === 'urgent' || o.priority === 'normal'
      ? o.priority
      : 'normal';

  return {
    id: o.id,
    orderNumber: normalizeOrderNumber(o.order_number),
    date: o.created_at || '',
    status,
    items: Array.isArray(o.items) ? o.items.reduce((sum, it) => sum + (it.quantity || 0), 0) : 0,
    total: Number(o.total) || 0,
    deliveryFee: typeof o.delivery_fee === 'number' ? o.delivery_fee : undefined,
    address: o.dropoff_address || '',
    driver: o.driver?.name ?? null,
    eta: null,
    deliveryType,
    scheduledAt: o.scheduled_at ?? null,
    paymentMethod: payment,
    priority,
    placedByStore: Boolean(o.placed_by_store),
  };
}

export const formatRelative = (iso: string): string => {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatInMerchantTz(date, { month: 'short', day: 'numeric' });
};

export const buildActivity = (orders: CustomerOrder[]): ActivityItem[] => {
  return [...orders]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 6)
    .map((o): ActivityItem => {
      const trackLink = {
        to: `/customer/dashboard/orders/${encodeURIComponent(o.orderNumber)}?track=1`,
        label: 'View',
      };
      if (o.status === 'delivered') {
        return {
          id: `${o.id}-delivered`,
          type: 'delivery',
          message: `Order ${o.orderNumber} delivered successfully`,
          time: formatRelative(o.date),
          link: trackLink,
        };
      }
      if (o.status === 'cancelled' || o.status === 'failed') {
        return {
          id: `${o.id}-${o.status}`,
          type: 'cancelled',
          message: o.status === 'failed'
            ? `Order ${o.orderNumber} could not be delivered`
            : `Order ${o.orderNumber} was cancelled`,
          time: formatRelative(o.date),
          link: trackLink,
        };
      }
      if (o.status === 'in_transit') {
        return {
          id: `${o.id}-in-transit`,
          type: 'placed',
          message: `Order ${o.orderNumber} is on the way`,
          time: formatRelative(o.date),
          link: trackLink,
        };
      }
      if (o.status === 'picked_up') {
        return {
          id: `${o.id}-picked-up`,
          type: 'placed',
          message: `Order ${o.orderNumber} has been picked up`,
          time: formatRelative(o.date),
          link: trackLink,
        };
      }
      if (o.status === 'assigned') {
        return {
          id: `${o.id}-assigned`,
          type: 'placed',
          message: `Order ${o.orderNumber} has a driver assigned`,
          time: formatRelative(o.date),
          link: trackLink,
        };
      }
      return {
        id: `${o.id}-placed`,
        type: 'placed',
        message: `Order ${o.orderNumber} placed`,
        time: formatRelative(o.date),
        link: trackLink,
      };
    });
};
