import type { DriverOnboardingRequirement } from '../../../../services/driverApp';

export type VerificationStepId = 'details' | 'vehicle' | 'payout' | 'review';

export type VerificationStepStatus =
  /** Every requirement in the step is met. */
  | 'done'
  /** The driver still owes something here. */
  | 'todo'
  /** Nothing for the driver to do — the merchant is reviewing. */
  | 'waiting'
  /** Queued behind the driver's own outstanding steps. */
  | 'queued';

export interface VerificationStepState {
  id: VerificationStepId;
  status: VerificationStepStatus;
  requirements: DriverOnboardingRequirement[];
}
