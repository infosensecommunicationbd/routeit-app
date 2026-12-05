import React from 'react';
import type {
  ApiCustomer,
  ApiCustomerOrderEntry,
  ApiCustomerActivityEvent,
  ApiCustomerFeedback,
  ApiCustomerLoyalty,
  ApiCustomerRating,
  ApiCustomerRatingsSummary,
  NotificationPreferences,
} from '../../../../services/customers';
import type { WalletState } from '../../../../services/wallet';

export type Tab = 'profile' | 'orders' | 'activity' | 'ratings' | 'feedback' | 'rewards' | 'wallet';

export interface ProfileTabProps {
  customer: ApiCustomer;
  noteInput: string;
  setNoteInput: (v: string) => void;
  isAddingNote: boolean;
  onAddNote: () => Promise<void>;
  onDeleteNote: (noteId: number) => Promise<void>;
  onUpdatePref: (key: keyof NotificationPreferences, value: boolean) => Promise<void>;
}

export interface OrdersTabProps {
  orders: ApiCustomerOrderEntry[];
  isLoading: boolean;
  customer: ApiCustomer;
  /** Merchant rates the driver on behalf of the customer for a delivered order.
   *  Only offered on delivered orders that have an assigned driver. */
  onRateDriver: (order: ApiCustomerOrderEntry) => void;
  /** Merchant rates the customer on behalf of the driver for a completed order.
   *  Only offered on delivered orders that have an assigned driver. */
  onRateCustomer: (order: ApiCustomerOrderEntry) => void;
}

export interface ActivityTabProps {
  activity: ApiCustomerActivityEvent[];
  isLoading: boolean;
}

export interface FeedbackTabProps {
  feedback: ApiCustomerFeedback[];
  isLoading: boolean;
  avgRating: number;
  /** Absolute URL to the customer-facing review flow (delivered orders, where
   *  the "Rate" action opens the driver/order review). Real, working link —
   *  replaces the old dead track.routeit.com placeholder. */
  feedbackLink: string;
  feedbackLinkCopied: boolean;
  /** Copy {@link feedbackLink} to the clipboard (small copy button). */
  onCopyFeedbackLink: () => Promise<void>;
}

export interface RatingsTabProps {
  ratings: ApiCustomerRating[];
  summary: ApiCustomerRatingsSummary | null;
  isLoading: boolean;
  /** Merchant edits an existing rating (any rater) — opens the rating dialog
   *  prefilled with this row's values. */
  onEditRating: (rating: ApiCustomerRating) => void;
}

export interface RewardsTabProps {
  /** Null while loading or after a failed fetch (the tab renders an empty /
   *  error placeholder in that case). Same data the customer's own Rewards
   *  page shows — merchant view is read-only. */
  loyalty: ApiCustomerLoyalty | null;
  isLoading: boolean;
}

export interface WalletTabProps {
  /** Null while loading or after a failed fetch. Same formatWallet payload
   *  the customer's own Wallet page consumes — merchant view is read-only. */
  wallet: WalletState | null;
  isLoading: boolean;
}

export interface PageHeaderProps {
  customer: ApiCustomer;
  displayName: string;
  onPlaceOrder: () => void;
  /* Omitted when the role cannot edit customers — the buttons are hidden. */
  onToggleBlockRequest?: (kind: 'block' | 'unblock') => void;
  onEdit?: () => void;
  onBack: () => void;
}

export interface HeroCardProps {
  customer: ApiCustomer;
  displayName: string;
  avatarUrl: string | undefined;
  avgRating: number;
}

export interface TabStripProps {
  activeTab: Tab;
  setActiveTab: (t: Tab) => void;
  totalOrders: number;
  ratingsCount: number | undefined;
  feedbackCount: number | undefined;
}
