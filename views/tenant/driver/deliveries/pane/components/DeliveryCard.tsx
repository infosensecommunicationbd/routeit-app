import React from 'react';
import type { Delivery } from '../../../../../../data/mockDashboardData';
import type { DriverPanelOrder } from '../../detailPanel/types';
import ProfileAvatar from '../../../../../../components/common/ProfileAvatar';
import CustomerRating from '../../../../../../components/common/CustomerRating';
import DriverDeliveryDetailPanel from '../../components/DriverDeliveryDetailPanel';
import OrderAge from '../../../../../../components/common/OrderAge';
import { useTranslator } from '../../../../../../services/i18n';
import { getStatusBadge, getStatusDot, formatTime, openInMaps, openFullRoute } from '../helpers';
import { driverStatusLabel } from '../../statusLabels';
import { formatRouteDistance, formatRouteDuration } from '../../../../../../utils/formatRouteSummary';
import { formatMoney } from '../../../../../../utils/money';

/** Header time chip: real values only — the delivered instant for ended
 *  runs, the live route ETA for active ones, nothing when unknown. The old
 *  fabricated `now + 30 min` chip (which slid forward every refetch) is gone. */
const headerTimeLabel = (d: Delivery, t: (key: string, params?: Record<string, string | number>) => string): string | null => {
  if (d.status === 'delivered') return t('driver.deliveries.deliveredAt', { time: formatTime(d.dropoff.estimatedTime) });
  // Both terminal-negative outcomes: there is no arrival left to promise.
  if (d.status === 'failed' || d.status === 'cancelled') return null;
  if (d.duration > 0) return t('driver.deliveries.etaIn', { duration: formatRouteDuration(d.duration) });
  return null;
};

interface DeliveryCardProps {
  delivery: Delivery;
  /** Panel-shaped order (carries the ISO lifecycle stamps the age chip reads).
   *  Plain mock `Order` rows still satisfy it — the extras are optional. */
  order: DriverPanelOrder | undefined;
  isSelected: boolean;
  /** Phone only: another delivery is open, so this card steps out of the way. */
  hideOnPhone?: boolean;
  onCardClick: (delivery: Delivery) => void;
  onClose: () => void;
  onStatusChange: (delivery: Delivery, newStatus: Delivery['status']) => void;
  onReportIssue: (delivery: Delivery) => void;
  onCancelOrder?: (delivery: Delivery) => void;
  /** Focus the in-app map on the next stop (pickup pre-pickup, dropoff after). */
  onNavigateNextStop?: () => void;
}

const DeliveryCard: React.FC<DeliveryCardProps> = ({
  delivery: d,
  order,
  isSelected,
  hideOnPhone = false,
  onCardClick,
  onClose,
  onStatusChange,
  onReportIssue,
  onCancelOrder,
  onNavigateNextStop,
}) => {
  const { t } = useTranslator();
  const customer = order?.customer;
  const hasNavCoords = !!(d.pickup?.lat && d.pickup?.lng && d.dropoff?.lat && d.dropoff?.lng);
  // Cash to collect at the door — the same "COD $X" chip the merchant Orders
  // list wears, so a cash run is obvious before the card is even opened.
  // Reads the merchant's COD figure first (it can differ from the total).
  const codAmount = order?.paymentMethod === 'cash'
    ? (order.cod_amount != null && order.cod_amount > 0 ? order.cod_amount : Number(order.total) || 0)
    : 0;
  return (
    <div className={`relative transition-all duration-200 border rounded-xl overflow-hidden ${hideOnPhone ? 'hidden md:block' : ''} ${
      isSelected
        ? 'border-[#2548AB]/30 ring-1 ring-[#2548AB]/20 shadow'
        : 'border-gray-200 shadow-sm hover:border-gray-300 hover:shadow'
    }`}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => onCardClick(d)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onCardClick(d); } }}
        className={`block w-full cursor-pointer text-left p-3 transition-all duration-200 ${
          isSelected ? 'bg-[#2548AB]/4' : 'bg-white'
        }`}
      >
        {/* Top row: Order ID + Status (left) · ETA + maps + chevron (right) */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="whitespace-nowrap text-[12px] font-bold text-gray-800">{d.orderId.startsWith('#') ? d.orderId : `#${d.orderId}`}</span>
            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadge(d.status)}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${getStatusDot(d.status)}`} />
              {driverStatusLabel(d.status)}
            </span>
            {/* How long this run has been open — an ETA alone doesn't say
                whether the job has been sitting for ten minutes or five hours. */}
            <OrderAge createdAt={order?.created_at} endedAt={order?.delivered_at} status={d.status} />
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {headerTimeLabel(d, t) && (
              <span className="text-[10px] text-gray-400 font-medium whitespace-nowrap">
                {headerTimeLabel(d, t)}
              </span>
            )}
            {hasNavCoords && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openFullRoute(d);
                }}
                aria-label={t('driver.deliveries.openFullRoute')}
                title={t('driver.deliveries.openFullRoute')}
                className="inline-flex h-5 w-5 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 hover:text-[#2548AB]"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                </svg>
              </button>
            )}
            <svg className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ${isSelected ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>

        {/* Customer row */}
        {customer && (
          <div className="flex items-center gap-2 mb-2.5">
            <ProfileAvatar name={customer.name} avatar={customer.avatar} size="xs" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="text-[11px] font-semibold text-gray-700 truncate">{customer.name}</p>
                {/* Reputation chip — the same one the merchant Orders list shows
                    beside every customer, so the driver reads it before opening. */}
                {order?.customer_rating != null && (
                  order.customer_rating > 0
                    ? <CustomerRating rating={order.customer_rating} className="shrink-0" />
                    // An unrated customer is "—", not a 0.0 that reads as a bad score.
                    : <span className="shrink-0 text-[11px] text-gray-400" title={t('driver.deliveries.notRated')}>—</span>
                )}
              </div>
              {customer.phone && (
                <p className="text-[10px] text-gray-400 truncate">{customer.phone}</p>
              )}
            </div>
            {/* The open card's payment callout already says "Collect … cash",
                so the chip only shows while the card is collapsed. */}
            {codAmount > 0 && !isSelected && (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 shrink-0">
                {t('driver.deliveries.cod', { amount: formatMoney(codAmount, order?.currency ?? undefined) })}
              </span>
            )}
            {/* Shared formatter renders '–' while the route is unresolved —
                never a literal "0 km". */}
            <span className="text-[10px] text-gray-400 font-medium shrink-0">{formatRouteDistance(d.distance, d.distanceApproximate)}</span>
          </div>
        )}

        {/* Route preview (hidden when expanded) */}
        {!isSelected && (
          <div className="relative pl-4">
            <div className="absolute left-1.25 top-1.25 bottom-1.25 w-px border-l border-dashed border-gray-300" />
            <div className="flex items-start gap-1.5 mb-1.5">
              <div className="absolute left-[1.5px] top-1 w-1.75 h-1.75 rounded-full bg-emerald-500 border-2 border-white shadow-sm z-10" />
              <p className="text-[10px] text-gray-500 truncate leading-tight">{d.pickup.address}</p>
            </div>
            <div className="flex items-start gap-1.5">
              <div className="absolute left-[1.5px] bottom-px w-1.75 h-1.75 rounded-full bg-rose-500 border-2 border-white shadow-sm z-10" />
              <p className="text-[10px] text-gray-500 truncate leading-tight">{d.dropoff.address}</p>
            </div>
          </div>
        )}
      </div>
      {isSelected && (
        <DriverDeliveryDetailPanel
          delivery={d}
          order={order ?? null}
          onClose={onClose}
          onStatusChange={onStatusChange}
          onReportIssue={onReportIssue}
          onCancelOrder={onCancelOrder}
          onNavigateNextStop={onNavigateNextStop}
          formatTime={formatTime}
        />
      )}
    </div>
  );
};

export default DeliveryCard;
