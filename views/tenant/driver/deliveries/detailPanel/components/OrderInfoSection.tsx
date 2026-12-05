import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import type { DriverPanelOrder } from '../types';
import { deliveryTypeText, paymentMethodLabel } from '../constants';
import { formatInMerchantTz } from '../../../../../../utils/date';

interface OrderInfoSectionProps {
  orderData: DriverPanelOrder | null;
}

// Order information - the reference metadata the merchant order detail shows
// in its info grid: when the order was created, its delivery type, and the
// payment method. Timestamps render in the merchant timezone like the rest
// of the panel. Tiles without a value are skipped; the section hides itself
// entirely when nothing is available (mock rows).
const OrderInfoSection: React.FC<OrderInfoSectionProps> = ({ orderData }) => {
  const { t } = useTranslator();
  if (!orderData) return null;
  const created = orderData.created_at
    ? formatInMerchantTz(orderData.created_at, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : null;
  const tiles: Array<{ label: string; value: string }> = [];
  if (created) tiles.push({ label: t('driver.info.created'), value: created });
  if (orderData.deliveryType) tiles.push({ label: t('driver.info.deliveryType'), value: deliveryTypeText(orderData.deliveryType, t) });
  if (orderData.paymentMethod) {
    tiles.push({
      label: t('driver.info.payment'),
      value: paymentMethodLabel(orderData.paymentMethod, t),
    });
  }
  if (tiles.length === 0) return null;
  return (
    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
      <div className="flex items-center gap-1.5 mb-2">
        <svg className="w-3.5 h-3.5 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
          {t('driver.info.title')}
        </h4>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="rounded-lg border border-gray-100 bg-gray-50/60 dark:border-gray-800 dark:bg-gray-800/50 px-2.5 py-1.5"
          >
            <p className="text-[10px] font-medium uppercase tracking-wider text-gray-400 dark:text-gray-500">
              {tile.label}
            </p>
            <p className="text-[12px] font-semibold text-gray-800 dark:text-gray-100 leading-snug">
              {tile.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default OrderInfoSection;
