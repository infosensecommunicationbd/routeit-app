import React from 'react';
import type { AppNotification } from '../../../data/mockDashboardData';

export interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  /** Red dot: something inside this section needs the user's attention (e.g.
   *  a rejected vehicle under driver Settings → Vehicle & docs). Mirrors the
   *  dot the inner tab shows so the issue is visible from the sidebar too.
   *  `alertLabel` is the screen-reader / tooltip text. */
  alert?: boolean;
  alertLabel?: string;
  /** Renders the item dimmed and un-clickable with a padlock. Used by the
   *  driver portal while onboarding is incomplete, so the locked destinations
   *  stay visible (the driver can see what they're working toward) without
   *  being reachable. `lockedHint` becomes the tooltip. */
  locked?: boolean;
  lockedHint?: string;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export interface DashboardSearchShortcut {
  path: string;
  label: string;
  description: string;
  keywords: string;
}

export interface UserInfo {
  name: string;
  email: string;
  roleLabel: string;
  avatarUrl?: string | null;
}

export type { AppNotification };
