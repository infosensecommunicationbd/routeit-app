import type { DriverOnboarding } from '../../../../services/driverApp';

/**
 * What inside driver Settings needs the driver's action, per Settings tab.
 * One rule, read by both the inner tab bar and the sidebar's Settings entry,
 * so the parent never disagrees with the tabs underneath it.
 */

export type VehicleReviewStatus = 'pending' | 'verified' | 'rejected' | null | undefined;

/** A rejected vehicle is the driver's move — update and resubmit. Pending and
 *  approved are informational, not issues. */
export const vehicleNeedsAttention = (status: VehicleReviewStatus): boolean => status === 'rejected';

/**
 * Settings tab id → what needs doing there. Sources:
 *  - every outstanding onboarding requirement the driver can action (a
 *    missing or rejected document, too few vehicle photos, no payout account,
 *    no home location…) under the tab the backend says fixes it;
 *  - a rejected vehicle, which the checklist alone words as "not done".
 * Merchant verification is skipped — that's waiting on the merchant.
 */
export function settingsTabIssues(
  onboarding: DriverOnboarding | null | undefined,
  vehicleStatus: VehicleReviewStatus,
): Partial<Record<string, string>> {
  const issues: Partial<Record<string, string>> = {};
  for (const r of onboarding?.requirements ?? []) {
    if (r.done || r.blocked_by_review) continue;
    issues[r.tab] = issues[r.tab] ? `${issues[r.tab]}, ${r.label.toLowerCase()}` : r.label;
  }
  if (vehicleNeedsAttention(vehicleStatus)) {
    issues.vehicle = 'Your vehicle was rejected — update and resubmit it';
  }
  return issues;
}

/** Sidebar tooltip / screen-reader text for the Settings dot, or null when
 *  nothing in Settings needs attention. */
export const settingsAttentionLabel = (
  onboarding: DriverOnboarding | null | undefined,
  vehicleStatus: VehicleReviewStatus,
): string | null => {
  const issues = Object.values(settingsTabIssues(onboarding, vehicleStatus));
  return issues.length > 0 ? `Needs attention: ${issues.join('; ')}` : null;
};
