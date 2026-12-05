import React from 'react';
import { accentButtonClass, secondaryButtonClass } from './tokens';

export interface OrderWizardFooterBarProps {
  showPrevious: boolean;
  onPrevious: () => void;
  isLastStep: boolean;
  onContinue: () => void;
  /** Optional map-toggle pill rendered as the LEFT-most footer action (before
   *  Previous) on map-eligible steps. Kept in the footer so toggling the map no
   *  longer reflows the Previous / Continue cluster the way it did in the header. */
  mapToggle?: {
    eligible: boolean;
    active: boolean;
    onToggle: () => void;
  };
  submit: {
    label: React.ReactNode;
    onSubmit: () => void;
    isSubmitting: boolean;
    disabled: boolean;
  };
  /** Optional secondary action rendered to the LEFT of the primary button in
   *  the right cluster, on ALL steps (not gated by isLastStep) — e.g. the
   *  merchant wizard's "Save draft". Secondary-styled; shows a spinner while
   *  its own request is in flight. */
  secondaryAction?: {
    label: React.ReactNode;
    onSubmit: () => void;
    isSubmitting?: boolean;
    disabled?: boolean;
  };
}

// Shared, prop-driven wizard footer action bar — Previous on the left, the
// Continue / submit button anchored to the right. Rendered by OrderWizardShell
// as a pinned bar below the scrollable body so the primary navigation sits at
// the bottom of the form column instead of in the top bar. Mirrors the button
// styling that used to live in OrderWizardHeaderBar so the two read identically.
export const OrderWizardFooterBar: React.FC<OrderWizardFooterBarProps> = ({
  showPrevious,
  onPrevious,
  isLastStep,
  onContinue,
  mapToggle,
  submit,
  secondaryAction,
}) => {
  // The groups wrap on a narrow screen. On a phone four buttons in one row ran
  // past the edge and the primary button could not be reached.
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      {/* Left slot — the map toggle (map-eligible steps) then Previous, or an
          empty spacer so Continue stays right-aligned. The toggle lives here so
          switching the map on/off no longer shifts the Previous / Continue
          cluster the way it did in the header. */}
      <div className="flex flex-wrap items-center gap-2">
        {mapToggle?.eligible && (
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
        )}
        {showPrevious && (
          <button
            type="button"
            onClick={onPrevious}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-[13px] font-semibold text-gray-700 transition-all hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Previous
          </button>
        )}
      </div>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        {secondaryAction && (
          <button
            type="button"
            onClick={secondaryAction.onSubmit}
            disabled={secondaryAction.disabled}
            className={secondaryButtonClass}
          >
            {secondaryAction.isSubmitting ? (
              <>
                <svg aria-hidden="true" className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                {secondaryAction.label}
              </>
            ) : (
              secondaryAction.label
            )}
          </button>
        )}
        {!isLastStep ? (
          <button
            type="button"
            onClick={onContinue}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#2548AB] px-6 py-2.5 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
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
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#2548AB] px-6 py-2.5 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-[#1e3d8f] disabled:cursor-not-allowed disabled:opacity-50"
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
        )}
      </div>
    </div>
  );
};

export default OrderWizardFooterBar;
