import React from 'react';
import type { DummyOrder, OrderStatus } from '../types';
import { STATUS_CONFIG, VALID_TRANSITIONS, STATUS_FLOW } from '../constants';
import { orderStatusLabelFor } from '../../../../services/orderStatus';
import { isStorePickupOrder } from '../fulfillment';
import { InlineEditPill, type InlineEditOption } from '../../../../components/common/InlineEditPill';
import { StatusBadge } from './StatusBadge';

// Emerald "ready for pickup" chrome — mirrors StatusBadge's PICKUP_READY_STYLE
// so a store-pickup order at picked_up/in_transit reads the same in the
// dropdown trigger as it does in the static badge.
const PICKUP_READY = { label: 'Ready for pickup', text: 'text-emerald-700', dot: 'bg-emerald-500', bg: 'bg-emerald-50 border-emerald-200' };

/**
 * The status label + colour for a given order status, honouring the
 * store-pickup relabelling (Preparing / Ready for pickup / Picked up). Same
 * resolution StatusBadge uses, so trigger and options match every other
 * surface.
 */
const styleFor = (status: OrderStatus, storePickup: boolean) => {
  const base = STATUS_CONFIG[status];
  if (storePickup && (status === 'picked_up' || status === 'in_transit')) return PICKUP_READY;
  if (storePickup) return { ...base, label: orderStatusLabelFor(status, { storePickup: true }) };
  return base;
};

// A delivery order can't reach these stages without a courier — a driver has
// to be assigned first (via the Assign driver action). Until one is, the
// dropdown hides them so a driverless order can't be jumped to "Picked up" /
// "On the way" / "Delivered" (they'd show "Picked up" while still prompting to
// assign a driver). Store pickup has no driver leg, so this gate doesn't apply.
const DRIVER_REQUIRED_STAGES: OrderStatus[] = ['assigned', 'picked_up', 'in_transit', 'delivered', 'failed'];

/**
 * Which statuses this order may move to, as dropdown targets (excluding the
 * current one). Delivery orders follow the canonical VALID_TRANSITIONS. Store
 * pickup has no driver leg, so it walks its own 3-stage lifecycle
 * (Preparing → Ready for pickup → Picked up) plus cancel — these jumps aren't
 * in VALID_TRANSITIONS, and useOrderActions.handleStatusUpdate whitelists the
 * same set so the guard lets them through.
 */
const nextStatuses = (order: DummyOrder, storePickup: boolean): OrderStatus[] => {
  if (!storePickup) {
    // Delivery orders: offer every stage ahead on the canonical lifecycle
    // (Pending → Driver assigned → Picked up → On the way → Delivered) so the
    // dropdown matches the detail-page stepper, plus Cancelled (and Failed once
    // on the way). The merchant can advance to the immediate next stage or jump
    // ahead; the transition guard whitelists forward moves.
    if (order.status === 'delivered' || order.status === 'cancelled') return [];
    // No driver yet → only Cancel is offered. Everything from "Driver assigned"
    // onward needs a courier, and assigning one is done through the Assign
    // driver action (which stamps the driver), not this dropdown.
    const hasDriver = !!order.driver;
    const gate = (list: OrderStatus[]) => hasDriver ? list : list.filter((s) => !DRIVER_REQUIRED_STAGES.includes(s));
    if (order.status === 'failed') return gate(VALID_TRANSITIONS.failed);
    const i = STATUS_FLOW.indexOf(order.status);
    if (i === -1) return gate(VALID_TRANSITIONS[order.status] ?? []);
    const forward = STATUS_FLOW.slice(i + 1);
    return gate(order.status === 'in_transit'
      ? [...forward, 'failed', 'cancelled']
      : [...forward, 'cancelled']);
  }
  switch (order.status) {
    case 'pending':
    case 'assigned':
      return ['picked_up', 'delivered', 'cancelled'];
    case 'picked_up':
    case 'in_transit':
      return ['delivered', 'cancelled'];
    default:
      return [];
  }
};

/**
 * Inline status dropdown for an order row — the same design as the Customers
 * list status pill. The trigger is the status badge; the menu lists the
 * statuses the order can legally move to. Selecting one calls onSelect, which
 * the Orders page wires to handleStatusUpdate (optimistic update + rollback).
 * Falls back to a read-only StatusBadge for terminal orders (nothing to change)
 * or when no handler is provided.
 */
export const OrderStatusDropdown: React.FC<{
  order: DummyOrder;
  small?: boolean;
  onSelect?: (orderId: string, status: OrderStatus) => void;
}> = ({ order, small, onSelect }) => {
  const storePickup = isStorePickupOrder(order);
  const nexts = nextStatuses(order, storePickup);

  // No handler, or a terminal order with nowhere to go → static badge.
  if (!onSelect || nexts.length === 0) {
    return <StatusBadge status={order.status} small={small} storePickup={storePickup} />;
  }

  const current = styleFor(order.status, storePickup);
  const pillClass = `inline-flex items-center gap-1.5 rounded-full border font-semibold ${current.text} ${current.bg} ${small ? 'px-2.5 py-0.5 text-[11px]' : 'px-2.5 py-[3px] text-[11px]'}`;
  const triggerContent = (
    <>
      <span className={`w-[6px] h-[6px] rounded-full ${current.dot}`} />
      {current.label}
    </>
  );

  // Current first (gets the checkmark), then the reachable targets.
  const options: InlineEditOption[] = [order.status, ...nexts].map((s) => {
    const st = styleFor(s, storePickup);
    return { value: s, label: st.label, dot: st.dot };
  });

  return (
    <InlineEditPill
      title="Change order status"
      triggerClass={pillClass}
      triggerContent={triggerContent}
      currentValue={order.status}
      options={options}
      onSelect={(v) => onSelect(order.id, v as OrderStatus)}
    />
  );
};
