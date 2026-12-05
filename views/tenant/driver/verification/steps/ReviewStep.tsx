import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import OnboardingChecklist from '../../settings/components/OnboardingChecklist';
import { useDriverOnboarding } from '../../system/DriverOnboardingContext';
import StepHeading from '../components/StepHeading';
import StepNav from '../components/StepNav';
import { VERIFICATION_STEPS } from '../constants';
import { useVerificationSteps } from '../DriverVerificationLayout';

/*
 * Final step — the whole checklist in one place, and the honest state of the
 * merchant's review. Nothing to fill in here: outstanding items link back to
 * the step that collects them, and the shell polls the verdict so the driver
 * is taken into the app as soon as they're verified.
 */
const ReviewStep: React.FC = () => {
  const navigate = useNavigate();
  const { steps } = useVerificationSteps();
  const { onboarding, error, refresh } = useDriverOnboarding();
  const [checking, setChecking] = useState(false);

  // The checklist's "Finish this step" buttons name a Settings tab; send the driver to
  // the step that owns that tab instead.
  const goToTab = (tab: string) => {
    const step = VERIFICATION_STEPS.find((s) => s.tabs.includes(tab)) ?? VERIFICATION_STEPS[0];
    navigate(step.path);
  };

  const checkNow = async () => {
    setChecking(true);
    try { await refresh(); } finally { setChecking(false); }
  };

  const awaitingReview = !!onboarding?.awaiting_review;

  return (
    <div>
      <StepHeading stepId="review" state={steps.find((s) => s.id === 'review')} />

      {awaitingReview && (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-amber-300 bg-white" aria-hidden="true">
              <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500 motion-reduce:animate-none" />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-amber-900">You've submitted everything</p>
              <p className="mt-0.5 text-[11px] text-amber-800">
                The merchant reviews your details, vehicle and documents — usually within 24 hours. You'll be taken into the app automatically the moment they verify you; there's nothing else to do here.
              </p>
            </div>
          </div>
        </div>
      )}

      {onboarding && <OnboardingChecklist onboarding={onboarding} onGoToTab={goToTab} />}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void checkNow()}
          disabled={checking}
          className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-[12px] font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2548AB]"
        >
          {checking ? 'Checking…' : 'Check status now'}
        </button>
        <p className="text-[11px] text-gray-500" role="status">
          {error ? `We couldn't check your status: ${error}` : 'Checked automatically every 30 seconds.'}
        </p>
      </div>

      <StepNav stepId="review" />
    </div>
  );
};

export default ReviewStep;
