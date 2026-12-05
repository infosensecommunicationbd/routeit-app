import React from 'react';

interface PrintLabelButtonProps {
  submitError: string | null;
  isSubmitting: boolean;
  printDisabled: boolean;
  onPrint: () => void;
}

export const PrintLabelButton: React.FC<PrintLabelButtonProps> = ({
  submitError,
  isSubmitting,
  printDisabled,
  onPrint,
}) => (
  <>
    {submitError && (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
        {submitError}
      </div>
    )}

    <button
      onClick={onPrint}
      disabled={printDisabled}
      className={`w-full flex items-center justify-center gap-2 py-2.5 text-[13px] font-semibold rounded-lg transition-all ${
        !printDisabled
          ? 'bg-[#2548AB] text-white hover:bg-[#1e3d8f] shadow-sm'
          : 'bg-gray-100 text-gray-400 cursor-not-allowed'
      }`}
    >
      {isSubmitting ? (
        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
        </svg>
      ) : (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
        </svg>
      )}
      {isSubmitting ? 'Saving…' : 'Print label'}
    </button>
  </>
);
