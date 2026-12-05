import React from 'react';
import type { ApiNotification } from '../../../../services/notifications';
import type { AppNotification, NavSection } from '../../../dashboard/layout/types';
import { translate } from '../../../../services/i18n';
import { formatRelativeTime } from '../../../../utils/relativeTime';
import { normalizeOrderNumber } from '../../../../services/orders';
import { formatCentsAsCurrency } from '../../../../utils/money';
import type { DriverOrder } from '../../../../services/driverApp';
import { DRIVER_PAGE_TITLE_MAP } from './constants';
import type { AssignmentToastShape } from './types';
import {
  ActivityIcon,
  DeliveriesIcon,
  DispatchIcon,
  EarningsIcon,
  HomeIcon,
  OrdersIcon,
  PolicyIcon,
  ReferralsIcon,
  ReviewsIcon,
  SettingsIcon,
  SupportIcon,
} from './components/DriverNavIcons';

export const resolveDriverPageTitle = (pathname: string, t: (key: string) => string): string => {
  const fromMap = DRIVER_PAGE_TITLE_MAP[pathname];
  if (fromMap) return t(fromMap);
  const segment = pathname.split('/').pop();
  return segment ? segment.charAt(0).toUpperCase() + segment.slice(1) : t('driver.nav.home');
};

export const isDriverActivePath = (pathname: string, path: string): boolean => {
  if (path === '/driver/dashboard') return pathname === path;
  return pathname.startsWith(path);
};

export const apiNotifToAppNotif = (n: ApiNotification): AppNotification => ({
  id: n.id,
  message: n.title,
  time: formatRelativeTime(n.created_at),
  unread: n.unread,
  type: n.type as AppNotification['type'],
  link: n.link,
  payload: n.payload,
});

interface DriverNavSectionsParams {
  t: (key: string) => string;
  activeDeliveryCount: number;
  openTicketCount: number;
  /** Unread messages across the driver's dispatch chats. */
  messagesUnreadCount: number;
  /** Tooltip for the Settings red dot; null when nothing there needs action. */
  settingsAttention?: string | null;
}

export const driverOrderToToast = (order: DriverOrder): AssignmentToastShape => ({
  orderId: order.id,
  jobId: normalizeOrderNumber(order.order_number) || `#${order.id}`,
  customer: order.customer?.name ?? translate('driver.delivery.customer'),
  dropoff: order.customer?.address ?? '',
  amount: order.fee_components ? formatCentsAsCurrency(order.fee_components.driver_take_cents) : '',
});

/**
 * Sidebar sections for the driver shell. Nothing here is padlocked: a driver
 * whose onboarding is incomplete never reaches this shell — the route gate
 * sends them to the verification flow (`/driver/verify`) instead, and the
 * full module only opens once the merchant has verified them.
 */
export const buildDriverNavSections = ({
  t,
  activeDeliveryCount,
  openTicketCount,
  messagesUnreadCount,
  settingsAttention = null,
}: DriverNavSectionsParams): NavSection[] => [
  {
    title: t('driver.navSection.main'),
    items: [
      { path: '/driver/dashboard', label: t('driver.nav.home'), icon: React.createElement(HomeIcon) },
      { path: '/driver/dashboard/deliveries', label: t('driver.nav.deliveries'), badge: activeDeliveryCount || undefined, icon: React.createElement(DeliveriesIcon) },
      // Deliveries is the live board; Order history is the finished record
      // behind it (delivered / failed / cancelled) — disjoint by design.
      { path: '/driver/dashboard/orders', label: t('driver.nav.orders'), icon: React.createElement(OrdersIcon) },
      // "Messages": the inbox of per-order chats with the merchant's dispatch
      // team. The route keeps its `/dispatch` path — only the label changed,
      // because "Dispatch" did not say what the page holds.
      { path: '/driver/dashboard/dispatch', label: t('driver.nav.dispatch'), badge: messagesUnreadCount || undefined, icon: React.createElement(DispatchIcon) },
    ],
  },
  {
    title: t('driver.navSection.finance'),
    items: [
      { path: '/driver/dashboard/earnings', label: t('driver.nav.earnings'), icon: React.createElement(EarningsIcon) },
      { path: '/driver/dashboard/referrals', label: t('driver.nav.referrals'), icon: React.createElement(ReferralsIcon) },
    ],
  },
  {
    title: t('driver.navSection.help'),
    items: [
      { path: '/driver/dashboard/support', label: t('driver.nav.support'), badge: openTicketCount || undefined, icon: React.createElement(SupportIcon) },
      { path: '/driver/dashboard/policy', label: t('driver.nav.policy'), icon: React.createElement(PolicyIcon) },
    ],
  },
  {
    title: t('driver.navSection.account'),
    items: [
      { path: '/driver/dashboard/settings', label: t('driver.nav.settings'), alert: !!settingsAttention, alertLabel: settingsAttention ?? undefined, icon: React.createElement(SettingsIcon) },
      { path: '/driver/dashboard/reviews', label: t('driver.nav.reviews'), icon: React.createElement(ReviewsIcon) },
      { path: '/driver/dashboard/activity', label: t('driver.nav.activity'), icon: React.createElement(ActivityIcon) },
    ],
  },
];
