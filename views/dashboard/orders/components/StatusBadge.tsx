import React from 'react';
import type { OrderStatus, OrderPriority } from '../types';
import { PRIORITY_CONFIG } from '../constants';
import SharedStatusBadge from '../../../../components/common/StatusBadge';
import SharedOrderStatusStepper from '../../../../components/common/OrderStatusStepper';

const FALLBACK_PRIORITY_STYLE = {
  label: '-',
  cls: 'text-gray-500 bg-gray-50 border-gray-200',
};

/**
 * Merchant order status pill — a thin alias over the canonical shared
 * `components/common/StatusBadge`, so the merchant table/cards, the customer
 * "My orders" surfaces and the driver views all render the SAME pill (colour,
 * label, and the store-pickup emerald "Ready for pickup" treatment). Kept as a
 * named export here so existing merchant imports keep resolving unchanged.
 */
export const StatusBadge: React.FC<{ status: OrderStatus; small?: boolean; storePickup?: boolean }> = ({ status, storePickup }) => (
  <SharedStatusBadge status={status} size="order" storePickup={storePickup} />
);

export const PriorityBadge: React.FC<{ priority: OrderPriority }> = ({ priority }) => {
  if (priority === 'normal') return null;
  const c = PRIORITY_CONFIG[priority] ?? { ...FALLBACK_PRIORITY_STYLE, label: priority ?? '-' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold tracking-wide ${c.cls}`}>
      {c.label}
    </span>
  );
};

/**
 * Merchant order-progress stepper — a thin adapter over the canonical shared
 * `components/common/OrderStatusStepper`, so the merchant rail and the customer
 * order-details rail render the SAME stepper. Kept as a named export here (and
 * kept typed on `OrderStatus` rather than the shared component's wider `string`)
 * so existing merchant imports keep resolving and type-check exactly as before.
 */
export const StatusStepper: React.FC<{ current: OrderStatus; attemptCount?: number; storePickup?: boolean }> = ({ current, attemptCount, storePickup }) => (
  <SharedOrderStatusStepper current={current} attemptCount={attemptCount} storePickup={storePickup} />
);
