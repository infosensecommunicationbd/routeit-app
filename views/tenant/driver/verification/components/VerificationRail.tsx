import React from 'react';
import { Link } from 'react-router-dom';
import type { DriverOnboarding } from '../../../../../services/driverApp';
import { VERIFICATION_STEPS, VERIFICATION_SUPPORT_PATH } from '../constants';
import type { VerificationStepId, VerificationStepState } from '../types';

/*
 * The flow's map: every step as a stop on one vertical route line, with the
 * backend's requirements ticked underneath each stop. A driver can jump to
 * any stop — the order is a suggestion, the ticks are the truth.
 *
 * Below `lg` the same steps collapse to a horizontal strip so the form is
 * never pushed below the fold on a phone.
 */

interface Props {
  onboarding: DriverOnboarding | null;
  steps: VerificationStepState[];
  activeStep: VerificationStepId | null;
}

const TickIcon: React.FC<{ className?: string }> = ({ className = 'h-3 w-3' }) => (
  <svg className={className} fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
);

const NODE_CLS: Record<VerificationStepState['status'], string> = {
  done: 'border-emerald-500 bg-emerald-500 text-white',
  todo: 'border-gray-300 bg-white text-gray-600',
  waiting: 'border-amber-400 bg-amber-50 text-amber-600',
  queued: 'border-gray-200 bg-gray-50 text-gray-400',
};

const StepNode: React.FC<{ state: VerificationStepState; index: number; active: boolean }> = ({ state, index, active }) => (
  <span
    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold tabular-nums transition-colors ${NODE_CLS[state.status]} ${
      active && state.status === 'todo' ? 'border-[#2548AB] text-[#2548AB] ring-4 ring-[#2548AB]/10' : ''
    }`}
    aria-hidden="true"
  >
    {state.status === 'done' ? (
      <TickIcon />
    ) : state.status === 'waiting' ? (
      <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500 motion-reduce:animate-none" />
    ) : (
      index + 1
    )}
  </span>
);

const statusWord = (status: VerificationStepState['status']): string =>
  status === 'done' ? 'Done' : status === 'waiting' ? 'In review' : status === 'queued' ? 'After your steps' : 'To do';

const VerificationRail: React.FC<Props> = ({ onboarding, steps, activeStep }) => {
  const done = onboarding?.completed_count ?? 0;
  const total = onboarding?.total_count ?? 0;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const byId = new Map(steps.map((s) => [s.id, s]));

  return (
    <nav aria-label="Verification steps" className="rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-100 px-5 py-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[13px] font-semibold text-gray-900">Set up your account</h2>
          <span className="text-[11px] font-semibold tabular-nums text-gray-600">{done}/{total}</span>
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Requirements completed">
          <div className="h-full rounded-full bg-[#2548AB] transition-all duration-500 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* Phone: one horizontal strip of stops. */}
      <ol className="flex gap-1 overflow-x-auto px-3 py-2 lg:hidden">
        {VERIFICATION_STEPS.map((step, index) => {
          const state = byId.get(step.id);
          if (!state) return null;
          const active = step.id === activeStep;
          return (
            <li key={step.id} className="shrink-0">
              <Link
                to={step.path}
                aria-current={active ? 'step' : undefined}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
                  active ? 'bg-[#2548AB]/8 text-[#2548AB]' : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <StepNode state={state} index={index} active={active} />
                {/* Its own element, so the label is a sentence of its own and
                    "Your details" keeps its capital after the step number. */}
                <span>{step.label}</span>
              </Link>
            </li>
          );
        })}
      </ol>

      {/* Desktop: the full route with the requirements under each stop. */}
      <ol className="hidden px-5 py-2 lg:block">
        {VERIFICATION_STEPS.map((step, index) => {
          const state = byId.get(step.id);
          if (!state) return null;
          const active = step.id === activeStep;
          const last = index === VERIFICATION_STEPS.length - 1;
          return (
            <li key={step.id} className="relative flex gap-3 pb-1">
              {/* The route line between stops. */}
              {!last && <span aria-hidden="true" className="absolute left-3 top-8 bottom-0 w-px bg-gray-200" />}
              <div className="relative pt-2.5">
                <StepNode state={state} index={index} active={active} />
              </div>
              <div className="min-w-0 flex-1 py-2">
                <Link
                  to={step.path}
                  aria-current={active ? 'step' : undefined}
                  className={`-mx-2 flex items-center justify-between gap-2 rounded-lg px-2 py-1 transition-colors hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2548AB] ${
                    active ? 'bg-[#2548AB]/8' : ''
                  }`}
                >
                  <span className={`truncate text-[12px] font-semibold ${active ? 'text-[#2548AB]' : 'text-gray-900'}`}>{step.label}</span>
                  <span className={`shrink-0 text-[10px] font-medium ${state.status === 'done' ? 'text-emerald-600' : state.status === 'waiting' ? 'text-amber-600' : 'text-gray-400'}`}>
                    {statusWord(state.status)}
                  </span>
                </Link>
                {state.requirements.length > 0 && (
                  <ul className="mt-1 space-y-1">
                    {state.requirements.map((r) => (
                      <li key={r.key} className="flex items-start gap-2 text-[11px]">
                        <span
                          className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                            r.done ? 'border-emerald-200 bg-emerald-500 text-white' : 'border-gray-300 bg-white text-transparent'
                          }`}
                          aria-hidden="true"
                        >
                          {r.done && <TickIcon className="h-2.5 w-2.5" />}
                        </span>
                        <span className={r.done ? 'text-gray-400 line-through' : 'text-gray-600'}>{r.label}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="border-t border-gray-100 px-5 py-3">
        <p className="text-[11px] text-gray-500">
          Stuck on a step?{' '}
          <Link to={VERIFICATION_SUPPORT_PATH} className="font-semibold text-[#2548AB] hover:underline">
            Contact support
          </Link>
        </p>
      </div>
    </nav>
  );
};

export default VerificationRail;
