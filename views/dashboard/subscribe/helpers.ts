import type { SessionPlan } from '../../../services/planFeatures';

export interface LockCopy {
  /** Which situation the merchant is in — drives the progress strip. */
  stage: 'first_plan' | 'trial_ended' | 'lapsed';
  heading: string;
  body: string;
}

/**
 * What the pricing step says, by why the merchant is on it.
 *
 * A brand-new merchant and one whose subscription lapsed need different
 * sentences: the first is being welcomed, the second is being told what
 * happened and that nothing was lost.
 */
export function lockCopy(plan: SessionPlan | null, businessName: string): LockCopy {
  if (!plan || plan.has_subscription === false) {
    return {
      stage: 'first_plan',
      heading: 'Choose a plan to open your dashboard',
      body: businessName
        ? `Your ${businessName} workspace is ready. Pick the plan that fits and you can start dispatching straight away.`
        : 'Your workspace is ready. Pick the plan that fits and you can start dispatching straight away.',
    };
  }

  // Mirrors the server's "ended during trial": the only period on record was
  // the trial (a lapsed trial's period end is its trial end), or the row
  // still says trialing past its end date.
  const trialEnded = plan.status === 'trialing'
    || (plan.trial_ends_at !== null
      && plan.current_period_end !== null
      && plan.trial_ends_at >= plan.current_period_end);
  if (trialEnded) {
    return {
      stage: 'trial_ended',
      heading: 'Your free trial has ended',
      body: 'Subscribe to keep using Routeit. Your orders, drivers and customers are saved and will be right where you left them.',
    };
  }

  return {
    stage: 'lapsed',
    heading: 'Your subscription has ended',
    body: plan.access_message ?? 'Subscribe again to reopen your dashboard. Your data is saved and waiting.',
  };
}
