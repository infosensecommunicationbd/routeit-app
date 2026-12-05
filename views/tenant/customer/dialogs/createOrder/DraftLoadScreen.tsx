import React from 'react';
import EmptyState from '../../../../../components/common/EmptyState';
import InlineLoader from '../../../../../components/common/InlineLoader';
import PreWizardScreen from './PreWizardScreen';

interface DraftLoadScreenProps {
  title: string;
  isDark: boolean;
  /** Set once loading has failed: what went wrong, in the server's words. */
  error: string | null;
  /** Read the draft again. Omitted when trying again cannot help (the draft
   *  has been placed since), which leaves Close as the only way on. */
  onRetry?: () => void;
  onClose: () => void;
  /** Wording for what is being read. Defaults to a saved draft; "Reorder"
   *  passes its own. */
  loadingMessage?: string;
  errorTitle?: string;
}

/**
 * What the wizard shows while a saved draft (or the order being repeated) is
 * being read, and when that read fails. The steps only mount once the state
 * has been rebuilt, so the customer never sees a blank order where their
 * draft should be.
 */
const DraftLoadScreen: React.FC<DraftLoadScreenProps> = ({
  title,
  isDark,
  error,
  onRetry,
  onClose,
  loadingMessage = 'Loading your draft…',
  errorTitle = "Couldn't open this draft",
}) => (
  <PreWizardScreen title={title} isDark={isDark} onClose={onClose}>
    <div className="mx-auto w-full max-w-4xl p-5">
      <div className="rounded-2xl border border-gray-200 bg-white p-10 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        {error === null ? (
          <InlineLoader message={loadingMessage} />
        ) : (
          <>
            <EmptyState message={errorTitle} hint={error} />
            <div className="mt-4 flex justify-center gap-2">
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f]"
                >
                  Try again
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:text-gray-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              >
                Back to orders
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  </PreWizardScreen>
);

export default DraftLoadScreen;
