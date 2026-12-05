import type { DashboardSearchShortcut } from '../../../dashboard/layout/types';

export const CUSTOMER_PAGE_TITLE_MAP: Record<string, string> = {
  '/customer/dashboard': 'Dashboard',
  '/customer/dashboard/orders': 'My orders',
  '/customer/dashboard/addresses': 'Addresses',
  '/customer/dashboard/rewards': 'Rewards',
  '/customer/dashboard/profile': 'My profile',
  '/customer/dashboard/wallet': 'Wallet',
  '/customer/dashboard/support': 'Support',
  '/customer/dashboard/notifications': 'Notifications',
};

export const customerSearchShortcuts: DashboardSearchShortcut[] = [
  { path: '/customer/dashboard', label: 'Dashboard', description: 'Customer dashboard summary and stats', keywords: 'home dashboard overview summary' },
  { path: '/customer/dashboard/orders', label: 'My orders', description: 'View and track your orders', keywords: 'orders history track delivery' },
  { path: '/customer/dashboard/addresses', label: 'Addresses', description: 'Manage delivery addresses', keywords: 'addresses home work location' },
  { path: '/customer/dashboard/rewards', label: 'Rewards', description: 'Rewards balance, history, and redeem for coupons', keywords: 'points loyalty rewards redeem coupon discount earn balance' },
  { path: '/customer/dashboard/profile', label: 'My profile', description: 'Account and personal info', keywords: 'profile account settings email phone' },
  { path: '/customer/dashboard/wallet', label: 'Wallet', description: 'Balance, top-ups, payment methods, refunds, promos', keywords: 'wallet balance top-up cards payment methods refunds promos cashback transactions' },
  { path: '/customer/dashboard/support', label: 'Support', description: 'Help and contact support', keywords: 'support help faq contact ticket' },
  { path: '/customer/dashboard/notifications', label: 'Notifications', description: 'All your notifications and alerts', keywords: 'notifications alerts updates inbox' },
];

// Notifications surface only real events. The previous seed list of
// fake "Your order ORD-10231..." entries showed stale data even when the
// customer had no orders at all — leave this empty until a real
// notifications API is wired up.
export const customerMockNotifications: Array<{ id: number; type: 'order' | 'delivery' | 'payment' | 'driver'; message: string; time: string; unread: boolean }> = [];
