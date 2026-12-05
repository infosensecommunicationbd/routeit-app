import React from 'react';
import type { DriverPanelOrder } from '../types';
import { OrderRecipientStrip } from '../../../../../../components/common/OrderRecipientStrip';

interface RecipientSectionProps {
  orderData: DriverPanelOrder | null;
}

// Same whitespace-insensitive identity rule the shared strip applies, hoisted
// here only so the section can skip its own padded wrapper when the strip
// would render nothing.
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, '').toLowerCase();

/**
 * Who actually receives the parcel when that is a different person from the
 * ordering customer (a gift, an office delivery, a family member) — the driver
 * adapter over the shared `OrderRecipientStrip` the merchant and customer
 * order details render. Reads the single dropoff's contact; multi-stop runs
 * list every recipient in StopsSection instead, so this stays hidden there.
 */
const RecipientSection: React.FC<RecipientSectionProps> = ({ orderData }) => {
  if (!orderData) return null;
  const stops = orderData.stops ?? [];
  if (stops.length !== 1) return null;
  const stop = stops[0];
  const name = stop.customer_name ?? null;
  const phone = stop.phone ?? null;
  if (!norm(name) && !norm(phone)) return null;
  if (norm(name) === norm(orderData.customer.name) && norm(phone) === norm(orderData.customer.phone)) return null;
  return (
    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
      <OrderRecipientStrip
        name={name}
        phone={phone}
        customerName={orderData.customer.name}
        customerPhone={orderData.customer.phone}
        omitBlanks
      />
    </div>
  );
};

export default RecipientSection;
