import type { DashboardSearchShortcut } from '../../../dashboard/layout/types';

// Page titles are dictionary keys (i18n/driver/layout.ts), not wording, so the
// header title follows the driver's language. The sidebar uses the same keys.
export const DRIVER_PAGE_TITLE_MAP: Record<string, string> = {
  '/driver/dashboard': 'driver.nav.home',
  '/driver/dashboard/deliveries': 'driver.nav.deliveries',
  '/driver/dashboard/orders': 'driver.nav.orders',
  '/driver/dashboard/dispatch': 'driver.nav.dispatch',
  '/driver/dashboard/earnings': 'driver.nav.earnings',
  '/driver/dashboard/support': 'driver.nav.support',
  '/driver/dashboard/settings': 'driver.nav.settings',
  '/driver/dashboard/referrals': 'driver.nav.referrals',
  '/driver/dashboard/reviews': 'driver.nav.reviews',
  '/driver/dashboard/policy': 'driver.nav.policy',
  '/driver/dashboard/notifications': 'driver.nav.notifications',
  '/driver/dashboard/activity': 'driver.nav.activity',
};

/** Dictionary keys for how each search shortcut is shown. The English
 *  label/description/keywords below stay as the match vocabulary. */
export const DRIVER_SHORTCUT_KEYS: Record<string, { label: string; description: string }> = Object.fromEntries(
  Object.entries(DRIVER_PAGE_TITLE_MAP).map(([path, label]) => [
    path,
    { label, description: `driver.search.desc.${label.replace('driver.nav.', '')}` },
  ]),
);

export const driverSearchShortcuts: DashboardSearchShortcut[] = [
  { path: '/driver/dashboard', label: 'Dashboard', description: 'Command center with earnings, activity, and summary widgets', keywords: 'home dashboard overview summary command center widgets' },
  { path: '/driver/dashboard/deliveries', label: 'Deliveries', description: 'Your active runs', keywords: 'deliveries jobs queue active current live' },
  { path: '/driver/dashboard/orders', label: 'Order history', description: 'Delivered, failed, and cancelled orders — your finished record', keywords: 'orders history delivered completed failed cancelled past record' },
  { path: '/driver/dashboard/dispatch', label: 'Messages', description: 'Chat with your dispatch team about a delivery', keywords: 'messages chat dispatch dispatcher inbox conversation direct' },
  { path: '/driver/dashboard/earnings', label: 'Earnings', description: 'Earnings and payout history', keywords: 'earnings payouts tips money income' },
  { path: '/driver/dashboard/referrals', label: 'Referrals', description: 'Refer drivers and track your rewards', keywords: 'refer referral invite drivers earn bonus rewards' },
  { path: '/driver/dashboard/support', label: 'Support', description: 'Submit and track support tickets', keywords: 'support help ticket contact dispatch issue problem attachment photo' },
  { path: '/driver/dashboard/reviews', label: 'Reviews', description: 'Ratings and comments customers left on your deliveries', keywords: 'reviews ratings stars feedback comments customers score' },
  { path: '/driver/dashboard/policy', label: 'Policy & guidelines', description: 'Standards for safety, proof of delivery, and payments', keywords: 'policy guidelines rules standards safety terms conduct proof of delivery' },
  { path: '/driver/dashboard/settings', label: 'Settings', description: 'Profile, vehicle, bank accounts, notifications, security', keywords: 'settings profile account email phone preferences notifications vehicle security password bank' },
  { path: '/driver/dashboard/notifications', label: 'Notifications', description: 'All your notifications and alerts', keywords: 'notifications alerts updates inbox' },
  { path: '/driver/dashboard/activity', label: 'Activity log', description: 'Your account and delivery history', keywords: 'activity log history timeline record audit account events' },
];
