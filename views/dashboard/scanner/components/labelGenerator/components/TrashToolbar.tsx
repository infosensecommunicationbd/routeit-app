import React from 'react';

interface TrashToolbarProps {
  onBackToActive: () => void;
}

// Mirror the Orders / Drivers / Customers trash UX — the Filters
// button is replaced by a "Trash" label + a Back-to-active escape
// hatch so the merchant always has an obvious way out.
export const TrashToolbar: React.FC<TrashToolbarProps> = ({ onBackToActive }) => {
  return (
    <div className="inline-flex items-center gap-2">
      <span className="text-[14px] font-semibold text-gray-900">Trash</span>
      <button
        type="button"
        onClick={onBackToActive}
        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:text-gray-900"
      >
        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
        Back to active
      </button>
    </div>
  );
};
