import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import type { DriverPanelOrder } from '../types';
import { formatMoney } from '../../../../../../utils/money';

interface ItemsSectionProps {
  orderData: DriverPanelOrder | null;
}

// Item manifest - the same line items the merchant entered at creation and
// the customer sees on the receipt (name, quantity × unit price, line total),
// so the driver can verify the parcel contents at pickup. Driver payloads
// carry no subtotal/fee/discount lines - only the order total closes the
// list. Hidden entirely on legacy payloads without items.
const ItemsSection: React.FC<ItemsSectionProps> = ({ orderData }) => {
  const { t } = useTranslator();
  const items = orderData?.items ?? [];
  if (!orderData || items.length === 0) return null;
  const currency = orderData.currency ?? undefined;
  const total = Number(orderData.total) || 0;
  return (
    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
      <div className="flex items-center gap-1.5 mb-2">
        <svg className="w-3.5 h-3.5 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
          {t('driver.items.title')}
        </h4>
        <span className="text-[11px] text-gray-400 dark:text-gray-500">
          {t(items.length === 1 ? 'driver.items.count.one' : 'driver.items.count.other', { count: items.length })}
        </span>
      </div>
      <ul className="space-y-1.5">
        {items.map((item, idx) => {
          const qty = Number(item.quantity) || 1;
          const price = Number(item.price) || 0;
          return (
            <li key={`${item.name}-${idx}`} className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-gray-800 dark:text-gray-100 truncate">
                  {item.name || t('driver.items.item')}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-tight">
                  {t('driver.items.qty', { qty, price: formatMoney(price, currency) })}
                </p>
              </div>
              <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-200 tabular-nums shrink-0">
                {formatMoney(price * qty, currency)}
              </span>
            </li>
          );
        })}
      </ul>
      {total > 0 && (
        <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
            {t('driver.items.total')}
          </span>
          <span className="text-[12px] font-bold text-gray-900 dark:text-gray-50 tabular-nums">
            {formatMoney(total, currency)}
          </span>
        </div>
      )}
    </div>
  );
};

export default ItemsSection;
