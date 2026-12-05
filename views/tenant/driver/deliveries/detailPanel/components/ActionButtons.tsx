import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import type { Delivery } from '../../../../../../data/mockDashboardData';
import { openNavigation, openFullRouteInGoogleMaps } from '../helpers';

interface ActionButtonsProps {
  delivery: Delivery;
  isDone: boolean;
  /** Terminal-negative outcome (failed OR cancelled) — both close out the
   *  action row; neither can be advanced or re-failed. */
  isEnded: boolean;
  nextStop: { label: string; lat: number; lng: number };
  onStatusChange: (delivery: Delivery, newStatus: Delivery['status']) => void;
  onReportIssue: (delivery: Delivery) => void;
  /** Open the driver's cancel modal. Only wired when the parent
   *  exposes a handler - the button hides otherwise (mock/legacy
   *  surfaces that don't have the API hook). */
  onCancelOrder?: (delivery: Delivery) => void;
  /** Focus the in-app map on the next stop. When supplied, the "Navigate to
   *  {stop}" button focuses the right-side map instead of opening an external
   *  maps tab (turn-by-turn stays available via the card-header maps icon). */
  onNavigateNextStop?: () => void;
}

const ActionButtons: React.FC<ActionButtonsProps> = ({
  delivery,
  isDone,
  isEnded,
  nextStop,
  onStatusChange,
  onReportIssue,
  onCancelOrder,
  onNavigateNextStop,
}) => {
  const { t } = useTranslator();
  return (
    <div className="px-4 py-3 space-y-2">
      {!isDone && !isEnded && (
        <div className="flex gap-2">
          <button
            onClick={() => (onNavigateNextStop ? onNavigateNextStop() : openNavigation(nextStop.lat, nextStop.lng))}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 text-[12px] font-semibold rounded-lg bg-[#2548AB] text-white hover:bg-[#1e3d8f] transition-colors"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            {t(nextStop.label === 'pickup' ? 'driver.actions.navigateToPickup' : 'driver.actions.navigateToDropoff')}
          </button>
          {delivery.status === 'assigned' && (
            <button
              onClick={() => onStatusChange(delivery, 'picked_up')}
              className="flex-1 py-2 text-[12px] font-semibold rounded-lg border border-[#2548AB] text-[#2548AB] hover:bg-[#2548AB]/5 transition-colors"
            >
              {t('driver.actions.markPickedUp')}
            </button>
          )}
          {delivery.status === 'picked_up' && (
            <button
              onClick={() => onStatusChange(delivery, 'in_transit')}
              className="flex-1 py-2 text-[12px] font-semibold rounded-lg border border-[#2548AB] text-[#2548AB] hover:bg-[#2548AB]/5 transition-colors"
            >
              {t('driver.actions.markOnTheWay')}
            </button>
          )}
          {delivery.status === 'in_transit' && (
            <button
              onClick={() => onStatusChange(delivery, 'delivered')}
              className="flex-1 py-2 text-[12px] font-semibold rounded-lg border border-emerald-600 text-emerald-700 hover:bg-emerald-50 transition-colors"
            >
              {t('driver.action.complete')}
            </button>
          )}
        </div>
      )}

      {/* Open full route in Google Maps */}
      <button
        type="button"
        onClick={() => openFullRouteInGoogleMaps(delivery)}
        className="flex w-full items-center justify-center gap-2 py-2 text-[12px] font-semibold rounded-lg border border-gray-200 bg-white text-gray-600 hover:border-[#2548AB]/40 hover:bg-[#2548AB]/5 hover:text-[#2548AB] transition-colors"
      >
        <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
        </svg>
        {t('driver.deliveries.openFullRoute')}
        <svg className="w-3 h-3 shrink-0 opacity-50" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
        </svg>
      </button>

      <div className="flex items-center gap-3">
        <button
          onClick={() => onReportIssue(delivery)}
          className="flex items-center gap-1.5 text-[11px] text-gray-500 font-medium hover:text-rose-600 transition-colors"
        >
          {/* Same chat-bubble support glyph as the sidebar Support nav and
              the merchant / customer order-detail headers. */}
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8M8 14h5m-9 6l3.11-3.11a2 2 0 011.414-.586H19a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2h.586a2 2 0 011.414.586L10 20z" />
          </svg>
          {t('driver.home.reportIssue')}
        </button>
        {!isDone && !isEnded && delivery.status !== 'assigned' && (
          <button
            onClick={() => onStatusChange(delivery, 'failed')}
            className="flex items-center gap-1.5 text-[11px] text-gray-500 font-medium hover:text-rose-600 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
            {t('driver.fail.confirm')}
          </button>
        )}
        {/* Cancel-after-accept lives in the same secondary action row.
            Backend only allows it while status === 'assigned' (driver
            hasn't picked the parcel up yet); we hide it past that
            point so a driver mid-route can't trigger a 422. */}
        {delivery.status === 'assigned' && onCancelOrder && (
          <button
            onClick={() => onCancelOrder(delivery)}
            className="flex items-center gap-1.5 text-[11px] text-gray-500 font-medium hover:text-rose-600 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 1 0 5.636 5.636 9 9 0 0 0 18.364 18.364z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l6 6m0-6-6 6" />
            </svg>
            {t('driver.actions.cancelOrder')}
          </button>
        )}
      </div>
    </div>
  );
};

export default ActionButtons;
