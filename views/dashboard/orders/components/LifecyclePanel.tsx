import React from 'react';
import type { DummyOrder } from '../types';
import { LifecycleTimeline } from '../../../../components/common/LifecycleTimeline';
import { isStorePickupOrder } from '../fulfillment';

/**
 * Merchant order-detail "Time tracking" panel. A thin adapter over the shared
 * {@link LifecycleTimeline} so the merchant, customer, and driver surfaces all
 * render the order's lifecycle identically. Maps the merchant `DummyOrder`'s
 * already-parsed lifecycle Dates into the shared component's props.
 */
interface LifecyclePanelProps {
  order: DummyOrder;
  /** Inject "now" for testability — defaults to a fresh Date on render. */
  now?: Date;
}

export const LifecyclePanel: React.FC<LifecyclePanelProps> = ({ order, now }) => (
  <LifecycleTimeline
    createdAt={order.createdAt}
    assignedAt={order.assignedAt}
    pickedUpAt={order.pickedUpAt}
    inTransitAt={order.inTransitAt}
    completedAt={order.completedAt}
    status={order.status}
    cancelReason={order.cancelReason}
    failureReason={order.failureReason}
    failureNotes={order.failureNotes}
    storePickup={isStorePickupOrder(order)}
    now={now}
  />
);

export default LifecyclePanel;
