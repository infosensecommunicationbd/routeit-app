import React from 'react';
import { SetupCheckIcon, SetupStepIcon } from './parts';
import type { ResolvedSetupStep } from './steps';

/**
 * The small card that stays in the corner once the guide has walked the
 * merchant to the place and stepped aside.
 *
 * While they do the step it offers the way back ("Show me again"). When the
 * store really has the thing, it says so and offers the next step, so setup
 * reads as one continuous walk and not a list to keep coming back to.
 *
 * It sits below the dashboard's dialogs on purpose: an open form covers it.
 */
export const SetupResumeCard: React.FC<{
  step: ResolvedSetupStep;
  /** "Step 2 of 15": where this step sits among all of them. */
  eyebrow: string;
  /** The step to offer next, when one is left. */
  nextStep: ResolvedSetupStep | null;
  /** Every required step is done. */
  storeComplete: boolean;
  onShowAgain: () => void;
  onContinue: () => void;
  /** Carry on to the next step without doing this one. Absent at the end of the walk. */
  onNextStep?: () => void;
  onClose: () => void;
}> = ({ step, eyebrow, nextStep, storeComplete, onShowAgain, onContinue, onNextStep, onClose }) => {
  const done = step.done;
  // With the store set up, a remaining optional step is an offer, not a "next".
  const offerNext = done && nextStep !== null && !(storeComplete && step.required);

  return (
    <aside
      aria-label="Setup guide"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-40 w-[300px] max-w-[calc(100vw-2rem)] rounded-2xl border border-gray-200 bg-white p-3.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="flex items-start gap-3">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${done
            ? 'bg-emerald-600 text-white'
            : 'bg-[#2548AB]/10 text-[#2548AB] dark:bg-blue-500/15 dark:text-blue-300'}`}
        >
          {done ? <SetupCheckIcon className="h-4 w-4" /> : <SetupStepIcon d={step.icon} className="h-[18px] w-[18px]" />}
        </span>

        <div className="min-w-0 flex-1">
          {done ? (
            <>
              <p className="text-[13px] font-semibold leading-snug text-gray-900 dark:text-slate-100">{step.doneLabel}</p>
              <p className="mt-0.5 text-[12px] leading-snug text-gray-500 dark:text-slate-400">
                {storeComplete && step.required ? (
                  <span>Your store is set up. Every required step is done.</span>
                ) : nextStep ? (
                  <>
                    <span>Next: </span>
                    <span className="font-medium text-gray-700 dark:text-slate-200">{nextStep.title}</span>
                  </>
                ) : (
                  <span>That was the last step.</span>
                )}
              </p>
            </>
          ) : (
            <>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#2548AB] dark:text-blue-300">
                <span>{eyebrow}</span>
                {!step.required && <span className="text-slate-400 dark:text-slate-500"> · optional</span>}
              </p>
              <p className="text-[13px] font-semibold leading-snug text-gray-900 dark:text-slate-100">{step.title}</p>
              <p className="mt-0.5 text-[12px] leading-snug text-gray-500 dark:text-slate-400">
                We will tick this off as soon as it is done.
              </p>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close the setup guide"
          title="Close the setup guide"
          className="-mr-1 -mt-1 rounded-lg p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>

      <div className="mt-3 flex items-center justify-end gap-2">
        {offerNext ? (
          <>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-[12px] font-semibold text-gray-600 transition-colors hover:bg-gray-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Not now
            </button>
            <button
              type="button"
              onClick={onContinue}
              className="rounded-lg bg-[#2548AB] px-3.5 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
            >
              Continue
            </button>
          </>
        ) : done ? (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#2548AB] px-3.5 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
          >
            Done
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onShowAgain}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-[12px] font-semibold text-gray-700 transition-colors hover:bg-gray-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Show me again
            </button>
            {onNextStep && (
              <button
                type="button"
                onClick={onNextStep}
                className="rounded-lg bg-[#2548AB] px-3.5 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
              >
                Next step
              </button>
            )}
          </>
        )}
      </div>
    </aside>
  );
};

export default SetupResumeCard;
