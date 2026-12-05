import React from 'react';
import type { DummyOrder } from '../../../types';
import { OrderParcelSection } from '../../../../../../components/common/OrderParcelSection';

interface ParcelSectionProps {
  order: DummyOrder;
}

/** Merchant adapter over the shared `OrderParcelSection`. The markup now lives
 *  in `components/common/OrderParcelSection.tsx` so the customer order-details
 *  page renders the identical block; this file only maps `DummyOrder.parcel`
 *  onto the shared component's primitive props. Merchant output is unchanged. */
export const ParcelSection: React.FC<ParcelSectionProps> = ({ order }) => {
  if (!order.parcel) return null;
  const parcel = order.parcel;
  return (
    <OrderParcelSection
      weightKg={parcel.weight}
      lengthCm={parcel.length}
      widthCm={parcel.width}
      heightCm={parcel.height}
      volumeL={parcel.volume}
      packageType={parcel.packageType}
      handling={parcel.handling}
    />
  );
};
