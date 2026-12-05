import type { DriverOnboarding, DriverOnboardingRequirement } from '../../../../services/driverApp';
import { VERIFICATION_STEPS, type VerificationStepDef } from './constants';
import type { VerificationStepId, VerificationStepState } from './types';

/**
 * Sorts the backend's requirement list into the flow's steps. Requirements
 * the driver can't action (merchant verification) always belong to the
 * review step regardless of the tab they name; anything filed under a tab no
 * step claims is also parked on review so it can never silently vanish.
 */
export const groupRequirements = (onboarding: DriverOnboarding | null): VerificationStepState[] => {
  const requirements = onboarding?.requirements ?? [];
  const claimed = new Set<DriverOnboardingRequirement>();

  const own = VERIFICATION_STEPS.filter((s) => s.id !== 'review').map((step) => {
    const mine = requirements.filter((r) => !r.blocked_by_review && step.tabs.includes(r.tab));
    mine.forEach((r) => claimed.add(r));
    return { step, requirements: mine };
  });
  const reviewReqs = requirements.filter((r) => !claimed.has(r));
  const outstandingOwn = own.some(({ requirements: rs }) => rs.some((r) => !r.done));

  const states: VerificationStepState[] = own.map(({ step, requirements: rs }) => ({
    id: step.id,
    status: rs.every((r) => r.done) ? 'done' : 'todo',
    requirements: rs,
  }));
  states.push({
    id: 'review',
    status: reviewReqs.every((r) => r.done) ? 'done' : outstandingOwn ? 'queued' : 'waiting',
    requirements: reviewReqs,
  });
  return states;
};

/** The step a driver should land on: the first one they still owe, else review. */
export const firstOutstandingStep = (states: VerificationStepState[]): VerificationStepDef => {
  const next = states.find((s) => s.status === 'todo');
  return stepById(next?.id ?? 'review');
};

export const stepById = (id: VerificationStepId): VerificationStepDef =>
  VERIFICATION_STEPS.find((s) => s.id === id) ?? VERIFICATION_STEPS[0];

export const stepIndex = (id: VerificationStepId): number => VERIFICATION_STEPS.findIndex((s) => s.id === id);

/** Neighbours for the step footer's Back / Continue buttons. */
export const adjacentSteps = (id: VerificationStepId): { previous: VerificationStepDef | null; next: VerificationStepDef | null } => {
  const i = stepIndex(id);
  return {
    previous: i > 0 ? VERIFICATION_STEPS[i - 1] : null,
    next: i >= 0 && i < VERIFICATION_STEPS.length - 1 ? VERIFICATION_STEPS[i + 1] : null,
  };
};
