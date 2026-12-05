import type { Delivery, Order } from '../../../../../data/mockDashboardData';
import type { ApiLabel } from '../../../../../services/labels';

/** Map the backend order status onto the frontend delivery status vocabulary. */
export function orderStatusToDeliveryStatus(s: string | undefined): Delivery['status'] {
  switch (s) {
    case 'delivered': return 'delivered';
    case 'in_transit': return 'in_transit';
    case 'picked_up': return 'picked_up';
    case 'assigned': return 'assigned';
    case 'failed': return 'failed';
    case 'cancelled': return 'failed';
    // A brand-new / unassigned order is Pending — not "Driver assigned".
    // Unknown values also fall back to Pending so a printed slip never
    // overstates progress on a fresh order.
    case 'pending':
    default: return 'pending';
  }
}

/**
 * Whether a Labels row is a store-pickup order. The label payload carries no
 * fulfilment type, so this uses the shape the order wizard stores for a pickup:
 * the dropoff IS the pickup address. A row with no order (manual label) is
 * never a pickup.
 */
export function isPickupRow(delivery: Delivery, orderMap: Map<string, Order>): boolean {
  if (!orderMap.has(delivery.orderId)) return false;
  const pickup = delivery.pickup.address?.trim().toLowerCase();
  const dropoff = delivery.dropoff.address?.trim().toLowerCase();
  return !!pickup && pickup === dropoff;
}

/** Build a frontend Delivery+Order pair from an API label so the existing renderers work unchanged. */
export function labelToRow(label: ApiLabel): { delivery: Delivery; order: Order } {
  const apiOrder = label.order;
  const customerName = apiOrder?.customer?.name ?? '-';
  const customerEmail = apiOrder?.customer?.email ?? '';
  const customerPhone = apiOrder?.customer?.phone ?? '';
  const customerAddress = apiOrder?.customer?.address ?? '';
  const createdAt = apiOrder?.created_at ? new Date(apiOrder.created_at) : new Date(label.created_at);
  const deliveryTime = apiOrder?.delivery_time ? new Date(apiOrder.delivery_time) : undefined;

  const order: Order = {
    id: String(apiOrder?.id ?? label.id),
    orderNumber: apiOrder?.order_number ?? label.label_number,
    customer: {
      id: String(apiOrder?.id ?? label.id),
      name: customerName,
      email: customerEmail,
      phone: customerPhone,
      address: customerAddress,
    },
    items: (apiOrder?.items ?? []).map(i => ({ name: i.name, quantity: i.quantity, price: i.price })),
    total: Number(apiOrder?.total ?? 0),
    status: (apiOrder?.status as Order['status']) ?? 'pending',
    createdAt,
    deliveryTime,
    driver: apiOrder?.driver_name ? { id: 'drv_assigned', name: apiOrder.driver_name } : undefined,
    notes: apiOrder?.notes ?? undefined,
    paymentMethod: (apiOrder?.payment_method as Order['paymentMethod']) ?? 'cash',
    deliveryType: (apiOrder?.delivery_type as Order['deliveryType']) ?? 'standard',
  };

  const delivery: Delivery = {
    // The row id used throughout the Labels UI is the label's primary key (stringified)
    // so the print-state toggling maps back to /labels/{id}/mark-printed.
    id: String(label.id),
    orderId: order.id,
    driver: {
      id: 'drv_assigned',
      name: apiOrder?.driver_name ?? '-',
      phone: '',
      vehicle: '',
      photo: '',
    },
    pickup: { address: label.pickup_address ?? '', lat: 0, lng: 0, time: createdAt },
    dropoff: { address: label.dropoff_address ?? customerAddress, lat: 0, lng: 0, estimatedTime: deliveryTime ?? createdAt },
    status: orderStatusToDeliveryStatus(apiOrder?.status),
    distance: 0,
    duration: 0,
    trackingUrl: `/track/${label.tracking_code}`,
  };

  return { delivery, order };
}
