import React from 'react';
import ModalShell from '../../../components/common/ModalShell';
import { SetupStop } from './parts';
import type { ResolvedSetupStep } from './steps';

/**
 * The welcome a store owner sees the first time they open the dashboard.
 *
 * It names the short route ahead and offers to start. Closing it either way
 * counts as seen: it introduces the guide once, and the account menu and the
 * dashboard card carry on from there.
 *
 * Kept short on purpose, so it fits a small laptop screen without scrolling:
 * the step titles only, with the detail left to the guide itself.
 */
export const SetupWelcome: React.FC<{
  open: boolean;
  /** The store's name as the session carries it; blank when unknown. */
  storeName: string;
  /** The required steps, in order. */
  steps: ResolvedSetupStep[];
  onStart: () => void;
  onLater: () => void;
}> = ({ open, storeName, steps, onStart, onLater }) => (
  <ModalShell
    open={open}
    title="Welcome to Routeit"
    subtitle={storeName ? `Let's get ${storeName} ready for its first delivery` : "Let's get your store ready for its first delivery"}
    maxWidthClass="max-w-xl"
    onClose={onLater}
    footer={(
      <>
        <button
          type="button"
          onClick={onLater}
          className="rounded-lg border border-gray-200 px-3.5 py-2 text-[12px] font-semibold text-gray-600 transition-colors hover:bg-gray-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          I'll do it later
        </button>
        <button
          type="button"
          onClick={onStart}
          autoFocus
          className="rounded-lg bg-[#2548AB] px-3.5 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
        >
          Start setup
        </button>
      </>
    )}
  >
    <p className="text-[13px] leading-relaxed text-gray-600 dark:text-slate-300">
      {steps.length} short steps take you from an empty dashboard to an order out for delivery. We'll show you where each one is done, one at a time.
    </p>

    <ol className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-2">
      {steps.map((step, index) => (
        <li key={step.key} className="flex items-center gap-2.5 rounded-lg bg-gray-50 px-3 py-2 dark:bg-slate-800">
          <SetupStop done={step.done} label={index + 1} />
          <span className="min-w-0 text-[12px] font-semibold leading-tight text-gray-900 dark:text-slate-100">{step.title}</span>
        </li>
      ))}
    </ol>

    <p className="mt-3 text-[12px] leading-relaxed text-gray-500 dark:text-slate-400">
      Your progress is saved as you go and the whole dashboard works while you set up, so you can stop and pick it up again at any time.
    </p>
  </ModalShell>
);

export default SetupWelcome;
