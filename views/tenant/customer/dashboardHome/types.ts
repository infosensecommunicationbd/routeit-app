import React from 'react';

export interface ActivityItem {
  id: string;
  type: 'delivery' | 'placed' | 'cancelled' | 'payment';
  message: string;
  time: string;
  link?: { to: string; label: string };
}

export interface QuickStat {
  label: string;
  value: string;
  sub: string;
  iconBg: string;
  ringColor: string;
  to: string;
  icon: React.ReactNode;
}
