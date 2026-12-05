import React from 'react';
import type { DummyOrder } from '../../../types';
import { OrderStopsList } from '../../../../../../components/common/OrderStopsList';

interface StopsSectionProps {
  order: DummyOrder;
}

/**
 * Merchant adapter over the shared `components/common/OrderStopsList`.
 *
 * The markup lives in the shared component so the customer order-details page
 * renders the identical list; this file only maps `DummyOrder` onto its
 * primitive props. `showEmail` stays on here — the per-stop email is an
 * operational contact field the merchant needs and the customer never sees.
 *
 * Still renders nothing for single-stop orders (the shared component owns the
 * `stops.length <= 1` early return).
 */
export const StopsSection: React.FC<StopsSectionProps> = ({ order }) => (
  <OrderStopsList stops={order.stops ?? []} showEmail />
);
