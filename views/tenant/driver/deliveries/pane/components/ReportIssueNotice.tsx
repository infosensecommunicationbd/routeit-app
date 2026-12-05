import React from 'react';

interface ReportIssueNoticeProps {
  notice: string;
  /** Banner colour + icon. Defaults to success so existing callers are
   *  unchanged; errors render red with a warning icon so a failure can't be
   *  mistaken for a success (previously every notice was green). */
  tone?: 'success' | 'error';
}

// Inline notice - no global toast system in the driver app, so we render a
// small floating banner that auto-clears.
const ReportIssueNotice: React.FC<ReportIssueNoticeProps> = ({ notice, tone = 'success' }) => {
  const isError = tone === 'error';
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
      <div className={`pointer-events-auto inline-flex items-center gap-2 text-white text-[12px] font-semibold px-4 py-2.5 rounded-full shadow-lg ${isError ? 'bg-rose-600' : 'bg-emerald-600'}`}>
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
          {isError ? (
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          ) : (
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          )}
        </svg>
        {notice}
      </div>
    </div>
  );
};

export default ReportIssueNotice;
