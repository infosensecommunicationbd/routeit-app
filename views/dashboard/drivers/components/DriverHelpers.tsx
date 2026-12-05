import React from 'react';
import type { Driver } from '../../../../data/mockDashboardData';
import { BicycleIcon, BikeIcon, CarIcon, VanIcon, TruckIcon } from './DriverIcons';
import { getVehicleRequirements } from '../../../../services/vehicleRequirements';
import { driverStatusBadgeClass, driverStatusDotClass } from '../../../../services/driverStatus';

/* ------------------------------------------------------------------ */
/*  Helper Functions                                                    */
/* ------------------------------------------------------------------ */

/* Presence colours live in `services/driverStatus.ts` (with the labels) so the
   roster, the detail hero, the reassign modal and the order columns can't
   drift apart. Kept as named exports for the existing call sites. */
export const getStatusColor = driverStatusBadgeClass;
export const getStatusDot = driverStatusDotClass;

/**
 * A driver's document progress. Shared by the table column and the card grid so
 * both surfaces count the same way.
 *
 * `total` is what THIS driver actually owes, not a flat four — the required set
 * comes from `getVehicleRequirements`, which already decides this for the
 * documents panel and the driver's own settings tab. Counting a bicycle courier
 * against vehicle registration and insurance would permanently strand them at
 * 1/4 for paperwork a bicycle cannot have.
 *
 * `submitted` counts slots with a file on file in any review state, which is
 * what the roster badge reports — the merchant's question there is "has this
 * driver sent their documents?". `verified` is returned alongside so the badge
 * can colour by review progress without a second pass.
 */
export const getDocStatus = (docs: Driver['documents'], vehicleType?: string | null) => {
  const required = getVehicleRequirements(vehicleType).documents;
  const statuses = required.map((slot) => docs[slot.id as keyof typeof docs] ?? 'not_uploaded');
  return {
    total: statuses.length,
    submitted: statuses.filter((s) => s !== 'not_uploaded').length,
    verified: statuses.filter((s) => s === 'verified').length,
  };
};

export const getAvatarColor = (name: string) => {
  const colors = [
    'bg-blue-600',
    'bg-violet-600',
    'bg-rose-600',
    'bg-amber-600',
    'bg-emerald-600',
    'bg-cyan-600',
    'bg-fuchsia-600',
    'bg-sky-600',
  ];
  const idx = name.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) % colors.length;
  return colors[idx];
};

export const getVehicleIcon = (type: string, cls = 'w-3.5 h-3.5') => {
  switch (type) {
    case 'bicycle': return <BicycleIcon className={cls} />;
    case 'bike': return <BikeIcon className={cls} />;
    case 'car': return <CarIcon className={cls} />;
    case 'van': return <VanIcon className={cls} />;
    case 'truck': return <TruckIcon className={cls} />;
    default: return <CarIcon className={cls} />;
  }
};

export const getVehicleLabel = (type: string) => {
  switch (type) {
    case 'bicycle': return 'Bicycle';
    case 'bike': return 'Motorbike';
    case 'car': return 'Car';
    case 'van': return 'Van';
    case 'truck': return 'Truck';
    default: return type ? type.charAt(0).toUpperCase() + type.slice(1) : '';
  }
};

/** Display names for the fuel-type keys drivers pick (`gas` → "Gasoline"). */
const FUEL_LABELS: Record<string, string> = {
  gas:      'Gasoline',
  diesel:   'Diesel',
  electric: 'Electric',
  hybrid:   'Hybrid',
  lpg:      'LPG',
};

export const getFuelLabel = (fuel: string | null | undefined): string =>
  fuel ? FUEL_LABELS[fuel] ?? fuel.charAt(0).toUpperCase() + fuel.slice(1) : '';
