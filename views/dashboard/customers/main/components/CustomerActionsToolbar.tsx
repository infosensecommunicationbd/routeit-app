import React from 'react';

interface CustomerActionsToolbarProps {
  /** Omitted when the role cannot create customers — the button is hidden. */
  onAdd?: () => void;
  onImport?: () => void;
  viewMode: 'list' | 'card';
  setViewMode: (mode: 'list' | 'card') => void;
}

export const CustomerActionsToolbar: React.FC<CustomerActionsToolbarProps> = ({
  onAdd,
  onImport,
  viewMode,
  setViewMode,
}) => {
  return (
    <div className="mb-2 flex items-center justify-between">
      <div className="flex items-center gap-2">
        {onAdd && (
        <button onClick={onAdd} data-setup-anchor="add-customer" className="flex items-center gap-1.5 px-3.5 py-[7px] text-[12px] font-semibold bg-[#2548AB] text-white rounded-lg hover:bg-[#1e3d8f] transition-colors shadow-sm">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Add customer
        </button>
        )}
        {onImport && (
        <button onClick={onImport} className="flex items-center gap-1.5 px-3 py-[7px] text-[12px] font-medium border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 transition-colors bg-white">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
          Import
        </button>
        )}
      </div>
      <div className="flex items-center bg-white border border-gray-200 rounded-lg overflow-hidden">
        <button onClick={() => setViewMode('list')} className={`p-1.5 transition-all ${viewMode === 'list' ? 'bg-[#2548AB] text-white' : 'text-gray-400 hover:text-gray-600'}`} title="List view">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <button onClick={() => setViewMode('card')} className={`p-1.5 transition-all ${viewMode === 'card' ? 'bg-[#2548AB] text-white' : 'text-gray-400 hover:text-gray-600'}`} title="Card view">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" /></svg>
        </button>
      </div>
    </div>
  );
};
