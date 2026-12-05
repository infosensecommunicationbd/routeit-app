import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import { IconTile } from '../../../dashboardHome/shared/IconTile';
import {
  CalendarIcon,
  TruckIcon,
  CheckBadgeIcon,
  AlertIcon,
} from '../../../dashboardHome/shared/icons';

interface HeaderStatsProps {
  headerStats: {
    totalToday: number;
    active: number;
    completed: number;
    failed: number;
  };
}

const HeaderStats: React.FC<HeaderStatsProps> = ({ headerStats }) => {
  const { t } = useTranslator();
  const statCards = [
    {
      label: t('driver.deliveries.totalToday'),
      value: headerStats.totalToday,
      color: 'blue' as const,
      icon: <CalendarIcon className="h-5 w-5" />,
    },
    {
      label: t('driver.deliveries.active'),
      value: headerStats.active,
      color: 'sky' as const,
      icon: <TruckIcon className="h-5 w-5" />,
    },
    {
      label: t('driver.deliveries.completed'),
      value: headerStats.completed,
      color: 'emerald' as const,
      icon: <CheckBadgeIcon className="h-5 w-5" />,
    },
    {
      label: t('driver.orderStatus.failed'),
      value: headerStats.failed,
      color: 'rose' as const,
      icon: <AlertIcon className="h-5 w-5" />,
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-2 shrink-0">
      {statCards.map((card) => (
        <div
          key={card.label}
          className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 shadow-sm p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                {card.label}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
                {card.value}
              </p>
            </div>
            <IconTile color={card.color}>{card.icon}</IconTile>
          </div>
        </div>
      ))}
    </div>
  );
};

export default HeaderStats;
