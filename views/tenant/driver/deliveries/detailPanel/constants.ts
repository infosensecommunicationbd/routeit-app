import type { Delivery } from '../../../../../data/mockDashboardData';
import { DRIVER_STATUS_LABELS } from '../statusLabels';
import { DELIVERY_TYPE_LABELS, deliveryTypeLabel } from '../../../../../services/orderVocabulary';

export const STATUS_ORDER: Delivery['status'][] = ['assigned', 'picked_up', 'in_transit', 'delivered'];

// Labels come from the shared driver vocabulary so the detail panel reads the
// same word for a status as the driver pane and table (short "Assigned").
export const STATUS_LABELS = DRIVER_STATUS_LABELS;

/**
 * Driver-perspective actor clause for a cancelled run — "Cancelled by the
 * customer". The merchant banner words the same field from its own side
 * ("by you" for a merchant cancel); here "you" is the driver.
 */
export const CANCELLED_BY_LABELS: Record<'customer' | 'merchant' | 'driver', string> = {
  customer: 'the customer',
  merchant: 'the merchant',
  driver: 'you',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Cash on delivery',
  card: 'Card',
  online: 'Online',
  other: 'Other',
  wallet: 'Wallet',
};

/** Payment-method wording in the driver's language (`driver.payment.*` keys);
 *  an unknown method reads as "Other", like the English map above. */
export const paymentMethodLabel = (method: string | null | undefined, t: (key: string) => string): string =>
  t(`driver.payment.${method && method in PAYMENT_METHOD_LABELS ? method : 'other'}`);

/** Delivery-type wording in the driver's language; a merchant-defined type with
 *  no dictionary entry keeps the shared humanised English label. */
export const deliveryTypeText = (key: string | null | undefined, t: (key: string) => string): string =>
  key && key in DELIVERY_TYPE_LABELS ? t(`driver.deliveryType.${key}`) : deliveryTypeLabel(key);

/**
 * Priority pill styling for the panel header. `normal` is intentionally
 * omitted from the map - we don't render anything for the default so the
 * header stays calm; only `high` (amber) and `urgent` (red) earn a badge.
 */
export const PRIORITY_PILL: Record<'high' | 'urgent', { label: string; className: string }> = {
  urgent: {
    label: 'Urgent',
    className: 'bg-red-500 text-white',
  },
  high: {
    label: 'High',
    className: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
  },
};
