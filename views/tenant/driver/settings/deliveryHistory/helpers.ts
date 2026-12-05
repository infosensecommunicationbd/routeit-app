/** Field extractors / formatters shared by the Delivery history table + modal. */
import { getAuthSession } from '../../../../../services/auth';
import { currency } from '../../dashboardHome/shared/format';
import type { DriverOrder } from '../../../../../services/driverApp';
import { formatInMerchantTz } from '../../../../../utils/date';

export const orderNoLabel = (o: DriverOrder): string =>
  o.order_number?.startsWith('#') ? o.order_number : `#${o.order_number}`;

export const customerName = (o: DriverOrder): string => o.customer?.name?.trim() || 'Customer';

/** Pickup is the merchant/warehouse the driver collects from - the driver's
 *  own tenant. The DriverOrder carries only pickup coords, so we label it with
 *  the workspace name (same as the deliveries-map pickup pin). */
export const pickupLabel = (): string => getAuthSession()?.tenant?.name?.trim() || 'Pickup';

export const deliveryLabel = (o: DriverOrder): string =>
  o.customer?.address?.trim() || o.stops?.[0]?.address?.trim() || customerName(o);

export const deliveredAtMs = (o: DriverOrder): number => {
  const t = o.delivered_at ? new Date(o.delivered_at).getTime() : NaN;
  return Number.isNaN(t) ? 0 : t;
};

export const deliveredAtLabel = (o: DriverOrder): string => {
  if (!o.delivered_at) return '-';
  const d = new Date(o.delivered_at);
  if (Number.isNaN(d.getTime())) return '-';
  return formatInMerchantTz(d, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) || '-';
};

export const earningsCents = (o: DriverOrder): number | null =>
  o.fee_components ? Number(o.fee_components.driver_take_cents) : null;

/** ISO currency code carried on the order (backend DriverOrderService::format);
 *  undefined on legacy payloads so callers fall back to USD. */
export const orderCurrency = (o: DriverOrder): string | undefined =>
  o.currency ?? undefined;

export const earningsLabel = (o: DriverOrder): string => {
  const cents = earningsCents(o);
  return cents != null ? currency(cents / 100, orderCurrency(o)) : '-';
};

/** Matches the order against a free-text query (order number or customer). */
export const matchesQuery = (o: DriverOrder, q: string): boolean => {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return (
    o.order_number?.toLowerCase().includes(needle) ||
    customerName(o).toLowerCase().includes(needle) ||
    deliveryLabel(o).toLowerCase().includes(needle)
  );
};

/** True when the order's delivered date falls within [from, to] (inclusive).
 *  Empty bounds pass. Dates are `YYYY-MM-DD` from the native date inputs. */
export const withinDateRange = (o: DriverOrder, from: string, to: string): boolean => {
  if (!from && !to) return true;
  const ms = deliveredAtMs(o);
  if (!ms) return false;
  if (from && ms < new Date(`${from}T00:00:00`).getTime()) return false;
  if (to && ms > new Date(`${to}T23:59:59`).getTime()) return false;
  return true;
};
