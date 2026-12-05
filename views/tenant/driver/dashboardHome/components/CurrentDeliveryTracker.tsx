import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslator } from '../../../../../services/i18n';
import { Card, CardHeader } from '../shared/Card';
import { Chip } from '../shared/Chip';
import { IconTile } from '../shared/IconTile';
import { currency } from '../shared/format';
import { PhoneIcon, RouteIcon, PackageIcon, UsersIcon } from '../shared/icons';
import StatusProgress from '../../deliveries/detailPanel/components/StatusProgress';
import { driverStatusLabel } from '../../deliveries/statusLabels';
import { STATUS_ORDER } from '../../deliveries/detailPanel/constants';
import type { DriverOrder } from '../../../../../services/driverApp';
import { driverOrderToRouteEtaOrder } from '../../deliveries/pane/helpers';
import { useOwnDriverPosition } from '../../hooks/useOwnDriverPosition';
import { useOrderRouteEta, type RouteEtaDriver } from '../../../../../utils/useOrderRouteEta';
import { formatRouteDistance, formatRouteDuration } from '../../../../../utils/formatRouteSummary';

interface Props {
  order: DriverOrder | null;
}

const Stat: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="rounded-xl border border-gray-100 bg-gray-50/60 px-3 py-2.5">
    <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">{label}</p>
    <p className="mt-0.5 text-sm font-bold tabular-nums text-gray-900">{value}</p>
  </div>
);

export const CurrentDeliveryTracker: React.FC<Props> = ({ order }) => {
  const { t } = useTranslator();
  // Real distance + ETA from the SAME shared hook AND the same synthetic
  // 'self' driver input the deliveries pane uses — live GPS (rounded to
  // ~110 m so jitter doesn't re-fetch) with home-address fallback — so the
  // home card and the pane can never show different numbers for the same
  // delivery (an in_transit order plans the driver→dropoff remaining leg
  // on both). Must be called before the early return (rules of hooks).
  const own = useOwnDriverPosition();
  const routeOrders = useMemo(() => (order ? [driverOrderToRouteEtaOrder(order)] : []), [order]);
  const selfDriver = useMemo<RouteEtaDriver[]>(() => [{
    id: 'self',
    currentLat: own.position ? Math.round(own.position.lat * 1000) / 1000 : null,
    currentLng: own.position ? Math.round(own.position.lng * 1000) / 1000 : null,
    defaultLat: null,
    defaultLng: null,
  }], [own.position ? Math.round(own.position.lat * 1000) : null, own.position ? Math.round(own.position.lng * 1000) : null]);
  const routeInfo = useOrderRouteEta(routeOrders, selfDriver);
  const info = order ? routeInfo[`api-${order.id}`] : null;

  if (!order) {
    return (
      <Card className="flex h-full flex-col p-5 lg:col-span-2">
        <CardHeader title={t('driver.home.currentDelivery')} />
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <IconTile color="emerald" className="h-12 w-12"><PackageIcon className="h-6 w-6" /></IconTile>
          <p className="mt-3 text-sm font-semibold text-gray-900">{t('driver.home.noActive')}</p>
          <p className="mt-1 text-[12px] text-gray-500">{t('driver.home.noActiveHint')}</p>
          <Link to="/driver/dashboard/deliveries" className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]">
            {t('driver.home.openDeliveries')}
          </Link>
        </div>
      </Card>
    );
  }

  // pickup_address is the warehouse/merchant origin; `stops` are the customer
  // dropoffs, so stops[0] would mislabel the first dropoff as the pickup.
  const pickup = order.pickup_address || t('driver.home.pickupLocation');
  const dropoff = order.stops?.[order.stops.length - 1]?.address || order.customer?.address || t('driver.home.destination');
  // Terminal-negative outcomes are distinct: this card used to read "Failed"
  // for a status of 'cancelled' (and never recognised a real 'failed' one).
  const endedStatus =
    order.status === 'failed' || order.status === 'cancelled' ? order.status : null;
  const stepIndex = Math.max(0, STATUS_ORDER.indexOf(order.status as never));
  const phone = order.customer?.phone;

  // Distance + ETA come from the shared hook above (road-snapped, falling
  // back to the shared haversine estimate) so this card agrees with every
  // other surface. '-' until the route resolves, never a fabricated number.
  const distanceLabel = info && info.distance > 0 ? formatRouteDistance(info.distance, info.approximate) : '-';
  const etaLabel = info && info.eta > 0 ? formatRouteDuration(info.eta) : '-';

  return (
    <Card className="flex h-full flex-col overflow-hidden lg:col-span-2">
      <div className="flex items-start justify-between gap-3 p-5 pb-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-gray-900">{t('driver.home.currentDelivery')}</h3>
          <p className="mt-0.5 text-[11px] text-gray-500">{t('driver.home.orderNumber', { number: order.order_number })}</p>
        </div>
        {/* The order's real stage — the same word the stepper below lands on.
            A fixed "In progress" sat above a stepper reading "Assigned". */}
        <Chip tone={endedStatus ? 'rose' : 'blue'}>{driverStatusLabel(order.status)}</Chip>
      </div>

      <div className="grid gap-3 px-5 sm:grid-cols-2">
        <div className="flex items-start gap-2.5">
          <IconTile color="orange" className="h-9 w-9"><PackageIcon className="h-4 w-4" /></IconTile>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">{t('driver.delivery.pickup')}</p>
            <p className="truncate text-[13px] font-semibold text-gray-900">{pickup}</p>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <IconTile color="blue" className="h-9 w-9"><UsersIcon className="h-4 w-4" /></IconTile>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">{t('driver.delivery.customer')}</p>
            <p className="truncate text-[13px] font-semibold text-gray-900">{order.customer?.name || t('driver.delivery.customer')}</p>
            <p className="truncate text-[11px] text-gray-500">{dropoff}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 px-5 py-4">
        <Stat label={t('driver.delivery.distance')} value={distanceLabel} />
        <Stat label={t('driver.delivery.eta')} value={etaLabel} />
        <Stat label={t('driver.home.orderValue')} value={currency(order.total)} />
      </div>

      <StatusProgress endedStatus={endedStatus} currentStepIndex={stepIndex} />

      <div className="grid grid-cols-2 gap-2.5 p-5 pt-4">
        <a
          href={phone ? `tel:${phone}` : undefined}
          aria-disabled={!phone}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-4 py-2 text-[12px] font-semibold text-gray-700 transition-colors hover:bg-gray-50 ${phone ? '' : 'pointer-events-none opacity-50'}`}
        >
          <PhoneIcon className="h-3.5 w-3.5" /> {t('driver.home.callCustomer')}
        </a>
        {/* Straight to THIS delivery — the Deliveries page selects the order
            named in `orderId` — rather than the list the driver then has to
            find it in. */}
        <Link
          to={`/driver/dashboard/deliveries?orderId=${encodeURIComponent(String(order.id))}`}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2548AB] px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
        >
          <RouteIcon className="h-3.5 w-3.5" /> {t('driver.home.openRoute')}
        </Link>
      </div>
    </Card>
  );
};

export default CurrentDeliveryTracker;
