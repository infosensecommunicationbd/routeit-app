/**
 * Store-pickup pill — moved to `components/common/StorePickupBadge.tsx` so the
 * customer order surfaces can render the exact same badge.
 *
 * This module stays as a re-export so every existing importer (order card grid,
 * merchant + customer order columns, the order-detail header bar) keeps
 * resolving unchanged and the merchant output is byte-identical.
 */
export { StorePickupBadge } from '../../../../components/common/StorePickupBadge';
export type { StorePickupBadgeProps } from '../../../../components/common/StorePickupBadge';
