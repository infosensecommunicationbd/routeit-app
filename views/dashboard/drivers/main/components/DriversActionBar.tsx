import React from 'react';
import ToggleSwitch from '../../../../../components/common/ToggleSwitch';

interface DriversActionBarProps {
  autoAssignNearest: boolean;
  viewMode: 'table' | 'cards';
  /* Omitted when the role cannot perform them — the controls are hidden. */
  onAddDriver?: () => void;
  onToggleAutoDispatch?: () => void;
  onOpenRules?: () => void;
  onSetViewMode: (mode: 'table' | 'cards') => void;
}

export const DriversActionBar: React.FC<DriversActionBarProps> = ({
  autoAssignNearest,
  viewMode,
  onAddDriver,
  onToggleAutoDispatch,
  onOpenRules,
  onSetViewMode,
}) => {
  return (
    <div className="mb-1.5 flex items-center gap-3">
      <div className="flex items-center gap-2">
        {onAddDriver && (
        <button onClick={onAddDriver} data-setup-anchor="add-driver" className="flex items-center gap-1.5 px-3.5 py-[7px] text-[12px] font-semibold bg-[#2548AB] text-white rounded-lg hover:bg-[#1e3d8f] transition-colors shadow-sm">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Add driver
        </button>
        )}
      </div>
      <div className="ml-auto flex items-center gap-3">
        {onToggleAutoDispatch && onOpenRules && (<>
        <div className="inline-flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-3.5 py-2 shadow-sm">
          <span className="text-[12px] font-semibold text-gray-800">Auto-assign</span>
          <ToggleSwitch
            checked={autoAssignNearest}
            onChange={() => onToggleAutoDispatch?.()}
            tone="success"
            label="Auto-assign"
          />
        </div>
        <button onClick={onOpenRules} className="flex items-center gap-1.5 px-3 py-[7px] text-[12px] font-medium border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 transition-colors bg-white">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          Rules
        </button>
        </>)}
        <div className="flex items-center overflow-hidden rounded-lg border border-gray-200 bg-white">
        <button onClick={() => onSetViewMode('table')} className={`p-1.5 transition-all ${viewMode === 'table' ? 'bg-[#2548AB] text-white' : 'text-gray-400 hover:text-gray-600'}`}><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg></button>
        <button onClick={() => onSetViewMode('cards')} className={`p-1.5 transition-all ${viewMode === 'cards' ? 'bg-[#2548AB] text-white' : 'text-gray-400 hover:text-gray-600'}`}><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" /></svg></button>
        </div>
      </div>
    </div>
  );
};
