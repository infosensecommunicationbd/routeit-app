import React from 'react';
import type {
  CustomerDeliveryType,
  CustomerOrderPriority,
  CustomerServiceType,
} from '../../orderData';
import type { ServiceConfig, StepKey } from './types';
import { HANDLING_OPTIONS, REPORTING_TAGS } from '../../../../../components/common/tagCatalog';

/* ------------------------------------------------------------------ */
/*  Service catalog                                                    */
/* ------------------------------------------------------------------ */

export const SERVICE_CATALOG: ServiceConfig[] = [
  {
    id: 'package',
    label: 'Send a package',
    tagline: 'Anywhere, fast',
    description: 'Boxes, gifts, electronics - under 20kg',
    defaultDelivery: 'standard',
    routesTo: 'driver',
    itemMode: 'list',
    iconBg: 'bg-blue-50',
    iconColor: 'text-blue-600',
    gradient: 'from-blue-500 via-blue-500 to-indigo-500',
    image: '/assets/Customer module  image/Add order image/Parcel.png',
    icon: (
      <svg className="h-20 w-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
    ),
  },
  {
    id: 'documents',
    label: 'Send documents',
    tagline: 'Same-day delivery',
    description: 'Contracts, IDs, sensitive papers',
    defaultDelivery: 'express',
    routesTo: 'driver',
    itemMode: 'description',
    iconBg: 'bg-violet-50',
    iconColor: 'text-violet-600',
    gradient: 'from-violet-500 via-purple-500 to-fuchsia-500',
    image: '/assets/Customer module  image/Add order image/Parcel documents.png',
    icon: (
      <svg className="h-20 w-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
    ),
  },
  {
    id: 'food',
    label: 'Order food',
    tagline: 'From a restaurant',
    description: 'Restaurant pickup and delivery',
    defaultDelivery: 'express',
    routesTo: 'merchant',
    itemMode: 'list',
    iconBg: 'bg-orange-50',
    iconColor: 'text-orange-600',
    gradient: 'from-orange-500 via-amber-500 to-red-500',
    image: '/assets/Customer module  image/Add order image/Order food.png',
    icon: (
      <svg className="h-20 w-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 11h18M5 11V8a3 3 0 013-3h8a3 3 0 013 3v3M6 11l1.5 8.5A2 2 0 009.475 21h5.05a2 2 0 001.974-1.5L18 11M9 7V5m6 2V5" /></svg>
    ),
  },
  {
    id: 'grocery',
    label: 'Grocery run',
    tagline: 'We shop, you relax',
    description: 'A driver will buy your list',
    defaultDelivery: 'same_day',
    routesTo: 'merchant',
    itemMode: 'list',
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
    gradient: 'from-emerald-500 via-emerald-500 to-teal-500',
    image: '/assets/Customer module  image/Add order image/Grocery run.png',
    icon: (
      <svg className="h-20 w-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 7h14l-1.5 11a2 2 0 01-2 1.75h-7a2 2 0 01-2-1.75L5 7zM8 7V5a4 4 0 018 0v2" /></svg>
    ),
  },
  {
    id: 'bike_courier',
    label: 'Hire a bike',
    tagline: 'Quick & nimble',
    description: 'Up to 5kg - best for small loads',
    defaultDelivery: 'express',
    routesTo: 'driver',
    itemMode: 'description',
    iconBg: 'bg-cyan-50',
    iconColor: 'text-cyan-600',
    gradient: 'from-cyan-500 via-sky-500 to-blue-500',
    image: '/assets/Customer module  image/Add order image/Hire a bike.png',
    icon: (
      <svg className="h-20 w-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="6" cy="17" r="3" strokeWidth={1.5} /><circle cx="18" cy="17" r="3" strokeWidth={1.5} /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 17l3-7h6l-3 7M9 10l-2-3h-2M15 10l3-3" /></svg>
    ),
  },
  {
    id: 'car_courier',
    label: 'Hire a car',
    tagline: 'Heavier loads',
    description: 'Furniture, appliances, multiple bags',
    defaultDelivery: 'standard',
    routesTo: 'driver',
    itemMode: 'description',
    iconBg: 'bg-indigo-50',
    iconColor: 'text-indigo-600',
    gradient: 'from-indigo-500 via-indigo-500 to-blue-600',
    image: '/assets/Customer module  image/Add order image/Hire a car.png',
    icon: (
      <svg className="h-20 w-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 17H3v-6l2-5h10l3 5h3v6h-2M5 17h10" /></svg>
    ),
  },
];

export const SERVICE_BY_ID: Record<CustomerServiceType, ServiceConfig> = SERVICE_CATALOG.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<CustomerServiceType, ServiceConfig>,
);

// LEGACY FALLBACK ONLY — the wizard renders the merchant's configured
// types + real rates from /customer/delivery-rates (useCustomerDeliveryRates).
// These static labels/fees bridge loading and endpoint-unreachable states,
// and price nothing once the live rates land: the authoritative fee is
// always the server quote / the fetched per-type rate.
export const DELIVERY_TYPE_LABELS: Record<CustomerDeliveryType, string> = {
  standard: 'Standard',
  express: 'Express',
  scheduled: 'Scheduled',
  same_day: 'Same day',
};

export const DELIVERY_FEES: Record<CustomerDeliveryType, number> = {
  standard: 4.99,
  express: 9.99,
  scheduled: 6.99,
  same_day: 7.99,
};

export const PRIORITY_CONFIG: Record<CustomerOrderPriority, { label: string; color: string; dot: string }> = {
  normal: { label: 'Normal', color: 'text-gray-600 bg-gray-100', dot: 'bg-gray-400' },
  high: { label: 'High', color: 'text-amber-700 bg-amber-50', dot: 'bg-amber-500' },
  urgent: { label: 'Urgent', color: 'text-rose-700 bg-rose-50', dot: 'bg-rose-500' },
};

/* ------------------------------------------------------------------ */
/*  Wizard steps                                                       */
/* ------------------------------------------------------------------ */

// Step sequence mirrors the merchant Add Order flow
// (advancedCreate/constants.ts: Items → Customer → Options → Review). The
// customer has no "customer" to pick, so step 2 is "Delivery" (pickup +
// drop-offs), and the service-type choice is folded into the first
// "Items" step rather than living on its own screen — so the first thing
// the customer sees matches the merchant's items-first start.
export const STEPS: Array<{ key: StepKey; label: string; subtitle: string }> = [
  { key: 'details', label: 'Items', subtitle: 'What are you sending?' },
  { key: 'route', label: 'Delivery', subtitle: 'Pickup & destination' },
  { key: 'options', label: 'Options', subtitle: 'Speed & payment' },
  { key: 'review', label: 'Review', subtitle: 'Confirm & place' },
];

export const MAX_DROPOFFS = 10;

/** Shown above the Delivery step when "Place order" is pressed on a delivery
 *  draft that has no address yet: the wizard opens on that step instead of
 *  placing an order with nowhere to go. */
export const DRAFT_NEEDS_ADDRESS_MESSAGE = 'Add the delivery address to place this order.';

/**
 * Tag chips offered on the customer Review step. Drawn from the SAME shared
 * catalog the merchant wizard uses, so a tag means the same thing on both
 * surfaces.
 *
 * "Notify customer" is deliberately excluded: it's an internal merchant
 * workflow flag (notify *the customer*), which is meaningless — and confusing —
 * coming from the customer themselves. Everything else is a handling or
 * parcel-description hint the customer legitimately knows about their own order.
 */
export const CUSTOMER_TAG_PRESETS: string[] = [
  ...HANDLING_OPTIONS.map((h) => h.label),
  ...REPORTING_TAGS.filter((t) => t !== 'Notify customer'),
];

// Phase 2: the customer wizard field tokens now re-export the MERCHANT class
// strings from the shared canonical home so both create-order wizards render
// with the same visual language. These previously carried customer-specific
// values (rounded-xl / text-[13px] / gray-700 labels); the merchant tokens are
// the parity source of truth. Named re-exports keep every existing
// `import { INPUT_CLASS, ... } from './constants'` resolving unchanged.
export {
  inputClass as INPUT_CLASS,
  selectClass as SELECT_CLASS,
  labelClass as LABEL_CLASS,
  sectionCardClass as SECTION_CARD_CLASS,
} from '../../../../../components/common/orderWizard/tokens';
