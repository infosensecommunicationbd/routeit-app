/**
 * Shared types for the driver dashboard widgets. The placeholder data store
 * that previously lived here (weather, zone performance, best earning hours,
 * customer feedback, the earnings chart series, etc.) has been removed — every
 * card now reads real data in the parent (`DriverDashboardHome`), so only the
 * types those cards exchange remain.
 */

export type EarningsRange = 'today' | 'week' | 'month' | 'all';

export type AchievementIcon = 'truck' | 'calendar' | 'star' | 'clock';
export interface Achievement {
  id: string;
  label: string;
  icon: AchievementIcon;
  /** Lifetime deliveries (or days) needed - used to derive unlock state from
   *  the real `completed_deliveries` count where it makes sense. */
  target: number;
  /** Default unlock state; the parent can override day/delivery-based ones. */
  unlocked: boolean;
}

export type ActivityType = 'delivery' | 'order' | 'payment' | 'driver';
export interface ActivityItem {
  id: string;
  type: ActivityType;
  message: string;
  time: string;
}
