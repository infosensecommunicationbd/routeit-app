import React from 'react';
import type { Delivery } from '../../../../../../data/mockDashboardData';
import { useTranslator } from '../../../../../../services/i18n';
import { formatLegDistance, formatLegDuration } from '../constants';

interface RouteSummaryProps {
  selectedDelivery: Delivery | null;
  driverLeg: { distanceKm: number; durationMin: number };
  deliveryLeg: { distanceKm: number; durationMin: number };
}

// Floating top-left "Route summary" - same card the merchant Live
// Tracking shows. Per-leg distance + ETA so the driver knows exactly
// how far the next anchor is.
const RouteSummary: React.FC<RouteSummaryProps> = ({ selectedDelivery, driverLeg, deliveryLeg }) => {
  const { t } = useTranslator();
  if (!selectedDelivery) return null;
  // Gate on `distanceKm > 0` rather than geometry length so the
  // summary stays populated through the OSRM loading window -
  // useRoute withholds geometry until the road-snapped path lands.
  const driverLegActive = driverLeg.distanceKm > 0;
  const deliveryLegActive = deliveryLeg.distanceKm > 0;
  if (!driverLegActive && !deliveryLegActive) return null;
  const status = selectedDelivery.status;
  const leg2BlueActive = status === 'picked_up' || status === 'in_transit';
  return (
    <div data-no-sentence-case="true" className="rounded-xl border border-gray-200 bg-white/95 px-3.5 py-2.5 shadow-md backdrop-blur min-w-[220px]">
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-gray-500">{t('driver.deliveries.routeSummary')}</p>
      <div className="space-y-1.5">
        {driverLegActive && (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {/* Cyan to match the gradient destination of the
                  driver→pickup leg DeliveryMap paints - same dot
                  colour the Add-Order wizard and Deliveries page
                  use for this leg, so the visual language is
                  consistent across surfaces. */}
              <span className="h-2 w-2 rounded-full bg-[#0EA5E9]" />
              <span className="text-[12px] font-medium text-gray-900">{t('driver.deliveries.legYouPickup')}</span>
            </div>
            <div className="text-[11px] font-semibold tabular-nums text-gray-700">
              {formatLegDistance(driverLeg.distanceKm)} · {formatLegDuration(driverLeg.durationMin)}
            </div>
          </div>
        )}
        {deliveryLegActive && (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {/* Solo active (post-pickup) leg uses the same bright
                  cyan dot Add Order does; pre-pickup it stays muted
                  slate so the active driver leg pops. */}
              <span className={`h-2 w-2 rounded-full ${leg2BlueActive ? 'bg-[#06B6D4]' : 'bg-[#94A3B8]'}`} />
              {/* Post-pickup the leg originates from the driver's live position
                  (see useMapData deliveryLegPts), so it reads "You → Customer";
                  pre-pickup it previews the planned Pickup → Customer leg. */}
              <span className="text-[12px] font-medium text-gray-900">{leg2BlueActive ? t('driver.deliveries.legYouCustomer') : t('driver.deliveries.legPickupCustomer')}</span>
            </div>
            <div className="text-[11px] font-semibold tabular-nums text-gray-700">
              {formatLegDistance(deliveryLeg.distanceKm)} · {formatLegDuration(deliveryLeg.durationMin)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RouteSummary;
