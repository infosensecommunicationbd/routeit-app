export type AnalyticsSection = 'overview' | 'orders' | 'drivers' | 'dispatchMetrics' | 'customerMetrics';

export type DriverSortKey = 'name' | 'deliveries' | 'onTime' | 'accept' | 'avgTime' | 'rating';

export type DriverFilter = 'all' | 'top' | 'attention' | 'inactive';

export type ItemSortBy = 'orders' | 'revenue';

export type DrillDown = { type: 'orders' | 'revenue'; label: string; dayData: any } | null;

export interface DriverExtendedMetrics {
  rejected: number | null;
  failed: number;
  lateDeliveries: number | null;
  onlineTime: string;
  activeTime: string;
  idleTime: string;
  deliveriesPerHour: number | null;
  /** Online / (online + idle) share, %. Null when the driver had no location pings. */
  utilization: number | null;
}
