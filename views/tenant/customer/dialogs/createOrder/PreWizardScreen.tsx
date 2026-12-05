import React from 'react';

interface PreWizardScreenProps {
  /** Header title — "Add new order", or "Edit draft" while a draft loads. */
  title: string;
  /** The customer module's dark-mode preference (the wizard scopes its own). */
  isDark: boolean;
  /** Both the back arrow and the close button leave the wizard. */
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * The full-screen page shown before the wizard's own steps mount: a slim
 * header (back arrow, title, close) over whatever the caller renders. Used by
 * the delivery / store pickup chooser and by the screen a saved draft loads
 * behind, so both open with the same chrome.
 */
const PreWizardScreen: React.FC<PreWizardScreenProps> = ({ title, isDark, onClose, children }) => (
  <div className={`fixed inset-0 z-50 overflow-y-auto ${isDark ? 'dark-mode bg-slate-950' : 'bg-[#f4f7fb]'}`}>
    <div className="flex items-center gap-3 border-b border-gray-200 bg-white px-5 py-3.5 dark:border-slate-700 dark:bg-slate-900">
      <button
        type="button"
        onClick={onClose}
        aria-label="Back"
        title="Back"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 transition-all hover:bg-gray-100 hover:text-gray-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
      >
        <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
      </button>
      <h1 className="text-[16px] font-bold text-gray-900 dark:text-slate-100">{title}</h1>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        title="Close"
        className="ml-auto shrink-0 rounded-xl p-2 text-gray-500 transition-all hover:bg-gray-100 hover:text-gray-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
      >
        <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
      </button>
    </div>
    {children}
  </div>
);

export default PreWizardScreen;
