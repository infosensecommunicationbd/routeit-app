import React from 'react';
import { downloadSampleCsv } from '../helpers';

interface HeaderBarProps {
  onBack: () => void;
}

const HeaderBar: React.FC<HeaderBarProps> = ({ onBack }) => (
  <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
    <div className="flex items-center gap-3">
      <button
        onClick={onBack}
        aria-label="Go back"
        className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
      </button>
      <h1 className="text-lg font-bold text-gray-900">Bulk import</h1>
    </div>
    <button
      onClick={downloadSampleCsv}
      className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-[13px] font-medium text-gray-700 hover:bg-gray-50 transition-all shadow-sm"
    >
      Download sample file
      <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
    </button>
  </div>
);

export default HeaderBar;
