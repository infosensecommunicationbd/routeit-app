import React from 'react';
import type { DummyOrder } from '../../../types';
import {
  PRIORITY_CONFIG, DELIVERY_TYPE_LABELS, SOURCE_CONFIG,
  formatDate, formatTimeWindow,
} from '../../../constants';
import { formatMoney } from '../../../../../../utils/money';
import { isStorePickupOrder } from '../../../fulfillment';
import { InfoTileGrid, type InfoTileItem } from '../../../../../../components/common/InfoTileGrid';

interface OrderInformationProps {
  order: DummyOrder;
  currency: string;
}

// Thin adapter: maps the merchant order onto the shared `InfoTileGrid`
// primitive (components/common/InfoTileGrid.tsx). Tile set, wording and data
// sources are unchanged — only the markup now lives in one place.
export const OrderInformation: React.FC<OrderInformationProps> = ({ order, currency }) => {
  const items: InfoTileItem[] = [
    { label: 'Created', value: formatDate(order.createdAt) },
    { label: 'Delivery type', value: DELIVERY_TYPE_LABELS[order.deliveryType] ?? order.deliveryType ?? '-' },
    // Defensive title-case + null-safety: the API can return a
    // payment method string that's empty / unexpected, and an
    // unhandled null here would crash the entire modal.
    { label: 'Payment', value: order.paymentMethod ? order.paymentMethod.charAt(0).toUpperCase() + order.paymentMethod.slice(1) : '-' },
    ...(order.paymentMethod === 'other' && order.paymentDetails ? [{ label: 'Payment details', value: order.paymentDetails }] : []),
    { label: 'Priority', value: PRIORITY_CONFIG[order.priority]?.label ?? order.priority ?? '-' },
    { label: 'Last updated', value: formatDate(order.updatedAt) },
    // `order.source` is typed but the upstream `order_origin` is
    // a free-form string — fall back to the raw value so an
    // unrecognized source doesn't blank the page.
    // Source — collapses the typed enum into a label, plus the
    // raw `customer:<service>` suffix when it's a customer-flow
    // order so the merchant can see *which* service the customer
    // picked instead of just "Customer".
    {
      label: 'Source',
      value: (() => {
        const base = SOURCE_CONFIG[order.source]?.label ?? order.source ?? '-';
        if (order.source === 'customer' && order.rawOrderOrigin?.startsWith('customer:')) {
          const svc = order.rawOrderOrigin.slice('customer:'.length).replace(/_/g, ' ');
          if (svc) return `${base} · ${svc}`;
        }
        return base;
      })(),
    },
    // Only an *external* reference is worth a row. The create wizard
    // mirrors ref_id = order_number, so when they match this would just
    // repeat the Order ID in the header — hide it in that case.
    ...(order.refId && order.refId.trim().toLowerCase() !== (order.orderNumber ?? '').trim().toLowerCase()
      ? [{ label: 'External ref', value: order.refId }]
      : []),
    ...(typeof order.codAmount === 'number' && order.codAmount > 0
      ? [{ label: 'COD amount', value: formatMoney(order.codAmount, currency) }]
      : []),
    ...(order.dispatchStrategy
      ? [{ label: 'Dispatch strategy', value: order.dispatchStrategy.replace(/_/g, ' '), hint: 'Orders are automatically assigned to the nearest available driver. Configure in Settings → Dispatch.' }]
      : []),
    ...(order.vehiclePreference
      ? [{ label: 'Vehicle preference', value: order.vehiclePreference.replace(/_/g, ' ') }]
      : []),
    ...(order.deliveryWindow ? [{ label: 'Delivery window', value: formatTimeWindow(order.deliveryWindow) }] : []),
    ...(order.estimatedDelivery ? [{ label: 'Est. delivery', value: formatDate(order.estimatedDelivery) }] : []),
    // Shown once: when a proof-of-delivery card is on the page it already
    // carries "Delivered at", so the tile would repeat the same instant.
    ...(order.deliveryTime && !order.pod
      ? [{ label: isStorePickupOrder(order) ? 'Collected at' : 'Delivered at', value: formatDate(order.deliveryTime) }]
      : []),
  ];

  return <InfoTileGrid heading="Order information" items={items} />;
};
