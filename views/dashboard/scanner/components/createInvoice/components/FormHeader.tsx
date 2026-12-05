import React from 'react';

interface FormHeaderProps {
  showPreview: boolean;
  onTogglePreview: () => void;
}

export const FormHeader: React.FC<FormHeaderProps> = ({ showPreview, onTogglePreview }) => (
  <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between gap-3">
    <div>
      <h2 className="text-[14px] font-bold text-gray-900">Create invoice</h2>
      <p className="text-[11px] text-gray-400 mt-0.5">Issue an A4 invoice from an existing order or as a manual one-off.</p>
    </div>
    <button
      type="button"
      onClick={onTogglePreview}
      className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
      title={showPreview ? 'Hide preview' : 'Show preview'}
    >
      {showPreview ? (
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.477 0-8.268-2.943-9.542-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.542 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
      ) : (
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
      )}
      {showPreview ? 'Hide preview' : 'Show preview'}
    </button>
  </div>
);
