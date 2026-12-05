import React from 'react';
import RoleDashboardLayout, { RoleNavItem } from '../RoleDashboardLayout';

const icon = (path: string) => (
  <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d={path} />
  </svg>
);

const navItems: RoleNavItem[] = [
  { path: '/driver/dashboard', label: 'Dashboard', icon: icon('M3 12l9-9 9 9M5 10v10a1 1 0 001 1h3m10-11v10a1 1 0 01-1 1h-3m-6 0h6') },
  { path: '/driver/dashboard/deliveries', label: 'Deliveries', icon: icon('M5 8h14M5 8a2 2 0 100 4h14a2 2 0 100-4M5 8V6a2 2 0 012-2h10a2 2 0 012 2v2M5 12v6a2 2 0 002 2h10a2 2 0 002-2v-6') },
  { path: '/driver/dashboard/earnings', label: 'Earnings', icon: icon('M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1') },
  { path: '/driver/dashboard/referrals', label: 'Referrals', icon: icon('M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4 2 2 0 010 4zm14 0a2 2 0 110-4 2 2 0 010 4zM5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7') },
  { path: '/driver/dashboard/support', label: 'Support', icon: icon('M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z') },
  { path: '/driver/dashboard/settings', label: 'Settings', icon: icon('M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z') },
];

const DriverLayout: React.FC = () => (
  <RoleDashboardLayout
    basePath="/driver/dashboard"
    roleLabel="Driver"
    accentFrom="#4f46e5"
    accentTo="#3b82f6"
    navItems={navItems}
  />
);

export default DriverLayout;
