import React from 'react';
import { Link } from 'react-router-dom';
import { adjacentSteps } from '../helpers';
import type { VerificationStepId } from '../types';

/*
 * Back / Continue footer. Continue never blocks on an unfinished step — every
 * card above it saves itself, and the rail shows what's still owed — so a
 * driver who wants to add the payout account first can.
 */

interface Props {
  stepId: VerificationStepId;
}

const ArrowRight: React.FC = () => (
  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
  </svg>
);

const StepNav: React.FC<Props> = ({ stepId }) => {
  const { previous, next } = adjacentSteps(stepId);
  if (!previous && !next) return null;

  return (
    <nav aria-label="Step navigation" className="mt-6 flex items-center justify-between gap-3 border-t border-gray-200 pt-4">
      {previous ? (
        <Link
          to={previous.path}
          className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-[12px] font-medium text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2548AB]"
        >
          Back
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link
          to={next.path}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-5 py-2 text-[12px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1a3278] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2548AB]"
        >
          {next.id === 'review' ? 'Go to review' : `Continue to ${next.label.toLowerCase()}`}
          <ArrowRight />
        </Link>
      )}
    </nav>
  );
};

export default StepNav;
