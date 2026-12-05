import React from 'react';
import { VERIFICATION_STEPS } from '../constants';
import { stepById, stepIndex } from '../helpers';
import type { VerificationStepId, VerificationStepState } from '../types';

/*
 * Title block for one step: which stop this is, what it's for, and the exact
 * requirements it clears — so the driver knows what "done" means before they
 * touch a field.
 */

interface Props {
  stepId: VerificationStepId;
  state: VerificationStepState | undefined;
}

const StepHeading: React.FC<Props> = ({ stepId, state }) => {
  const step = stepById(stepId);
  const ownSteps = VERIFICATION_STEPS.filter((s) => s.id !== 'review');
  const position = stepIndex(stepId);
  const eyebrow = stepId === 'review' ? 'Final step' : `Step ${position + 1} of ${ownSteps.length}`;

  return (
    <header className="mb-5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2548AB]">{eyebrow}</p>
      <h1 className="mt-1 text-xl font-bold text-gray-900">{step.title}</h1>
      <p className="mt-1 max-w-2xl text-[12px] text-gray-600">{step.description}</p>
      {state && state.requirements.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="What this step needs">
          {state.requirements.map((r) => (
            <li
              key={r.key}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                r.done
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-gray-200 bg-white text-gray-700'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${r.done ? 'bg-emerald-500' : 'bg-gray-300'}`} aria-hidden="true" />
              {r.label}
              {r.done && <span className="sr-only"> (done)</span>}
            </li>
          ))}
        </ul>
      )}
    </header>
  );
};

export default StepHeading;
