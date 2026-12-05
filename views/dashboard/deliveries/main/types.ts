import type { Delivery } from '../../../../data/mockDashboardData';

/** A board row after route enrichment. `distanceApproximate` is true while the
 *  distance is a straight-line estimate (shown as "≈ 2.9 km"). */
export type BoardDelivery = Delivery & {
  distanceApproximate?: boolean;
  /** Any stop on the order requires proof of delivery (a photo). */
  proofRequired?: boolean;
};

/** Warehouse anchor used by the Live Tracking map's two-leg route
 *  (Driver → Warehouse → Customer). Resolved per-delivery via
 *  resolveWarehouse from either the order's inline `warehouse`
 *  block or the merchant's tenant_locations as a fallback. */
export type Warehouse = { lat: number; lng: number; name: string | null; address: string | null };

/**
 * Customer contact bits we keep alongside the projected Delivery so the map
 * can match a delivery to a customer record (and pick up its avatar) without
 * having to refetch the order. Keyed by `Delivery.id`.
 *
 * `avatar` is the resolved customer photo URL (looked up from the customer
 * roster by phone/email). Threaded so the dropoff pin on the map AND the
 * customer row in the card detail panel show the same photo — without it the
 * panel fell back to initials while the map already had the picture.
 */
export type DeliveryCustomerKey = { name: string; phone: string | null; email: string | null; avatar?: string | null };

/** Card-list sort. ETA = soonest first / latest first (computed against
 *  dropoff.estimatedTime). Distance = nearest / furthest. Default 'none'
 *  preserves the upstream order so the dispatcher's "newest first" feel
 *  isn't disturbed unless they opt in. */
export type SortBy = 'none' | 'eta_asc' | 'eta_desc' | 'distance_asc' | 'distance_desc';

export type ResolvedCoords = Record<string, { pickup?: { lat: number; lng: number }; dropoff?: { lat: number; lng: number } }>;

export type DispatchRules = {
  autoAssignNearest: boolean;
  prioritizeHighestRated: boolean;
  roundRobin: boolean;
  respectZoneRestrictions: boolean;
};

/** Status filter selection. `'active'` is a synthetic bucket (pending +
 *  assigned + picked_up + in_transit) that has no backend status of its own,
 *  so it lives alongside the real Delivery statuses + the `'all'` reset. */
export type SelectedStatus = Delivery['status'] | 'all' | 'active';
