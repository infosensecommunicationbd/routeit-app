import type React from 'react';
import type { AddressData } from '../../../../../components/common/AddressFields';
import type {
  CustomerDeliveryType,
  CustomerServiceType,
} from '../../orderData';
// Shared with the merchant wizard so both surfaces offer the SAME dropoff
// workflow vocabulary (customer / reception / safe drop / call before arrival).
import type { DropoffType } from '../../../../dashboard/orders/advancedCreate/types';

export interface ServiceConfig {
  id: CustomerServiceType;
  label: string;
  tagline: string;
  description: string;
  defaultDelivery: CustomerDeliveryType;
  routesTo: 'driver' | 'merchant';
  itemMode: 'list' | 'description';
  iconBg: string;
  iconColor: string;
  icon: React.ReactNode;
  /** Optional illustration shown in place of `icon` on the service tile. */
  image?: string;
  /** Multiplier applied to the image inside the tile via `transform: scale()`.
   *  Use values > 1 to crop in tighter when the source PNG has too much
   *  transparent padding around the subject. Defaults to 1. */
  imageScale?: number;
  /** Vertical offset applied via `transform: translateY()`, expressed as a
   *  percentage of the image's own height. Negative values nudge upward. */
  imageOffsetY?: number;
  /** Tailwind gradient classes painted on the top half of the customer
   *  service card (e.g. `from-blue-500 to-indigo-500`). Customer-only —
   *  the merchant wizard never reads this. Makes each service visually
   *  distinct on the Pathao-style category landing without needing a
   *  per-category JPG asset. */
  gradient: string;
}

export interface SavedAddressOption {
  id: number;
  label: string;
  isDefault: boolean;
  address: AddressData;
  formatted: string;
  // Pinned coordinates of the saved address. Forwarded into the order so the
  // backend uses them instead of re-geocoding the address text (which, with no
  // country bias, mis-resolved "…, Bangladesh" to the Sea of Japan / Colorado).
  latitude: number | null;
  longitude: number | null;
}

// The wizard collapsed to 4 steps to mirror the merchant Add Order flow
// (Items → Customer → Options → Review). The customer's first "Items" step
// uses this `details` key and now also hosts the service picker, so there
// is no longer a standalone `service` step.
export type StepKey = 'route' | 'details' | 'options' | 'review';

/** Which point the live in-map pin session (drag the side map + confirm) is
 *  currently placing — the pickup, or a specific dropoff by index. Mirrors the
 *  merchant wizard's map-selection target. */
export type MapSelectionTarget = { kind: 'pickup' } | { kind: 'dropoff'; index: number };

/** Overlay states the create-order wizard moves through after submit.
 *  `finding` is the brief moment the create call is in flight; `placed`
 *  is the terminal confirmation for a live delivery order — dispatch
 *  continues server-side and the customer gets a push + bell
 *  notification when a driver takes it, so the wizard never polls or
 *  surfaces dispatch progress. `scheduled` is the terminal state for a
 *  scheduled-for-later order (held server-side until its slot). */
export type AssignmentStatus =
  | 'idle'
  | 'finding'
  | 'placed'
  | 'scheduled'
  // Store pickup — the customer collects at the store, so there's no driver
  // broadcast; the overlay parks on a "ready to collect" confirmation.
  | 'store_pickup';

/**
 * Per-stop internal state. Mirrors `CustomerDropoffDraft` but keeps
 * `address` as a structured `AddressData` so the existing AddressFields
 * editor + saved/recent/map pickers can keep working unchanged.
 */
export interface DropoffStop {
  /** Stable client-side identity for React keys and reorder/remove — never
   *  sent to the backend. Generated once by `emptyDropoffStop`; travels with
   *  the stop object through moves so keys never re-bind to a sibling. */
  id: string;
  address: AddressData;
  lat: number | null;
  lng: number | null;
  recipientName: string;
  recipientPhone: string;
  notes: string;
  scheduledAt: string;
  /** Selected saved-address id, or null when the customer is entering a
   *  one-off (custom) address. */
  savedId: number | null;
  /** How the driver should hand this stop off — mirrors the merchant
   *  wizard's "Dropoff workflow" select (advancedCreate `DropoffType`).
   *  Sent as `dropoff_type`; defaults to a direct customer handoff. */
  dropoffType: DropoffType;
  /** Whether the driver must capture proof of delivery at this stop.
   *  Sent as `proof_required`; defaults on, matching the merchant. */
  proofRequired: boolean;
  /** Collapse state — first stop open by default. */
  expanded: boolean;
}
