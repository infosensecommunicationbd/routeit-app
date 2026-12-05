import type { VerificationStepId } from './types';

/*
 * The verification flow's step order. Each step collects the onboarding
 * requirements the backend files under one Settings tab (`requirement.tab`),
 * so the grouping can't drift from what the server actually checks.
 */

export interface VerificationStepDef {
  id: VerificationStepId;
  path: string;
  /** Short label for the rail. */
  label: string;
  /** Page title once the step is open. */
  title: string;
  description: string;
  /** `requirement.tab` values this step is responsible for. */
  tabs: string[];
}

export const VERIFICATION_STEPS: VerificationStepDef[] = [
  {
    id: 'details',
    path: '/driver/verify/details',
    label: 'Your details',
    title: 'Tell us who you are',
    description: 'Your name and phone number go on every delivery. Your home location is your route starting point and a map fallback when your GPS is off.',
    tabs: ['profile'],
  },
  {
    id: 'vehicle',
    path: '/driver/verify/vehicle',
    label: 'Vehicle & documents',
    title: 'Your vehicle and paperwork',
    description: 'What you drive, photos of it, and the identity documents that apply to your vehicle type.',
    tabs: ['vehicle'],
  },
  {
    id: 'payout',
    path: '/driver/verify/payout',
    label: 'Payout account',
    title: 'Where to send your earnings',
    description: 'Add at least one payout method. You can add more or change the default later in Settings.',
    tabs: ['bank-accounts'],
  },
  {
    id: 'review',
    path: '/driver/verify/review',
    label: 'Review',
    title: 'Merchant review',
    description: 'Once everything above is in, the merchant checks it and verifies your account.',
    tabs: [],
  },
];

export const VERIFICATION_SUPPORT_PATH = '/driver/verify/support';

/** How often the review step re-reads the verdict, so the moment the merchant
 *  verifies the account the flow hands over to the dashboard by itself. */
export const VERIFICATION_POLL_MS = 30_000;
