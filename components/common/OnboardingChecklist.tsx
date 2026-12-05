import React from 'react';
import { Link } from 'react-router-dom';

export interface OnboardingStep {
  /** Stable id used for completion tracking + localStorage. */
  id: string;
  label: string;
  description: string;
  /** Route (or route + query) the step deep-links to. */
  link: string;
  /** Raw SVG path `d` for the step's icon (lucide-style single path). */
  icon: string;
}

/**
 * Generic "Getting started" onboarding card. Extracted from the merchant
 * dashboard so the customer and driver modules render an identical card.
 * Purely presentational — dismissal, manual ticks, auto-detection and
 * persistence live in {@link useOnboardingChecklist}.
 *
 * Progress is derived from `steps.length`, so the card adapts to any number
 * of steps. Pass `className=""` when the parent already provides vertical
 * rhythm (e.g. a `space-y-*` container) to avoid a doubled bottom margin.
 */
export const OnboardingChecklist: React.FC<{
  title: string;
  subtitle: string;
  steps: OnboardingStep[];
  completedSteps: string[];
  expanded: boolean;
  onToggleStep: (id: string) => void;
  onToggleExpanded: () => void;
  onDismiss: () => void;
  className?: string;
}> = ({
  title,
  subtitle,
  steps,
  completedSteps,
  expanded,
  onToggleStep,
  onToggleExpanded,
  onDismiss,
  className = 'mb-6',
}) => {
  const gridId = React.useId();
  return (
  <div className={`bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden ${className}`}>
    <div className="px-5 py-3.5 flex items-center justify-between border-b border-gray-50">
      <button onClick={onToggleExpanded} aria-expanded={expanded} aria-controls={gridId} className="flex items-center gap-2.5 group">
        <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
          <svg className="w-4 h-4 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <div className="text-left">
          <span className="text-[13px] font-semibold text-gray-900 block">{title}</span>
          <span className="text-xs text-gray-500">{subtitle}</span>
        </div>
        <svg className={`w-4 h-4 text-gray-400 transition-transform duration-200 ml-1 ${expanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="w-28 bg-gray-100 rounded-full h-2 overflow-hidden">
            <div className="h-full rounded-full transition-all duration-500 bg-[#2548AB]" style={{ width: steps.length ? `${(completedSteps.length / steps.length) * 100}%` : '0%' }} />
          </div>
          <span className="text-xs text-gray-400 font-medium tabular-nums">{completedSteps.length}/{steps.length}</span>
        </div>
        <button onClick={onDismiss} aria-label="Dismiss getting started checklist" className="w-7 h-7 flex items-center justify-center rounded-md text-gray-300 hover:text-gray-500 hover:bg-gray-50 transition-colors" title="Dismiss">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
    </div>
    {expanded && (
      <div id={gridId} className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {steps.map(step => (
          <div key={step.id} className={`relative flex items-start gap-3 px-3.5 py-3 rounded-xl border transition-all duration-150 ${completedSteps.includes(step.id) ? 'bg-gray-50/60 border-gray-100' : 'bg-white border-gray-100 hover:border-gray-300 hover:bg-gray-50/50 hover:shadow-sm'}`}>
            <button onClick={() => onToggleStep(step.id)} aria-pressed={completedSteps.includes(step.id)} aria-label={`Mark "${step.label}" ${completedSteps.includes(step.id) ? 'incomplete' : 'complete'}`} className={`w-5 h-5 mt-0.5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all duration-200 ${completedSteps.includes(step.id) ? 'bg-[#2548AB] border-[#2548AB] text-white' : 'border-gray-300 hover:border-[#2548AB]'}`}>
              {completedSteps.includes(step.id) && <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
            </button>
            <Link to={step.link} className="flex-1 min-w-0 group">
              <div className="flex items-center gap-1.5 mb-0.5">
                <svg className={`w-3.5 h-3.5 flex-shrink-0 ${completedSteps.includes(step.id) ? 'text-gray-300' : 'text-gray-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d={step.icon} /></svg>
                <span className={`text-[12px] font-semibold leading-tight ${completedSteps.includes(step.id) ? 'line-through text-gray-400' : 'text-gray-800 group-hover:text-gray-900'}`}>{step.label}</span>
              </div>
              <p className={`text-xs leading-snug ${completedSteps.includes(step.id) ? 'text-gray-300' : 'text-gray-400'}`}>{step.description}</p>
            </Link>
          </div>
        ))}
      </div>
    )}
  </div>
  );
};
