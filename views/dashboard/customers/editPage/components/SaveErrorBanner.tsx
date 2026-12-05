import React from 'react';

interface SaveErrorBannerProps {
  saveError: string | null;
}

const SaveErrorBanner: React.FC<SaveErrorBannerProps> = ({ saveError }) => {
  if (!saveError) return null;
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-[12px] font-medium text-red-700 flex items-center gap-2 mb-4">
      <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
      {saveError}
    </div>
  );
};

export default SaveErrorBanner;
