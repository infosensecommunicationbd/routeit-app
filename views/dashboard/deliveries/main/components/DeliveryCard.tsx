import React from 'react';
import type { Delivery } from '../../../../../data/mockDashboardData';
import ProfileAvatar from '../../../../../components/common/ProfileAvatar';
import DriverRating from '../../../../../components/common/DriverRating';
import ContactLine from '../../../../../components/common/ContactLine';
import OrderAge from '../../../../../components/common/OrderAge';
import DeliveryDetailPanel from '../../components/DeliveryDetailPanel';
import { getStatusBadge, getStatusDot, formatTime, formatScheduledLabel, hasLiveEta, createdStampLabel } from '../helpers';
import { orderStatusLabel } from '../../../../../services/orderStatus';
import { formatRouteDistance, formatRouteDuration } from '../../../../../utils/formatRouteSummary';
import type { BoardDelivery, DeliveryCustomerKey } from '../types';

/** Header time chip: real values only — delivered time, the scheduled slot,
 *  or the live route ETA. Null (chip hidden) when none is known; the old
 *  fabricated `created + 30 min` "ETA" is gone. */
const headerTimeLabel = (d: Delivery): string | null => {
  if (d.status === 'delivered') return `Delivered ${formatTime(d.dropoff.estimatedTime)}`;
  // Ended off-track — no arrival to promise, for either negative outcome.
  if (d.status === 'failed' || d.status === 'cancelled') return null;
  if (d.scheduledAt) return formatScheduledLabel(d.scheduledAt);
  if (hasLiveEta(d) && d.duration > 0) return `ETA ${formatRouteDuration(d.duration)}`;
  // Not in progress today: show when it was created instead of a countdown.
  return hasLiveEta(d) ? null : createdStampLabel(d);
};

interface DeliveryCardProps {
  delivery: Delivery;
  customerContact?: DeliveryCustomerKey | null;
  isSelected: boolean;
  onCardClick: (d: Delivery) => void;
  onStatusChange: (d: Delivery, s: Delivery['status']) => void;
  onAssign: (d: Delivery) => void;
  onCloseDetail: () => void;
}

const DeliveryCard: React.FC<DeliveryCardProps> = ({
  delivery: d,
  customerContact,
  isSelected,
  onCardClick,
  onStatusChange,
  onAssign,
  onCloseDetail,
}) => {
  return (
    <div
      key={d.id}
      data-delivery-card-id={d.id}
      className={`relative transition-all duration-200 border rounded-xl overflow-visible ${
      isSelected
        ? 'border-[#2548AB]/30 ring-1 ring-[#2548AB]/20 shadow-sm dark:border-[#93b4ff]/40 dark:ring-[#93b4ff]/20'
        : 'border-gray-200 hover:border-gray-300 hover:shadow-sm dark:border-slate-700 dark:hover:border-slate-600'
    }`}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => onCardClick(d)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onCardClick(d); } }}
        className={`w-full text-left p-3 transition-all duration-200 rounded-xl cursor-pointer ${
          isSelected ? 'bg-[#2548AB]/4 dark:bg-[#93b4ff]/10' : 'bg-white dark:bg-slate-800/40'
        }`}
      >
        {/* Top row: Order ID + Status + Quick actions + Chevron */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-bold text-gray-800 dark:text-gray-100">{d.orderId.startsWith('#') ? d.orderId : `#${d.orderId}`}</span>
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadge(d.status)}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${getStatusDot(d.status)}`} />
              {orderStatusLabel(d.status)}
            </span>
            {/* How long this delivery has been open — an ETA says when it
                should land, not how long it has already been waiting. */}
            <OrderAge
              createdAt={d.createdAt}
              endedAt={d.status === 'delivered' ? d.dropoff.estimatedTime : null}
              status={d.status}
            />
          </div>
          <div className="flex items-center gap-2">
            <svg className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ${isSelected ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>

        {/* Driver row — render only when a driver is actually
            assigned. Avoids the empty blue avatar placeholder
            on pending orders. */}
        {d.driver ? (
          <div className="mb-2.5">
            <div className="flex items-center gap-2">
              <ProfileAvatar name={d.driver.name} avatar={d.driver.avatar} size="xs" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="text-[12px] font-semibold text-gray-700 dark:text-gray-200 truncate">{d.driver.name}</p>
                  {d.driver.rating != null && d.driver.rating > 0 && <DriverRating rating={d.driver.rating} className="shrink-0" />}
                </div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{d.driver.vehicle}</p>
              </div>
              {/* ETA sits by the driver when collapsed; the km drops to the
                  route rows below. Both hide when expanded — the map's Route
                  summary already carries the selected delivery's ETA/km. */}
              {!isSelected && headerTimeLabel(d) && <span className="text-[12px] text-gray-500 dark:text-gray-400 font-medium shrink-0">{headerTimeLabel(d)}</span>}
            </div>
            {/* Driver phone/email — only in the expanded card so the collapsed
                list row stays compact. Shown here once, at the top, instead of
                repeating the driver in the detail panel's contact section. */}
            {isSelected && (d.driver.phone || d.driver.email) && (
              <div className="mt-1.5 ml-7 space-y-1">
                {d.driver.phone && <ContactLine kind="phone" value={d.driver.phone} />}
                {d.driver.email && <ContactLine kind="email" value={d.driver.email} />}
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between mb-2.5 text-[12px] text-gray-500 dark:text-gray-400 italic">
            <span>Awaiting driver</span>
            {!isSelected && headerTimeLabel(d) && <span className="text-gray-500 dark:text-gray-400 not-italic font-medium">{headerTimeLabel(d)}</span>}
          </div>
        )}

        {/* Route: Pickup → Dropoff (hidden when expanded). The km rides on the
            right here — a little below the ETA (which sits by the driver) —
            vertically centred against the two address rows. */}
        {!isSelected && (
          <div className="flex items-center gap-2">
            <div className="relative pl-4 flex-1 min-w-0">
              <div className="absolute left-1.25 top-1.25 bottom-1.25 w-px border-l border-dashed border-gray-300" />
              <div className="flex items-start gap-1.5 mb-1.5">
                <div className="absolute left-[1.5px] top-1 w-1.75 h-1.75 rounded-full bg-emerald-500 border-2 border-white shadow-sm z-10" />
                <p className="text-[12px] text-gray-600 dark:text-gray-300 truncate leading-tight">{d.pickup.address}</p>
              </div>
              <div className="flex items-start gap-1.5">
                <div className="absolute left-[1.5px] bottom-px w-1.75 h-1.75 rounded-full bg-rose-500 border-2 border-white shadow-sm z-10" />
                <p className="text-[12px] text-gray-600 dark:text-gray-300 truncate leading-tight">{d.dropoff.address}</p>
              </div>
            </div>
            {d.distance > 0 && <span className="shrink-0 text-[12px] text-gray-600 dark:text-gray-300 font-semibold">{formatRouteDistance(d.distance, (d as BoardDelivery).distanceApproximate)}</span>}
          </div>
        )}
      </div>
      {/* Inline detail panel — expands below */}
      {isSelected && (
        <DeliveryDetailPanel
          delivery={d}
          customerContact={customerContact}
          onClose={onCloseDetail}
          onStatusChange={onStatusChange}
          onReassign={onAssign}
          formatTime={formatTime}
          inline
        />
      )}
    </div>
  );
};

export default DeliveryCard;
