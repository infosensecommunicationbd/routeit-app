import React from 'react';

interface FilterToggleButtonProps {
  showFilters: boolean;
  activeFilterCount: number;
  onToggle: () => void;
}

export const FilterToggleButton: React.FC<FilterToggleButtonProps> = ({ showFilters, activeFilterCount, onToggle }) => {
  return (
    <button
      onClick={onToggle}
      className={`inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium rounded-lg border transition-all ${
        showFilters ? 'bg-[#2548AB] border-[#2548AB] text-white shadow-sm' : 'text-gray-500 border-gray-200 bg-white hover:bg-gray-50 hover:text-gray-700'
      }`}
    >
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
      </svg>
      Filters
      {activeFilterCount > 0 && (
        <span className={`w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center ${showFilters ? 'bg-white/90 text-[#2548AB]' : 'bg-[#2548AB] text-white'}`}>
          {activeFilterCount}
        </span>
      )}
    </button>
  );
};
