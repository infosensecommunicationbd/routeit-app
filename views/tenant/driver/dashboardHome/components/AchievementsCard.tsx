import React from 'react';
import { useTranslator } from '../../../../../services/i18n';
import { Card, CardHeader } from '../shared/Card';
import { TruckIcon, CalendarIcon, StarIcon, ClockIcon } from '../shared/icons';
import type { Achievement, AchievementIcon } from '../data/driverDashboardMock';

const ICON: Record<AchievementIcon, React.ReactNode> = {
  truck: <TruckIcon className="h-5 w-5" />,
  calendar: <CalendarIcon className="h-5 w-5" />,
  star: <StarIcon className="h-5 w-5" />,
  clock: <ClockIcon className="h-5 w-5" />,
};

export const AchievementsCard: React.FC<{ achievements: Achievement[] }> = ({ achievements }) => {
  const { t } = useTranslator();
  return (
  <Card className="flex h-full flex-col p-5">
    <CardHeader title={t('driver.home.achievements')} subtitle={t('driver.home.achievementsHint')} />
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {achievements.map((a) => (
        <div key={a.id} className={`flex flex-col items-center rounded-xl border p-3 text-center ${a.unlocked ? 'border-amber-100 bg-amber-50/50 dark:border-amber-500/20 dark:bg-amber-500/10' : 'border-gray-100 bg-gray-50/60'}`}>
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-full ${
              a.unlocked
                ? 'bg-gradient-to-br from-amber-400 to-amber-600 text-white shadow-md shadow-amber-500/30'
                : 'bg-gray-200 text-gray-400 dark:bg-slate-700 dark:text-slate-400'
            }`}
          >
            {ICON[a.icon]}
          </div>
          <p className="mt-2 text-[11px] font-semibold leading-tight text-gray-900">{a.label}</p>
          <p className={`mt-0.5 text-[10px] font-semibold ${a.unlocked ? 'text-amber-600' : 'text-gray-400'}`}>
            {a.unlocked ? t('driver.home.unlocked') : t('driver.home.locked')}
          </p>
        </div>
      ))}
    </div>
  </Card>
  );
};

export default AchievementsCard;
