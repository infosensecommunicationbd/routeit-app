import React from 'react';
import type { Delivery } from '../../../../../../data/mockDashboardData';
import type { DriverOrder } from '../../../../../../services/driverApp';
import { driverOrderToPanelOrder } from '../helpers';
import DeliveryCard from './DeliveryCard';
import { useTranslator } from '../../../../../../services/i18n';

interface DeliveryListProps {
  deliveriesLoading: boolean;
  hasAnyDeliveries: boolean;
  cardDeliveries: Delivery[];
  selectedDelivery: Delivery | null;
  driverOrdersById: Record<string, DriverOrder>;
  onCardClick: (delivery: Delivery) => void;
  onClose: () => void;
  onStatusChange: (delivery: Delivery, newStatus: Delivery['status']) => void;
  onReportIssue: (delivery: Delivery) => void;
  onCancelOrder?: (delivery: Delivery) => void;
  onNavigateNextStop?: () => void;
  /** Set when the last load failed and there is nothing to show. */
  liveError?: string | null;
  onRetry?: () => void;
}

const DeliveryList: React.FC<DeliveryListProps> = ({
  liveError,
  onRetry,
  deliveriesLoading,
  hasAnyDeliveries,
  cardDeliveries,
  selectedDelivery,
  driverOrdersById,
  onCardClick,
  onClose,
  onStatusChange,
  onReportIssue,
  onCancelOrder,
  onNavigateNextStop,
}) => {
  const { t } = useTranslator();
  return (
    <div className="flex-1 overflow-y-auto">
      {/* Phone only: a selected delivery opens on its own, full width, with a
          way back to the list. (From `md` up the list and map sit side by side
          and the card just expands in place.) */}
      {selectedDelivery && (
        <button
          type="button"
          onClick={onClose}
          className="flex w-full items-center gap-1.5 border-b border-gray-100 px-3 py-2.5 text-left text-[12px] font-semibold text-[#2548AB] md:hidden"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          {t('driver.deliveries.backToList')}
        </button>
      )}
      {liveError && !hasAnyDeliveries ? (
        <div role="alert" className="flex flex-col items-center justify-center h-full gap-2 px-6 py-12 text-center">
          <p className="text-[13px] font-semibold text-gray-800">{t('driver.deliveries.loadFailed')}</p>
          <p className="text-[12px] text-gray-500">{liveError}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-lg bg-[#2548AB] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1e3d8f]"
            >
              {t('driver.deliveries.tryAgain')}
            </button>
          )}
        </div>
      ) : deliveriesLoading && !hasAnyDeliveries ? (
        <div className="flex flex-col items-center justify-center h-full py-12 text-gray-400">
          <svg className="w-6 h-6 mb-2 animate-spin text-[#2548AB]" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
            <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
          </svg>
          <p className="text-[12px] font-medium">{t('driver.delivery.loading')}</p>
        </div>
      ) : cardDeliveries.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-full py-12 text-gray-400">
          <svg className="w-10 h-10 mb-2" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.125-.504 1.125-1.125v-3.026a2.999 2.999 0 00-.879-2.121l-2.007-2.008a2.999 2.999 0 00-2.12-.879H14.25M2.25 6h9" />
          </svg>
          <p className="text-[12px] font-medium">{t('driver.deliveries.noneFound')}</p>
        </div>
      ) : (
        <div className="p-2 space-y-2">
          {cardDeliveries.map(d => {
            const isSelected = selectedDelivery?.id === d.id;
            const driverOrder = driverOrdersById[d.id];
            const order = driverOrder ? driverOrderToPanelOrder(driverOrder, d.id) : undefined;
            return (
              <DeliveryCard
                key={d.id}
                delivery={d}
                order={order}
                isSelected={isSelected}
                hideOnPhone={selectedDelivery != null && !isSelected}
                onCardClick={onCardClick}
                onClose={onClose}
                onStatusChange={onStatusChange}
                onReportIssue={onReportIssue}
                onCancelOrder={onCancelOrder}
                onNavigateNextStop={onNavigateNextStop}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DeliveryList;
