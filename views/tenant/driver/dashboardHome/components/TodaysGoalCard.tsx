import React from 'react';
import { useTranslator } from '../../../../../services/i18n';
import { Card, CardHeader } from '../shared/Card';
import { IconTile } from '../shared/IconTile';
import { TruckIcon } from '../shared/icons';

export const TodaysGoalCard: React.FC<{ completed: number }> = ({ completed }) => {
  const { t } = useTranslator();
  return (
  <Card className="flex h-full flex-col p-5">
    <CardHeader title={t('driver.home.todayDeliveries')} subtitle={t('driver.home.todayHint')} />

    <div className="mt-2 flex items-end gap-2">
      <p className="text-4xl font-bold tabular-nums text-gray-900">{completed}</p>
      <p className="mb-1 text-sm font-semibold text-gray-400">
        {t(completed === 1 ? 'driver.home.completed.one' : 'driver.home.completed.other')}
      </p>
    </div>

    <div className="mt-4 flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3 dark:border-blue-500/20 dark:bg-blue-500/10">
      <IconTile color="blue" className="h-9 w-9"><TruckIcon className="h-4 w-4" /></IconTile>
      <div className="min-w-0">
        <p className="text-[12px] font-semibold text-gray-900">{t('driver.home.keepUp')}</p>
        <p className="text-[11px] text-gray-500">{t('driver.home.keepUpHint')}</p>
      </div>
    </div>
  </Card>
  );
};

export default TodaysGoalCard;
