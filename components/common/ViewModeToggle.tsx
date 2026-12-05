import React from 'react';

interface ViewModeToggleProps {
  viewMode: 'table' | 'cards';
  onChange: (mode: 'table' | 'cards') => void;
}

// Shared table/cards segmented toggle used by the customer My orders and
// Addresses surfaces. Generic by design — it only knows the two modes.
export const ViewModeToggle: React.FC<ViewModeToggleProps> = ({ viewMode, onChange }) => (
  <div className="flex items-center overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
    <button
      type="button"
      onClick={() => onChange('table')}
      title="Table view"
      className={`p-1.5 transition-all ${viewMode === 'table' ? 'bg-[#2548AB] text-white' : 'text-gray-400 hover:text-gray-600'}`}
    >
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    </button>
    <button
      type="button"
      onClick={() => onChange('cards')}
      title="Card view"
      className={`p-1.5 transition-all ${viewMode === 'cards' ? 'bg-[#2548AB] text-white' : 'text-gray-400 hover:text-gray-600'}`}
    >
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
      </svg>
    </button>
  </div>
);
