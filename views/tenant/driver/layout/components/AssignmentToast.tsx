import React from 'react';
import { useTranslator } from '../../../../../services/i18n';
import type { AssignmentToastShape } from '../types';

interface AssignmentToastProps {
  toast: AssignmentToastShape;
  onView: (orderId: number) => void;
  onDismiss: () => void;
}

export const AssignmentToast: React.FC<AssignmentToastProps> = ({ toast, onView, onDismiss }) => {
  const { t } = useTranslator();
  return (
  <div className="fixed bottom-6 right-6 z-50 w-[380px] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-2xl overflow-hidden animate-slide-up">
    <div className="flex items-start gap-3 p-4">
      <div className="w-9 h-9 rounded-lg bg-blue-500 ring-4 ring-blue-500/20 flex items-center justify-center text-white flex-shrink-0 mt-0.5">
        <svg className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
        </svg>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">{t('driver.toast.newAssignment')}</p>
        <p className="text-[13px] font-bold text-gray-900 dark:text-gray-100 mt-0.5">{toast.jobId} · {toast.customer}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{toast.dropoff} · {toast.amount}</p>
        <div className="flex items-center gap-2 mt-2.5">
          <button
            onClick={() => onView(toast.orderId)}
            className="px-3 py-1.5 text-[11px] font-semibold rounded-lg text-white shadow-sm transition-all hover:opacity-90"
            style={{ backgroundColor: 'var(--dash-accent, #2548AB)' }}
          >
            {t('driver.toast.view')}
          </button>
          <button
            onClick={onDismiss}
            className="px-3 py-1.5 text-[11px] font-semibold rounded-lg border border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            {t('common.dismiss')}
          </button>
        </div>
      </div>
      <button aria-label={t('common.dismiss')} onClick={onDismiss} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors flex-shrink-0">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
      </button>
    </div>
    <div className="h-1 bg-gray-100">
      <div className="h-full bg-blue-500 animate-shrink-width" style={{ animationDuration: '8s', animationTimingFunction: 'linear', animationFillMode: 'forwards' }} />
    </div>
  </div>
  );
};
