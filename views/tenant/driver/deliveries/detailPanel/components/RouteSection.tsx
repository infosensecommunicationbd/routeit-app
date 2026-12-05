import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import type { Delivery } from '../../../../../../data/mockDashboardData';

interface RouteSectionProps {
  delivery: Delivery;
  isDone: boolean;
  formatTime: (date: Date) => string;
}

const RouteSection: React.FC<RouteSectionProps> = ({ delivery, isDone, formatTime }) => {
  const { t } = useTranslator();
  return (
    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
      <div className="flex gap-3">
        <div className="flex flex-col items-center pt-1">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-100" />
          <div className="w-px flex-1 bg-gray-200 dark:bg-gray-700 my-1" />
          <div className={`w-2.5 h-2.5 rounded-full ring-2 ${isDone ? 'bg-emerald-500 ring-emerald-100' : 'bg-rose-500 ring-rose-100'}`} />
        </div>
        <div className="flex-1 space-y-3">
          <div>
            <p className="text-[12px] font-semibold text-gray-800 dark:text-white leading-tight">{delivery.pickup.address}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">{t('driver.route.pickupAt', { time: formatTime(delivery.pickup.time) })}</p>
            {/* Pickup "Notes for driver" — loading bay, handoff, store note. */}
            {delivery.pickup.notes && (
              <p className="mt-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] leading-snug text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
                {delivery.pickup.notes}
              </p>
            )}
          </div>
          <div>
            <p className="text-[12px] font-semibold text-gray-800 dark:text-white leading-tight">{delivery.dropoff.address}</p>
            {/* Real times only: the delivered instant, or the live
                route-derived arrival. Hidden while the route is unresolved —
                never a fabricated time. */}
            {isDone ? (
              <p className="text-[11px] text-gray-400 mt-0.5">{t('driver.pod.deliveredAt', { time: formatTime(delivery.dropoff.estimatedTime) })}</p>
            ) : delivery.duration > 0 ? (
              <p className="text-[11px] text-gray-400 mt-0.5">{t('driver.route.eta', { time: formatTime(delivery.dropoff.estimatedTime) })}</p>
            ) : null}
            {/* Dropoff "Notes for driver" — gate code, unit, leave-at-door. */}
            {delivery.dropoff.notes && (
              <p className="mt-1 rounded-md bg-rose-50 px-2 py-1 text-[11px] leading-snug text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
                {delivery.dropoff.notes}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default RouteSection;
