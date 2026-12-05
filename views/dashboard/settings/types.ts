import { mockBusinessSettings } from '../../../data/mockDashboardData';

export type SettingsTab =
  | 'profile'
  | 'locations'
  | 'users'
  | 'integrations'
  | 'notifications'
  | 'authentication'
  | 'delivery'
  | 'banners'
  | 'rewards'
  | 'branding'
  | 'billing';

export type PricingStrategy = 'flat' | 'distance' | 'zones' | 'package_size' | 'hybrid';

export type OperatingHours = { open: string; close: string; closed: boolean };

export type UiLocation = typeof mockBusinessSettings.locations[0];

export type LocationDraft = {
  id: string;
  name: string;
  address: string;
  phone: string;
  isActive: boolean;
  locationType: 'warehouse' | 'delivery_hub' | 'pickup_point' | 'hub_and_pickup';
  deliveryRadius: number;
  assignedDrivers: string[];
  autoAssign: boolean;
  coordinates?: { lat: number; lng: number } | null;
  operatingHours: Record<string, OperatingHours>;
  holidays: Array<{ date: string; label: string; closed: boolean; open?: string; close?: string }>;
};
