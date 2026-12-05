import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { DummyOrder } from '../../../types';
import { DELIVERY_TYPE_LABELS } from '../../../constants';
import OrderItemsSection from '../../../../../../components/common/OrderItemsSection';

/*
 * Merchant adapter over the shared `components/common/OrderItemsSection`.
 * The markup now lives once in that component (the customer order-detail page
 * renders the same one); this file only maps `DummyOrder` onto its primitive
 * props so every existing importer compiles untouched and the merchant output
 * is unchanged:
 *   • catalog-linked rows keep their inventory deep link (`onProductClick`)
 *   • no `tipCents` is passed, so the merchant Total stays tip-exclusive
 */

interface ItemsSectionProps {
  order: DummyOrder;
  currency: string;
}

export const ItemsSection: React.FC<ItemsSectionProps> = ({ order, currency }) => {
  const navigate = useNavigate();
  return (
    <OrderItemsSection
      items={order.items}
      subtotal={order.subtotal}
      deliveryFee={order.deliveryFee}
      deliveryFeeBreakdown={order.deliveryFeeBreakdown}
      discountAmount={order.discountAmount}
      discountCode={order.discountCode}
      total={order.total}
      deliveryTypeLabel={DELIVERY_TYPE_LABELS[order.deliveryType] ?? order.deliveryType ?? '-'}
      currency={currency}
      onProductClick={(item) => navigate(`/dashboard/inventory?product=${item.productId}`)}
      productLinkTitle="View product in inventory"
    />
  );
};
