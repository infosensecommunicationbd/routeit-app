import type React from 'react';
import type {
  WalletTransactionStatus,
  WalletTransactionType,
} from '../../../../services/wallet';

export type TabKey = 'activity' | 'methods' | 'promotions' | 'settings';

export interface TabConfig {
  key: TabKey;
  label: string;
}

export interface TypeConfig {
  label: string;
  iconBg: string;
  iconColor: string;
  icon: React.ReactNode;
}

export interface StatusBadge {
  label: string;
  bg: string;
  text: string;
  dot: string;
}

export interface ActivityFilter {
  key: 'all' | WalletTransactionType;
  label: string;
}

export type TypeConfigMap = Record<WalletTransactionType, TypeConfig>;
export type StatusBadgeMap = Record<WalletTransactionStatus, StatusBadge>;
