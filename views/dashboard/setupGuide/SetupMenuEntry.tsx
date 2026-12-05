import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useSetupGuide } from './SetupGuideContext';
import { SetupProgressBar } from './parts';

/**
 * Store setup, inside the account menu under the member's name: how far the
 * store has got, what comes next, and the way back into the guide from any
 * page. Renders nothing once the store is set up, and for members who do not
 * manage the store.
 */
export const SetupMenuEntry: React.FC<{
  /** Close the account menu (it is about to be covered or left). */
  onNavigate: () => void;
}> = ({ onNavigate }) => {
  const { status, steps, active, startGuide } = useSetupGuide();
  const navigate = useNavigate();
  if (!active || !status) return null;

  const next = steps.find((s) => s.required && !s.done);

  return (
    <div className="border-b border-gray-100 px-4 py-3 dark:border-slate-700">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[12px] font-semibold text-gray-900 dark:text-slate-100">Store setup</p>
        <span className="text-[12px] font-bold tabular-nums text-[#2548AB] dark:text-blue-300">{status.percent}%</span>
      </div>
      <SetupProgressBar percent={status.percent} className="mt-1.5" />
      <p className="mt-1.5 text-[11px] leading-snug text-gray-500 dark:text-slate-400">
        <span>{status.required_done} of {status.required_total} steps done</span>
        {next && (
          <>
            <span aria-hidden="true"> · </span>
            <span>Next: </span>
            <span className="font-medium text-gray-700 dark:text-slate-200">{next.title}</span>
          </>
        )}
      </p>
      <div className="mt-2.5 flex items-center gap-3">
        <button
          type="button"
          onClick={() => { onNavigate(); startGuide(); }}
          className="rounded-lg bg-[#2548AB] px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
        >
          {status.required_done === 0 ? 'Start setup' : 'Continue setup'}
        </button>
        <button
          type="button"
          onClick={() => { onNavigate(); navigate('/dashboard'); }}
          className="text-[11px] font-semibold text-[#2548AB] hover:underline dark:text-blue-300"
        >
          See all steps
        </button>
      </div>
    </div>
  );
};

export default SetupMenuEntry;
