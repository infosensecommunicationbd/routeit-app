import React from 'react';
import type { DummyOrder } from '../../../types';
import { OrderRecipientStrip } from '../../../../../../components/common/OrderRecipientStrip';

interface RecipientCardProps {
  order: DummyOrder;
}

// Recipient — only when it's a different person than the
// ordering customer. For most orders the recipient *is* the
// customer, in which case repeating their name + phone in a
// separate "Recipient" card was just visual noise.
//
// Thin adapter: the markup now lives in the shared
// `components/common/OrderRecipientStrip.tsx` so the customer
// order-details page renders the same strip. This file keeps its
// `order: DummyOrder` prop so existing importers are untouched.
export const RecipientCard: React.FC<RecipientCardProps> = ({ order }) => {
  if (!order.recipient) return null;
  return (
    <OrderRecipientStrip
      name={order.recipient.name}
      phone={order.recipient.phone}
      customerName={order.customer.name}
      customerPhone={order.customer.phone}
    />
  );
};
