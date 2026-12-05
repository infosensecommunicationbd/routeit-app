import type { DummyOrder } from '../types';
import { orderStatusLabelFor } from '../../../../services/orderStatus';
import { formatMerchantDateTime } from '../../../../utils/date';
import { IMPLAUSIBLE_ROUTE_KM } from '../../../../utils/formatRouteSummary';
import type { OrderRouteInfo } from '../../../../utils/useOrderRouteEta';
import { isStorePickupOrder } from '../fulfillment';

const escapeCell = (value: unknown): string => {
  const s = String(value ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const HEADER = [
  'Order',
  'Date',
  'Customer',
  'Phone',
  'Status',
  'Driver',
  'Payment',
  'Total',
  'Distance (km)',
  'ETA (min)',
  'Track',
] as const;

/**
 * The Orders list export, as CSV text.
 *
 * Differs from the generic table export on purpose: dates are written in the
 * merchant's timezone (never the browser's), statuses use the same labels as
 * the screen (store-pickup aware), the Track column holds the public tracking
 * link (blank when the order has none), and an unknown distance / ETA is a
 * blank cell, not a misleading 0.
 */
export function buildOrdersCsv(
  orders: readonly DummyOrder[],
  routeInfoById: Record<string, OrderRouteInfo | null>,
): string {
  const lines = [HEADER.join(',')];
  for (const order of orders) {
    const info = routeInfoById[order.id];
    const hasRoute = !!info && info.distance > 0 && info.distance <= IMPLAUSIBLE_ROUTE_KM;
    lines.push([
      order.orderNumber,
      formatMerchantDateTime(order.createdAt),
      order.customer.name,
      order.customer.phone,
      orderStatusLabelFor(order.status, { storePickup: isStorePickupOrder(order) }),
      order.driver?.name ?? '',
      order.paymentMethod,
      Number.isFinite(order.total) ? order.total.toFixed(2) : '',
      hasRoute ? info!.distance : '',
      hasRoute && info!.eta > 0 ? Math.round(info!.eta) : '',
      order.trackingUrl || '',
    ].map(escapeCell).join(','));
  }
  return lines.join('\n');
}

/** Download {@link buildOrdersCsv} output as `orders-export.csv`. */
export function downloadOrdersCsv(
  orders: readonly DummyOrder[],
  routeInfoById: Record<string, OrderRouteInfo | null>,
): void {
  if (orders.length === 0) return;
  const blob = new Blob([buildOrdersCsv(orders, routeInfoById)], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'orders-export.csv';
  a.click();
  URL.revokeObjectURL(url);
}
