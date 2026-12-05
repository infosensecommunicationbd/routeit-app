import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslator } from '../../../../../services/i18n';
import { Card, CardHeader } from '../shared/Card';
import { IconTile, type TileColor } from '../shared/IconTile';
import { RouteIcon, DollarIcon, HeadsetIcon, AlertIcon, ChatIcon } from '../shared/icons';

interface Action {
  label: string;
  color: TileColor;
  icon: React.ReactNode;
  to: string;
}

export const QuickActionsCard: React.FC = () => {
  const { t } = useTranslator();
  const navigate = useNavigate();

  const actions: Action[] = [
    { label: t('driver.home.viewRoute'), color: 'blue', icon: <RouteIcon className="h-5 w-5" />, to: '/driver/dashboard/deliveries' },
    // Dispatch chats are per-order — the tile lands on the thread list page,
    // which the sidebar calls "Messages".
    { label: t('driver.nav.dispatch'), color: 'sky', icon: <ChatIcon className="h-5 w-5" />, to: '/driver/dashboard/dispatch' },
    { label: t('driver.nav.earnings'), color: 'emerald', icon: <DollarIcon className="h-5 w-5" />, to: '/driver/dashboard/earnings' },
    { label: t('driver.nav.support'), color: 'violet', icon: <HeadsetIcon className="h-5 w-5" />, to: '/driver/dashboard/support' },
    { label: t('driver.home.reportIssue'), color: 'rose', icon: <AlertIcon className="h-5 w-5" />, to: '/driver/dashboard/support?new=1' },
  ];

  return (
    <Card className="p-5">
      <CardHeader title={t('driver.home.quickActions')} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={() => navigate(a.to)}
            className="flex flex-col items-center gap-2 rounded-xl border border-gray-100 bg-gray-50/60 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-gray-200 hover:shadow-sm"
          >
            <IconTile color={a.color} className="h-11 w-11">{a.icon}</IconTile>
            <span className="text-[12px] font-semibold text-gray-900">{a.label}</span>
          </button>
        ))}
      </div>
    </Card>
  );
};

export default QuickActionsCard;
