import React from 'react';
import BankAccountsTab from '../../settings/BankAccountsTab';
import StepHeading from '../components/StepHeading';
import StepNav from '../components/StepNav';
import { useVerificationSteps } from '../DriverVerificationLayout';

/*
 * Step 3 — a payout account. The Settings > Bank accounts tab is self-
 * contained (it loads, adds and removes accounts itself and re-reads the
 * onboarding verdict after each change), so it is reused whole.
 */
const PayoutStep: React.FC = () => {
  const { steps } = useVerificationSteps();

  return (
    <div>
      <StepHeading stepId="payout" state={steps.find((s) => s.id === 'payout')} />
      <BankAccountsTab />
      <StepNav stepId="payout" />
    </div>
  );
};

export default PayoutStep;
