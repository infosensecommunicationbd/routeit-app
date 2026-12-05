/**
 * Single source for referral status BADGE TONES (text/bg/border classes).
 *
 * The driver Referrals view and the merchant driver-payouts Referrals tab both
 * render referral status pills with the exact same colour language — this keeps
 * that in one place. Each surface still owns its own LABEL wording (drivers see
 * "Awaiting first delivery", merchants see "Pending"), so labels are passed in
 * per-audience at the call site, not here.
 */

export type ReferralStatus = 'pending' | 'completed' | 'rewarded';

export interface ReferralStatusTone {
  text: string;
  bg: string;
  border: string;
}

const TONES: Record<ReferralStatus, ReferralStatusTone> = {
  // 'pending' means the reward is waiting on the invited driver's first
  // delivery, not on anyone's approval.
  pending:   { text: 'text-amber-700',   bg: 'bg-amber-50',   border: 'border-amber-200' },
  completed: { text: 'text-blue-700',    bg: 'bg-blue-50',    border: 'border-blue-200' },
  rewarded:  { text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
};

/** Resolve the badge tone for a referral status, falling back to the pending
 *  tone for any unknown value so a new backend status never renders unstyled. */
export function referralStatusTone(status: string): ReferralStatusTone {
  return TONES[status as ReferralStatus] ?? TONES.pending;
}
