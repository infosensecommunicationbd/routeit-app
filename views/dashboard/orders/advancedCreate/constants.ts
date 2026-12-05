import React from 'react';
import { ROUTE_COLORS } from '../../../../components/common/MapPins';
import { BicycleIcon, BikeIcon, CarIcon, VanIcon, TruckIcon } from '../../drivers/components/DriverIcons';
import type { AvailableDriver } from '../types';
import type {
  Coordinates,
  DispatchStrategy,
  DropoffType,
  DriverStatusFilter,
  PaymentMethodOption,
  StepDescriptor,
  VehicleType,
  WeightUnit,
} from './types';

export const STEPS: StepDescriptor[] = [
  { key: 'items', label: 'Items' },
  { key: 'customer', label: 'Customer' },
  { key: 'options', label: 'Options' },
  { key: 'review', label: 'Review' },
];

// Route options now live on the Customer step (pickup + dropoffs render
// once a customer is chosen). Map-pin jumps target that step.
export const ROUTE_STEP_INDEX = STEPS.findIndex((s) => s.key === 'customer');

// Duplicate-warning set is now seeded EMPTY and populated only by the
// merchant's real orders from the API. Seeding from dummy mock data
// caused a false-positive on the auto-suggested next number (e.g. the
// dummy generator emits "#ICE-1017" and the live next-suggest happens
// to be "#ICE-1017" too, so the field flashed "already exists" before
// the merchant typed anything). The server-side 409 still catches any
// real duplicate at submit time.
export const existingOrderNumbers = new Set<string>();

// Wizard class-string design tokens (input / select / label / helper / card /
// buttons / segmented / pill) now live in the shared canonical home
// components/common/orderWizard/tokens.ts. They are re-exported here under
// their original names so every existing merchant import (`from '../constants'`,
// `from './constants'`, etc.) keeps resolving unchanged and the merchant
// renders identically.
export {
  inputClass,
  selectClass,
  labelClass,
  helperTextClass,
  helperErrorTextClass,
  sectionCardClass,
  secondaryButtonClass,
  accentButtonClass,
  dashedAccentButtonClass,
  dangerButtonClass,
  primaryButtonClass,
  segmentedTrackClass,
  segmentedButtonClass,
  pillButtonClass,
} from '../../../../components/common/orderWizard/tokens';

export const ORDER_ACTIVE_ROUTE_COLOR = ROUTE_COLORS.driverToPickup;
// Canonical slate-400 shared by every map surface — sourced from
// ROUTE_COLORS.planned (components/common/MapPins.ts) so the wizard,
// DeliveryMap, and the driver pane can never drift apart again.
export const ORDER_PLANNED_ROUTE_COLOR = ROUTE_COLORS.planned;

export const WEIGHT_UNIT_OPTIONS: WeightUnit[] = ['kg', 'g', 'lb', 'oz'];
export const WEIGHT_UNIT_TO_KG: Record<WeightUnit, number> = {
  kg: 1,
  g: 0.001,
  lb: 0.45359237,
  oz: 0.028349523125,
};
// Display precision per unit. Grams are integers; the rest get 2 decimals,
// then trailing zeros are trimmed so "5.50" doesn't replace a clean "5.5".
export const WEIGHT_UNIT_PRECISION: Record<WeightUnit, number> = { kg: 2, g: 0, lb: 2, oz: 2 };
export const WEIGHT_UNIT_STORAGE_KEY = 'routeit_weight_unit_preference';
export const isWeightUnit = (value: unknown): value is WeightUnit =>
  typeof value === 'string' && (WEIGHT_UNIT_OPTIONS as string[]).includes(value);

export const paymentOptions: Array<{ value: PaymentMethodOption; label: string; desc: string }> = [
  { value: 'cash', label: 'Cash', desc: 'Collect cash from the recipient on delivery.' },
  { value: 'card', label: 'Card', desc: 'Card terminal at dropoff.' },
  { value: 'online', label: 'Online', desc: 'Paid online ahead of delivery.' },
  { value: 'other', label: 'Other', desc: 'Alternate or custom payment arrangement.' },
];

// `tone` is the badge colour (bg + text) used where priority is shown as a
// chip; `dot` is the solid indicator dot shown next to the label in the
// create-order Priority selector.
export const priorityOptions: Array<{ value: 'normal' | 'high' | 'urgent'; label: string; tone: string; dot: string }> = [
  { value: 'normal', label: 'Normal', tone: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300', dot: 'bg-slate-400 dark:bg-slate-500' },
  { value: 'high', label: 'High', tone: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300', dot: 'bg-amber-500' },
  { value: 'urgent', label: 'Urgent', tone: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300', dot: 'bg-rose-500' },
];

export const vehicleIconMap: Record<VehicleType, React.FC<{ className?: string }>> = {
  cargo_bike: BicycleIcon,
  bike: BikeIcon,
  car: CarIcon,
  van: VanIcon,
  truck: TruckIcon,
};

export const vehicleOptions: Array<{ value: VehicleType; label: string }> = [
  { value: 'cargo_bike', label: 'Bicycle' },
  { value: 'bike', label: 'Motorbike' },
  { value: 'car', label: 'Car' },
  { value: 'van', label: 'Van' },
  { value: 'truck', label: 'Truck' },
];

// One entry per real presence state — `available` is the legacy spelling of
// `online` and is matched by it (see `isDriverOnline`).
export const manualDriverStatusOptions: Array<{ value: DriverStatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'online', label: 'Online' },
  { value: 'busy', label: 'Busy' },
  { value: 'idle', label: 'Idle' },
  { value: 'offline', label: 'Offline' },
];

export const dispatchStrategyOptions: Array<{ value: DispatchStrategy; label: string; description: string }> = [
  { value: 'best_available', label: 'Best available', description: 'Smart pick based on distance, rating, and workload' },
  { value: 'nearest_pickup', label: 'Nearest to pickup', description: 'Closest driver to the collection point' },
  { value: 'nearest_dropoff', label: 'Nearest to route', description: 'Closest driver along the delivery route' },
  { value: 'best_rated', label: 'Highest rated', description: 'Top-rated eligible driver' },
  { value: 'least_busy', label: 'Least busy', description: 'Driver with fewest active orders' },
];

export const dropoffTypeLabels: Record<DropoffType, string> = {
  customer: 'Customer handoff',
  reception: 'Reception or front desk',
  safe_drop: 'Leave in safe place',
  call_before_arrival: 'Call before arrival',
};

export const DHAKA_CENTER: Coordinates = { lat: 23.8103, lng: 90.4125 };

/** Hard cap on how far apart bounds points can be before fitBounds is
 *  skipped. 5 000 km covers every realistic real-world route (LA → NYC
 *  is ~3 950 km haversine; continental Europe, India, China all fit).
 *  Intercontinental test data (e.g. LA → Tokyo at ~9 000 km, or the
 *  LA → Bangladesh case the original comment cited at ~12 000 km) still
 *  falls through to the single-pin fallback so the camera doesn't end
 *  up framing an empty ocean. The renderer's own `minZoom: 6` clamp
 *  ([GoogleMap.tsx], [LeafletMap.tsx]) keeps wide fits from producing
 *  a true globe view, so this cap is now just a safety net for clearly
 *  bad data rather than a routine UX constraint. */
export const FIT_BOUNDS_MAX_KM = 5000;

// Read a user-picked file as a data URL so it can ride along in the
// create-order payload without a separate upload round-trip. Capped at
// 5 MB so a 12 MP phone JPEG doesn't bloat the JSON; oversized picks
// are quietly ignored and the input is reset so the merchant can pick
// a smaller file. Backends that want CDN-hosted images can swap the
// data URL out for an upload URL on read.
export const ORDER_ITEM_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

// Tag/handling vocabulary now lives in the shared catalog
// (components/common/tagCatalog) so the customer profile and this wizard render
// the SAME chip set. Re-exported here to keep the existing order-side import
// paths working (`ALL_TAGS`, `HANDLING_OPTIONS`, `TAG_CHIPS`, `ChipKind`).
export { REPORTING_TAGS as ALL_TAGS, HANDLING_OPTIONS, TAG_CHIPS } from '../../../../components/common/tagCatalog';
export type { ChipKind } from '../../../../components/common/tagCatalog';

export const TIME_SLOT_VALUES: Array<{ value: string; label: string }> = (() => {
  const slots: Array<{ value: string; label: string }> = [];
  for (let h = 0; h < 24; h += 1) {
    for (const m of [0, 30]) {
      const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const period = h < 12 ? 'AM' : 'PM';
      const hour12 = h % 12 === 0 ? 12 : h % 12;
      const label = `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
      slots.push({ value, label });
    }
  }
  return slots;
})();

// Re-export AvailableDriver type for downstream files that import from constants.
export type { AvailableDriver };
