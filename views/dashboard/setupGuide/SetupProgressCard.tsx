import React, { useState } from 'react';
import { helpCenterHref } from '../../../components/common/HelpCenterButton';
import { useSetupGuide } from './SetupGuideContext';
import { SetupCheckIcon, SetupProgressBar, SetupProgressRing, SetupStepIcon, SetupStop } from './parts';

const COLLAPSED_KEY = 'routeit_setup_guide_collapsed';

const readCollapsed = (): boolean => {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
};

/**
 * The setup progress card at the top of the merchant dashboard.
 *
 * It stays until every required step is done: it can be folded down to one
 * line, never closed. Each stop opens the guide at that step. Once the store
 * reaches 100% during a visit it says so once, and is gone from then on.
 */
export const SetupProgressCard: React.FC<{ className?: string }> = ({ className = 'mb-6' }) => {
  const { status, steps, active, justCompleted, dismissCompleted, startGuide } = useSetupGuide();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const listId = React.useId();

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try { localStorage.setItem(COLLAPSED_KEY, String(next)); } catch { /* private mode: keep it for this visit */ }
      return next;
    });
  };

  if (status?.complete && justCompleted) {
    return (
      <section className={`flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 dark:border-emerald-500/30 dark:bg-emerald-500/10 ${className}`}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
          <SetupCheckIcon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[14px] font-semibold text-emerald-900 dark:text-emerald-100">Your store is set up</h2>
          <p className="text-xs text-emerald-800 dark:text-emerald-200">
            Every required step is done. You can connect more channels and change anything later in settings.
          </p>
        </div>
        <button
          type="button"
          onClick={dismissCompleted}
          className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-transparent dark:text-emerald-100 dark:hover:bg-emerald-500/20"
        >
          Got it
        </button>
      </section>
    );
  }

  if (!active || !status) return null;

  const requiredSteps = steps.filter((s) => s.required);
  const optionalSteps = steps.filter((s) => !s.required);
  const next = requiredSteps.find((s) => !s.done);

  return (
    <section aria-label="Store setup" className={`overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
        <SetupProgressRing percent={status.percent} />
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="text-[14px] font-semibold text-gray-900 dark:text-slate-100">Finish setting up your store</h2>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-slate-400">
            <span>{status.required_done} of {status.required_total} steps done</span>
            {next && (
              <>
                <span aria-hidden="true"> · </span>
                <span>Next: </span>
                <span className="font-medium text-gray-700 dark:text-slate-200">{next.title}</span>
              </>
            )}
          </p>
          <SetupProgressBar percent={status.percent} className="mt-2 max-w-md" />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => startGuide()}
            className="rounded-lg bg-[#2548AB] px-3.5 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
          >
            {status.required_done === 0 ? 'Start setup' : 'Continue setup'}
          </button>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-controls={listId}
            aria-label={collapsed ? 'Show setup steps' : 'Hide setup steps'}
            title={collapsed ? 'Show setup steps' : 'Hide setup steps'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
          >
            <svg className={`h-4 w-4 transition-transform duration-200 motion-reduce:transition-none ${collapsed ? '' : 'rotate-180'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>
      </div>

      {!collapsed && (
        <div id={listId} className="border-t border-gray-100 p-4 dark:border-slate-700">
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {requiredSteps.map((step, index) => (
              <li key={step.key}>
                <button
                  type="button"
                  onClick={() => startGuide(step.key)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${step.done
                    ? 'border-gray-100 bg-gray-50/70 dark:border-slate-700 dark:bg-slate-800/60'
                    : 'border-gray-200 bg-white hover:border-[#2548AB]/50 hover:bg-blue-50/40 dark:border-slate-600 dark:bg-slate-900 dark:hover:bg-slate-800'}`}
                >
                  <SetupStop done={step.done} current={next?.key === step.key} label={index + 1} />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[12px] font-semibold leading-tight ${step.done ? 'text-gray-500 dark:text-slate-400' : 'text-gray-900 dark:text-slate-100'}`}>
                      {step.title}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-gray-400 dark:text-slate-500">
                      {step.done ? 'Done' : 'To do'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>

          {/* Optional extras stay small: they are offers, not part of the
              count, and there can be several of them. */}
          {optionalSteps.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold text-gray-500 dark:text-slate-400">Optional extras</span>
              {optionalSteps.map((step) => (
                <button
                  key={step.key}
                  type="button"
                  onClick={() => startGuide(step.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${step.done
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-[#2548AB]/50 hover:text-gray-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-slate-100'}`}
                >
                  {step.done ? <SetupCheckIcon className="h-3 w-3" /> : <SetupStepIcon d={step.icon} className="h-3 w-3" />}
                  {step.title}
                </button>
              ))}
            </div>
          )}

          <p className="mt-3 text-[11px] text-gray-500 dark:text-slate-400">
            <span>New to this? </span>
            <a
              href={`${helpCenterHref()}/set-up-your-store-step-by-step`}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-[#2548AB] hover:underline dark:text-blue-300"
            >
              Read how the setup guide works
            </a>
          </p>
        </div>
      )}
    </section>
  );
};

export default SetupProgressCard;
