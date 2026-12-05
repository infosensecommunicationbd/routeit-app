import type { DriverSettingsTab } from './types';

/* ------------------------------------------------------------------ */
/* Shared styles                                                        */
/* ------------------------------------------------------------------ */

export const INPUT_CLASS =
  'w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all';
export const LABEL_CLASS = 'block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide';

/* ------------------------------------------------------------------ */
/* Tabs                                                                 */
/* ------------------------------------------------------------------ */

export const VALID_TABS: DriverSettingsTab[] = ['profile', 'vehicle', 'bank-accounts', 'availability', 'language', 'appearance', 'notifications', 'security'];

/* Shared visual primitives reused across every editable tab. */
export const DIRTY_RING_CLASS = 'ring-2 ring-amber-300 dark:ring-amber-600/40';

/* Fuel type options shown in the Vehicle tab. */
export const FUEL_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'gas',      label: 'Gasoline' },
  { value: 'diesel',   label: 'Diesel' },
  { value: 'electric', label: 'Electric' },
  { value: 'hybrid',   label: 'Hybrid' },
  { value: 'lpg',      label: 'LPG' },
];

/* Vehicle type options shown in the Vehicle tab. */
export const VEHICLE_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'bicycle', label: 'Bicycle' },
  { value: 'bike', label: 'Motorbike' },
  { value: 'car', label: 'Car' },
  { value: 'van', label: 'Van' },
  { value: 'truck', label: 'Truck' },
];

/* Vehicle photo slots and required documents are per vehicle type - a bicycle
   isn't asked for four angles, a plate or a registration certificate. They live
   in `services/vehicleRequirements.ts`. */

/* Locale options shown in the Language tab. */
export const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'km', label: 'Khmer', native: 'ខ្មែរ' },
] as const;
