import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslator } from '../../../../../services/i18n';
import { canonicalStatusLabel } from '../../deliveries/statusLabels';
import { Card, CardHeader } from '../shared/Card';
import { Chip, type ChipTone } from '../shared/Chip';
import { ArrowRightIcon, PackageIcon } from '../shared/icons';
import type { DriverOrder, DriverOrderStatus } from '../../../../../services/driverApp';

// Labels come from the shared vocabulary so the driver app reads identically to
// every other surface ("On the way", not "In transit"). Only the chip tone is
// component-specific.
const STATUS_TONE: Record<DriverOrderStatus, ChipTone> = {
  assigned: 'amber',
  picked_up: 'violet',
  in_transit: 'blue',
  delivered: 'emerald',
  cancelled: 'rose',
  failed: 'rose',
};

export const UpcomingDeliveriesCard: React.FC<{ orders: DriverOrder[] }> = ({ orders }) => {
  const { t } = useTranslator();
  const rows = orders.slice(0, 6);
  return (
    <Card className="flex h-full flex-col p-5 lg:col-span-2">
      <CardHeader
        title={t('driver.home.upcoming')}
        action={
          <Link to="/driver/dashboard/deliveries" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2548AB] hover:underline">
            {t('driver.home.viewAll')} <ArrowRightIcon className="h-3 w-3" />
          </Link>
        }
      />
      {rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <PackageIcon className="h-8 w-8 text-gray-300" />
          <p className="mt-2 text-[12px] font-semibold text-gray-500">{t('driver.home.noUpcoming')}</p>
          <p className="text-[11px] text-gray-400">{t('driver.home.noUpcomingHint')}</p>
        </div>
      ) : (
        <ul className="divide-y divide-gray-100">
          {rows.map((o) => {
            const s = { label: canonicalStatusLabel(o.status) || o.status, tone: STATUS_TONE[o.status] ?? ('gray' as ChipTone) };
            const pickup = o.pickup_address || t('driver.delivery.pickup');
            const drop = o.stops?.[o.stops.length - 1]?.address || o.customer?.address || t('driver.home.destination');
            return (
              <li key={o.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold text-gray-900">{o.order_number} · {o.customer?.name || t('driver.delivery.customer')}</p>
                  <p className="truncate text-[11px] text-gray-500">{pickup} → {drop}</p>
                </div>
                <Chip tone={s.tone}>{s.label}</Chip>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
};

export default UpcomingDeliveriesCard;
