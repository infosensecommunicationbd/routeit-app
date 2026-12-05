import React from 'react';
import { accentButtonClass, secondaryButtonClass } from './tokens';

export interface OrderWizardStep {
  key: string;
  label: string;
}

export interface OrderWizardHeaderBarProps {
  /** Rendered as the header title (merchant passes an edit/create expression). */
  title: React.ReactNode;
  steps: OrderWizardStep[];
  stepIndex: number;
  onJumpToStep: (idx: number) => void;
  /** Whether a given step index can be jumped to (merchant: `idx <= stepIndex || idx === stepIndex + 1`). */
  canJumpTo: (idx: number) => boolean;
  /** Back-arrow affordance (top-left). */
  onBack: () => void;
  /** Close affordance (top-right X). */
  onClose: () => void;
  showPrevious: boolean;
  onPrevious: () => void;
  isLastStep: boolean;
  onContinue: () => void;
  submit: {
    label: React.ReactNode;
    onSubmit: () => void;
    isSubmitting: boolean;
    disabled: boolean;
  };
  /** Optional map-toggle pill + divider (route/options/review steps). */
  mapToggle?: {
    eligible: boolean;
    active: boolean;
    onToggle: () => void;
  };
  /** Hide the centered stepper (merchant hides it while the side-map is open). */
  hideStepper: boolean;
  /** Render the Previous / Continue / submit cluster in the top bar. Defaults
   *  to true. The merchant wizard sets this false and renders those actions in
   *  a pinned footer bar instead (OrderWizardFooterBar); the map toggle + close
   *  stay in the header regardless. */
  showActions?: boolean;
}

// Shared, prop-driven wizard top bar — back / doc icon / title, the centered
// stepper, the Previous / Continue / submit cluster, an optional show-map
// toggle, and close. Extracted from the merchant advanced create-order wizard
// with no hook coupling so a later phase can reshape the customer wizard onto
// the same shell.
export const OrderWizardHeaderBar: React.FC<OrderWizardHeaderBarProps> = ({
  title,
  steps,
  stepIndex,
  onJumpToStep,
  canJumpTo,
  onBack,
  onClose,
  showPrevious,
  onPrevious,
  isLastStep,
  onContinue,
  submit,
  mapToggle,
  hideStepper,
  showActions = true,
}) => {
  return (
    <div className="border-b border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex w-full items-center gap-4 px-5 py-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to orders"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 transition-all hover:bg-gray-100 hover:text-gray-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
            title="Back to orders"
          >
            <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <div aria-hidden="true" className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2548AB]/10 text-[#2548AB] sm:flex dark:bg-blue-500/15 dark:text-blue-300">
            <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h1 className="truncate text-[16px] font-bold text-gray-900 dark:text-slate-100">
            {title}
          </h1>
        </div>
        {/* Centered stepper — its own middle column between the two equal-weight
            side clusters, so it sits in the middle of the bar. Hidden below xl and
            while the side-pane map is open. */}
        {!hideStepper && (
          <nav aria-label="Order steps" className="hidden shrink-0 lg:block">
            <ol className="flex items-center gap-1.5">
              {steps.map((s, idx) => {
                const isActive = idx === stepIndex;
                const isComplete = idx < stepIndex;
                const isClickable = canJumpTo(idx);
                return (
                  <li key={s.key} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!isClickable}
                      aria-current={isActive ? 'step' : undefined}
                      aria-label={`Step ${idx + 1}, ${s.label}${isComplete ? ', completed' : ''}`}
                      onClick={() => isClickable && onJumpToStep(idx)}
                      className={`flex shrink-0 items-center gap-2 border-b-2 pb-1 transition ${
                        isActive ? 'border-[#2548AB]' : 'border-transparent'
                      } ${isClickable ? '' : 'cursor-default'}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                          isActive
                            ? 'bg-[#2548AB] text-white'
                            : isComplete
                              ? 'bg-[#2548AB] text-white'
                              : 'bg-gray-100 text-gray-400 dark:bg-slate-700 dark:text-slate-400'
                        }`}
                      >
                        {isComplete ? (
                          <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        ) : (
                          idx + 1
                        )}
                      </span>
                      <span
                        className={`whitespace-nowrap text-[13px] font-semibold ${
                          isActive
                            ? 'text-gray-900 dark:text-slate-100'
                            : isComplete
                              ? 'text-gray-600 dark:text-slate-300'
                              : 'text-gray-400 dark:text-slate-500'
                        }`}
                      >
                        {s.label}
                      </span>
                    </button>
                    {idx < steps.length - 1 && (
                      <span aria-hidden="true" className="block h-px w-5 shrink-0 bg-gray-200 dark:bg-slate-700" />
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
        <div className="flex flex-1 items-center justify-end gap-2">
          {showActions && showPrevious && (
            <button
              type="button"
              onClick={onPrevious}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-semibold text-gray-700 transition-all hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Previous
            </button>
          )}
          {showActions && (!isLastStep ? (
            <button
              type="button"
              onClick={onContinue}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#2548AB] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
            >
              Continue
              <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          ) : (
            <button
              type="button"
              onClick={submit.onSubmit}
              disabled={submit.disabled}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#2548AB] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#1e3d8f] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submit.isSubmitting ? (
                <>
                  <svg aria-hidden="true" className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Creating...
                </>
              ) : (
                <>
                  <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  {submit.label}
                </>
              )}
            </button>
          ))}
          {/* Show map toggle (route / options / review only), then close. */}
          {mapToggle && mapToggle.eligible && (
            <>
              <div className="h-6 w-px shrink-0 bg-gray-200 dark:bg-slate-700" />
              <button
                type="button"
                onClick={mapToggle.onToggle}
                className={`shrink-0 ${mapToggle.active ? accentButtonClass : secondaryButtonClass}`}
              >
                <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.447 2.724A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                </svg>
                {mapToggle.active ? 'Hide map' : 'Show map'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="shrink-0 rounded-xl p-2 text-gray-500 transition-all hover:bg-gray-100 hover:text-gray-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
            title="Close"
          >
            <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default OrderWizardHeaderBar;
