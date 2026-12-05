import React from 'react';
import type { DummyOrder } from '../../../types';
import { useMerchantBrand } from '../../../../../../services/merchantBrand';
import { isStorePickupOrder } from '../../../fulfillment';
import { dropoffTypeLabels } from '../../../advancedCreate/constants';
import { OrderRouteCard } from '../../../../../../components/common/OrderRouteCard';

// Same label source the add-order wizard picks from, so the workflow reads
// here exactly as the merchant chose it (Customer handoff / Safe drop / …).
const DROPOFF_TYPE_LABELS = dropoffTypeLabels as Record<string, string>;

interface RouteCardProps {
  order: DummyOrder;
}

/**
 * Merchant adapter over the shared `OrderRouteCard`. Maps `DummyOrder` onto
 * the shared component's primitive props; the markup lives in
 * `components/common/OrderRouteCard.tsx` and is shared with the customer
 * order-details page.
 */
export const RouteCard: React.FC<RouteCardProps> = ({ order }) => {
  // Same identity the map's `Pickup · {brand}` caption shows, so the
  // summary card and the pin on the same screen never disagree.
  const merchantBrand = useMerchantBrand();
  // Store pickup has no dropoff leg — there is one location (the store) and
  // the second row names WHO collects there instead of a delivery address.
  const storePickup = isStorePickupOrder(order);
  // The delivery leg's own details. A blank recipient/phone on the stop means
  // "same as the customer" (the wizard submits it that way), so fall back
  // rather than showing an empty row.
  const stop = order.stops?.[0] ?? null;
  const recipientName = stop?.fullName?.trim() || order.customer.name;
  const recipientPhone = stop?.phone?.trim() || order.customer.phone || '';
  const dropoffAddress = stop?.address?.trim() || order.customer.address;
  const dropoffWorkflow = stop?.dropoffType
    ? DROPOFF_TYPE_LABELS[stop.dropoffType] ?? stop.dropoffType.replace(/_/g, ' ')
    : null;
  return (
    <OrderRouteCard
      storePickup={storePickup}
      pickupName={merchantBrand.name || 'Pickup'}
      pickupAddress={order.pickup?.address}
      recipientName={recipientName}
      recipientPhone={recipientPhone}
      dropoffAddress={dropoffAddress}
      dropoffWorkflow={dropoffWorkflow}
      proofRequired={stop?.proofRequired}
      collectorName={order.customer.name}
    />
  );
};
