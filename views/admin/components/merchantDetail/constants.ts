import type { MerchantSummary } from '../../../../services/auth';
import type { MerchantDetail } from '../../../../services/adminMerchants';
import { formatAdminDateTime } from '../../formatters';

export type DetailTab = 'overview' | 'activity' | 'plan' | 'drivers' | 'customers' | 'delivery' | 'lifecycle';

/**
 * Tidy a free-form plan tier string for display.
 *
 * The hardcoded `planTiers` / `planLimits` that used to live here were sample
 * data — four invented tiers with invented prices, rendered in the console
 * behind a "Sample" badge because no billing system existed. The plan catalog
 * replaced them: plans are rows an admin creates, and their limits come from
 * the API.
 *
 * This helper survives only because the merchant detail endpoint still returns
 * a legacy free-form `plan.tier` string. It formats whatever it is given
 * rather than snapping it to a fixed list — a tier this file has never heard
 * of is the normal case now, not a fallback.
 */
export function normalizePlanTier(raw: string | undefined | null): string {
  if (!raw) return 'No plan';
  const value = String(raw).trim();
  if (!value) return 'No plan';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export const ACTIVITY_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'login', label: 'Sign in' },
  { value: 'profile.updated', label: 'Profile updated' },
  { value: 'order.created', label: 'Order created' },
  { value: 'merchant.status_changed', label: 'Merchant status changed' },
];

export function formatActivityTimestamp(timestamp: string): string {
  if (!timestamp) return '';
  return formatAdminDateTime(timestamp, timestamp);
}

/** Editable business-profile fields surfaced in the Edit panel. */
export interface ProfileDraft {
  name: string;
  domain: string;
  contact_email: string;
  contact_phone: string;
  address: string;
  website: string;
  timezone: string;
  currency: string;
  language: string;
}

export function buildProfileDraft(
  detail: MerchantDetail | null,
  merchant: MerchantSummary,
): ProfileDraft {
  const profile = detail?.merchant;
  return {
    name: profile?.name ?? merchant.name ?? '',
    domain: profile?.domain ?? merchant.domain ?? '',
    contact_email: profile?.contact_email ?? '',
    contact_phone: profile?.contact_phone ?? '',
    address: profile?.address ?? '',
    website: profile?.website ?? '',
    timezone: profile?.timezone ?? '',
    currency: profile?.currency ?? '',
    language: profile?.language ?? '',
  };
}
