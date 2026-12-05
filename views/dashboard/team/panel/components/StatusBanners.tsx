import React from 'react';

interface StatusBannersProps {
  error: string | null;
  feedback: string | null;
  onDismissError: () => void;
}

const StatusBanners: React.FC<StatusBannersProps> = ({ error, feedback, onDismissError }) => (
  <>
    {error && (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-[12px] font-medium text-rose-700 flex items-start justify-between gap-3">
        <span>{error}</span>
        <button type="button" onClick={onDismissError} aria-label="Dismiss" className="text-rose-500 hover:text-rose-700">×</button>
      </div>
    )}
    {feedback && (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[12px] font-medium text-emerald-700">
        {feedback}
      </div>
    )}
  </>
);

export default StatusBanners;
