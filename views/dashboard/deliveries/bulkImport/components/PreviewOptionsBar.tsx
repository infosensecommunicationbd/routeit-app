import React from 'react';

interface PreviewOptionsBarProps {
  isSubmitting: boolean;
  onRemove: () => void;
  onUpload: () => void;
}

const PreviewOptionsBar: React.FC<PreviewOptionsBarProps> = ({ isSubmitting, onRemove, onUpload }) => (
  <div className="flex items-center justify-between mb-6">
    <div>
      <h2 className="text-base font-bold text-gray-900">Preview and choose options</h2>
      <p className="text-[12px] text-gray-400 mt-0.5">This is the first item of your files to check your info is in the right structure</p>
    </div>
    <div className="flex items-center gap-2">
      <button
        onClick={onRemove}
        disabled={isSubmitting}
        className="flex items-center gap-1.5 px-4 py-2 bg-white border border-gray-200 rounded-lg text-[13px] font-medium text-gray-700 hover:bg-gray-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        Remove
      </button>
      <button
        onClick={onUpload}
        disabled={isSubmitting}
        className="flex items-center gap-1.5 px-4 py-2 bg-[#2548AB] text-white rounded-lg text-[13px] font-semibold hover:bg-[#1e3d8f] transition-all shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {isSubmitting ? (
          <>
            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
              <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
            </svg>
            Importing…
          </>
        ) : (
          <>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
            Confirm import
          </>
        )}
      </button>
    </div>
  </div>
);

export default PreviewOptionsBar;
