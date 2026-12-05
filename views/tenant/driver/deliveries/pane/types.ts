import type { Delivery } from '../../../../../data/mockDashboardData';

export type ReportIssueType =
  | 'wrong_address'
  | 'customer_unavailable'
  | 'package_damaged'
  | 'other';

export interface ReportIssueOption {
  value: ReportIssueType;
  label: string;
}

/** Status chip definition rendered in the top status bar. */
export interface StatusChip {
  value: 'all' | Delivery['status'];
  label: string;
  count: number;
  dotColor?: string;
}

/** Merchant brand pulled from the public tenant-config endpoint. */
export interface MerchantBrand {
  logoUrl: string;
  name: string;
}
