import React from 'react';
import { useTranslator } from '../../../../../services/i18n';
import { Card, CardHeader } from '../shared/Card';
import { IconTile, type TileColor } from '../shared/IconTile';
import { TruckIcon, PackageIcon, DollarIcon, StarIcon } from '../shared/icons';
import type { ActivityItem, ActivityType } from '../data/driverDashboardMock';

const TYPE: Record<ActivityType, { color: TileColor; icon: React.ReactNode }> = {
  delivery: { color: 'blue', icon: <TruckIcon className="h-3.5 w-3.5" /> },
  order: { color: 'violet', icon: <PackageIcon className="h-3.5 w-3.5" /> },
  payment: { color: 'emerald', icon: <DollarIcon className="h-3.5 w-3.5" /> },
  driver: { color: 'amber', icon: <StarIcon className="h-3.5 w-3.5" /> },
};

export const RecentActivityCard: React.FC<{ items: ActivityItem[] }> = ({ items }) => {
  const { t: tr } = useTranslator();
  return (
  <Card className="flex h-full flex-col p-5">
    <CardHeader title={tr('driver.home.recentActivity')} />
    {items.length === 0 ? (
      <p className="py-8 text-center text-[12px] text-gray-400">{tr('driver.home.noActivity')}</p>
    ) : (
      <ul className="space-y-3.5">
        {items.slice(0, 6).map((a) => {
          const t = TYPE[a.type] ?? TYPE.delivery;
          return (
            <li key={a.id} className="flex items-start gap-3">
              <IconTile color={t.color} className="h-8 w-8">{t.icon}</IconTile>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] leading-snug text-gray-800">{a.message}</p>
                <p className="mt-0.5 text-[10px] text-gray-400">{a.time}</p>
              </div>
            </li>
          );
        })}
      </ul>
    )}
  </Card>
  );
};

export default RecentActivityCard;
