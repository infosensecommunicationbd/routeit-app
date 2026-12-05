import type { OrderStatus, OrderPriority, DeliveryType, OrderSource, DeliveryWindow, FilterState } from './types';
import { ORDER_STATUS_LABELS, ORDER_STATUS_BADGE } from '../../../services/orderStatus';
import { formatInMerchantTz, formatOrderStamp } from '../../../utils/date';

// Labels AND colours come from the shared vocabulary so the merchant reads the
// same word ("On the way", not "In Transit") and sees the same hue for a status
// as the customer, driver, and public tracker. Each status owns a distinct
// colour from the canonical ORDER_STATUS_BADGE map (e.g. `assigned` is amber,
// not blue — blue is reserved for `in_transit`).
export const STATUS_CONFIG: Record<OrderStatus, { label: string; text: string; dot: string; bg: string }> = {
  draft:      { label: ORDER_STATUS_LABELS.draft,      text: ORDER_STATUS_BADGE.draft.text,      dot: ORDER_STATUS_BADGE.draft.dot,      bg: ORDER_STATUS_BADGE.draft.bg },
  pending:    { label: ORDER_STATUS_LABELS.pending,    text: ORDER_STATUS_BADGE.pending.text,    dot: ORDER_STATUS_BADGE.pending.dot,    bg: ORDER_STATUS_BADGE.pending.bg },
  assigned:   { label: ORDER_STATUS_LABELS.assigned,   text: ORDER_STATUS_BADGE.assigned.text,   dot: ORDER_STATUS_BADGE.assigned.dot,   bg: ORDER_STATUS_BADGE.assigned.bg },
  picked_up:  { label: ORDER_STATUS_LABELS.picked_up,  text: ORDER_STATUS_BADGE.picked_up.text,  dot: ORDER_STATUS_BADGE.picked_up.dot,  bg: ORDER_STATUS_BADGE.picked_up.bg },
  in_transit: { label: ORDER_STATUS_LABELS.in_transit, text: ORDER_STATUS_BADGE.in_transit.text, dot: ORDER_STATUS_BADGE.in_transit.dot, bg: ORDER_STATUS_BADGE.in_transit.bg },
  delivered:  { label: ORDER_STATUS_LABELS.delivered,  text: ORDER_STATUS_BADGE.delivered.text,  dot: ORDER_STATUS_BADGE.delivered.dot,  bg: ORDER_STATUS_BADGE.delivered.bg },
  failed:     { label: ORDER_STATUS_LABELS.failed,     text: ORDER_STATUS_BADGE.failed.text,     dot: ORDER_STATUS_BADGE.failed.dot,     bg: ORDER_STATUS_BADGE.failed.bg },
  cancelled:  { label: ORDER_STATUS_LABELS.cancelled,  text: ORDER_STATUS_BADGE.cancelled.text,  dot: ORDER_STATUS_BADGE.cancelled.dot,  bg: ORDER_STATUS_BADGE.cancelled.bg },
};

export const PRIORITY_CONFIG: Record<OrderPriority, { label: string; cls: string }> = {
  normal: { label: 'Normal', cls: 'text-gray-500 bg-gray-50 border-gray-200' },
  high:   { label: 'High',   cls: 'text-amber-700 bg-amber-50 border-amber-200' },
  urgent: { label: 'Urgent', cls: 'text-red-700 bg-red-50 border-red-200' },
};

/** `order_origin` the spreadsheet importer stamps (the API stamps it too). Imported
 *  orders are saved as drafts carrying it, which is how the Import tab finds them. */
export const BULK_IMPORT_ORIGIN = 'bulk_import';

export const STATUS_FLOW: OrderStatus[] = ['pending', 'assigned', 'picked_up', 'in_transit', 'delivered'];

export const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  // A draft is pre-lifecycle — it becomes live only through Publish, never
  // through a status transition, so it has no valid direct transitions.
  draft: [],
  pending: ['assigned', 'cancelled'],
  assigned: ['picked_up', 'cancelled'],
  picked_up: ['in_transit', 'cancelled'],
  in_transit: ['delivered', 'failed', 'cancelled'],
  delivered: [],
  failed: ['pending', 'cancelled'],
  cancelled: [],
};

export const canTransition = (from: OrderStatus, to: OrderStatus): boolean => VALID_TRANSITIONS[from].includes(to);

export const DELIVERY_FEES: Record<DeliveryType, number> = {
  standard: 5.00, express: 12.00, scheduled: 7.50,
  food: 4.50, grocery: 6.00, parcel: 8.00, documents: 3.50,
};

export const getDeliveryFee = (type: DeliveryType): number => DELIVERY_FEES[type] ?? 5.00;

// Delegates to the shared order-timestamp formatter so the merchant and the
// customer order pages stamp the same instant identically. Option set and
// output are unchanged.
export const formatDate = (d: Date) => formatOrderStamp(d);
export const formatShortDate = (d: Date) => formatInMerchantTz(d, { month: 'short', day: 'numeric' });

/**
 * Compact human duration: "12s", "5m 30s", "1h 23m", "2d 4h". Negative or
 * non-finite inputs collapse to "—" so callers don't have to guard. Used by
 * the lifecycle panel where we show how long each phase took.
 */
export const formatDuration = (ms: number): string => {
  if (!Number.isFinite(ms) || ms < 0) return '-';
  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds === 0) return '< 1s';
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) {
    const s = totalSeconds % 60;
    return s > 0 && totalMinutes < 5 ? `${totalMinutes}m ${s}s` : `${totalMinutes}m`;
  }
  const hours = Math.floor(totalMinutes / 60);
  if (hours < 24) {
    const m = totalMinutes % 60;
    return m > 0 ? `${hours}h ${m}m` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const h = hours % 24;
  return h > 0 ? `${days}d ${h}h` : `${days}d`;
};

// Delivery-type wording now lives in `services/orderVocabulary` so the
// merchant, the customer portal and the driver app all read the same word for
// the same order. This map is unchanged — the merchant wording is canonical
// and the shared module took it verbatim. Re-exported under the same name
// because ~6 call sites import `DELIVERY_TYPE_LABELS` from this module.
export { DELIVERY_TYPE_LABELS } from '../../../services/orderVocabulary';

export const SOURCE_CONFIG: Record<OrderSource, { label: string; icon: string; cls: string }> = {
  web:         { label: 'Web',         icon: 'M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9', cls: 'bg-blue-50 text-blue-600' },
  api:         { label: 'API',         icon: 'M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4',                                                                                                     cls: 'bg-violet-50 text-violet-600' },
  csv:         { label: 'CSV',         icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',                    cls: 'bg-emerald-50 text-emerald-600' },
  phone:       { label: 'Phone',       icon: 'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z', cls: 'bg-orange-50 text-orange-600' },
  integration: { label: 'Integration', icon: 'M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1', cls: 'bg-cyan-50 text-cyan-600' },
  // Orders placed by the customer themselves from the storefront wizard.
  // The customer flow stamps `order_origin = customer:<service_type>`;
  // the merchant adapter collapses any such prefix to plain `customer`
  // for the badge so the row gets a meaningful label instead of falling
  // back to "Web". The service distinction (food / parcel / …) is still
  // recoverable from the underlying `order_origin` string for analytics.
  customer:    { label: 'Customer',    icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z', cls: 'bg-rose-50 text-rose-600' },
};

export const formatTimeWindow = (w: DeliveryWindow) => {
  const fmt = (d: Date) => formatInMerchantTz(d, { hour: 'numeric', minute: '2-digit' });
  return `${fmt(w.from)} - ${fmt(w.to)}`;
};

export const CSV_TEMPLATE = `customer_name,customer_phone,customer_email,address,delivery_type,payment_method,priority,item_name,quantity,price,notes
"John Smith","+1234567890","john@email.com","123 Main St","standard","cash","normal","Package A",1,25.00,"Ring doorbell"
"Jane Doe","+1234567891","jane@email.com","456 Oak Ave","express","card","high","Document",2,15.00,""`;

export const ALL_TAGS = ['VIP', 'Fragile', 'Perishable', 'Signature required', 'Leave at door', 'Heavy', 'Urgent', 'Prepaid', 'Return', 'Gift'];

// No 'draft' entry: drafts live in their own tab and are excluded from the
// active list this filter runs over, so the option could only ever read
// "Draft 0" while the tab badge showed the real count. 'preparing' is the
// store-pickup display state of a pending order (see orderStatus.ts
// STORE_PICKUP_LABELS) — it gets its own facet so the rows badged
// "Preparing" stop being silently counted under Pending.
export const STATUS_FILTERS: { value: OrderStatus | 'all' | 'preparing'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: ORDER_STATUS_LABELS.pending },
  { value: 'preparing', label: 'Preparing' },
  { value: 'assigned', label: ORDER_STATUS_LABELS.assigned },
  { value: 'picked_up', label: ORDER_STATUS_LABELS.picked_up },
  { value: 'in_transit', label: ORDER_STATUS_LABELS.in_transit },
  { value: 'delivered', label: ORDER_STATUS_LABELS.delivered },
  { value: 'failed', label: ORDER_STATUS_LABELS.failed },
  { value: 'cancelled', label: ORDER_STATUS_LABELS.cancelled },
];

export const EMPTY_FILTERS: FilterState = { status: [], dateFrom: '', dateTo: '', deliveryType: [], paymentMethod: [], priority: [], driver: [], source: [], tag: [], sla: [] };

export const AVATAR_COLORS = ['bg-blue-500', 'bg-emerald-500', 'bg-violet-500', 'bg-amber-500', 'bg-rose-500', 'bg-cyan-500', 'bg-indigo-500', 'bg-pink-500'];
export const getAvatarColor = (name: string) => AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
