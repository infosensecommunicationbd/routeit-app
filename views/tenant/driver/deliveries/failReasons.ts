/** Reasons a driver can give when marking a delivery failed. The label is what
 *  is sent to the API as `reason` (max 120 characters, shown to the merchant). */
export const DRIVER_FAIL_REASONS = [
  { key: 'customer_unreachable', label: 'Customer unreachable' },
  { key: 'address_wrong', label: 'Wrong or incomplete address' },
  { key: 'customer_refused', label: 'Customer refused the order' },
  { key: 'no_access', label: 'Could not access the building' },
  { key: 'other', label: 'Other' },
] as const;

export type DriverFailReasonKey = (typeof DRIVER_FAIL_REASONS)[number]['key'];

/** The reason that must be explained in the notes. */
export const DRIVER_FAIL_OTHER_KEY: DriverFailReasonKey = 'other';

/** API limit for `notes`. */
export const DRIVER_FAIL_NOTES_MAX = 500;

export function driverFailReasonLabel(key: DriverFailReasonKey): string {
  return DRIVER_FAIL_REASONS.find((r) => r.key === key)?.label ?? 'Other';
}
