import React from 'react';
import type { DummyOrder } from '../../../types';
import {
  CancelledBanner as SharedCancelledBanner,
  FailedBanner as SharedFailedBanner,
} from '../../../../../../components/common/OrderStatusBanners';

/**
 * Thin merchant adapters over the shared banners in
 * `components/common/OrderStatusBanners.tsx`.
 *
 * The markup now lives in one place so the customer order-detail page paints
 * the same callouts. These wrappers keep the merchant's `order: DummyOrder`
 * prop contract (every existing importer compiles untouched) and map it onto
 * the shared primitive props, including `attemptCount`, so merchant output is
 * unchanged.
 */

interface CancelledBannerProps {
  order: DummyOrder;
}

// Merchant-perspective actor clause — "Cancelled by the customer on …".
const CANCELLED_BY_LABELS: Record<string, string> = {
  customer: 'the customer',
  merchant: 'you',
  driver: 'the driver',
};

export const CancelledBanner: React.FC<CancelledBannerProps> = ({ order }) => (
  <SharedCancelledBanner
    reason={order.cancelReason}
    // Real cancellation instant when recorded; legacy rows (pre-column) fall
    // back to the last-modified proxy the banner always used.
    cancelledAt={order.cancelledAt ?? order.updatedAt}
    cancelledByLabel={order.cancelledBy ? CANCELLED_BY_LABELS[order.cancelledBy] ?? null : null}
  />
);

interface FailedBannerProps {
  order: DummyOrder;
}

export const FailedBanner: React.FC<FailedBannerProps> = ({ order }) => (
  <SharedFailedBanner
    reason={order.failureReason}
    notes={order.failureNotes}
    attemptCount={order.attemptCount}
  />
);
