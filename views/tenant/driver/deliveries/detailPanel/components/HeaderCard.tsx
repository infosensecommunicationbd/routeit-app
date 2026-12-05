import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import type { DriverPanelOrder } from '../types';
import { PRIORITY_PILL } from '../constants';

interface HeaderCardProps {
  orderData: DriverPanelOrder | null;
}

const HeaderCard: React.FC<HeaderCardProps> = ({ orderData }) => {
  const { t } = useTranslator();
  if (!orderData?.orderNumber) return null;
  // Priority pill - only render for high/urgent so a normal-priority order
  // doesn't clutter the panel header. Pulled off the driver-side order
  // payload (DriverOrder.priority) and falls back to the merchant mock
  // shape when the panel is consumed there.
  const priorityKey = orderData?.priority === 'urgent'
    ? 'urgent'
    : orderData?.priority === 'high'
      ? 'high'
      : null;
  const priorityPill = priorityKey ? PRIORITY_PILL[priorityKey] : null;

  return (
    <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-gray-100 dark:border-gray-800">
      <p className="text-[12px] font-semibold text-gray-800 dark:text-white truncate">{orderData.orderNumber}</p>
      {priorityPill && (
        <span className={`inline-flex items-center rounded-full px-2 py-[2px] text-[10px] font-semibold ${priorityPill.className}`}>
          {t(`driver.priority.${priorityKey}`)}
        </span>
      )}
    </div>
  );
};

export default HeaderCard;
