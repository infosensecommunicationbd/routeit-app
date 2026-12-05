import React from 'react';
import type { ImportRecord } from '../types';
import { statusColor, statusLabel } from '../helpers';

interface ImportHistoryListProps {
  records: ImportRecord[];
  selectedRecord: string | null;
  onSelectRecord: (id: string) => void;
  onNewClick: () => void;
}

const ImportHistoryList: React.FC<ImportHistoryListProps> = ({
  records,
  selectedRecord,
  onSelectRecord,
  onNewClick,
}) => (
  <div className="w-[400px] flex-shrink-0 bg-white border-r border-gray-200 flex flex-col">
    {/* New button */}
    <div className="p-3">
      <button
        onClick={onNewClick}
        className="w-full flex items-center gap-2 px-4 py-3 bg-[#2548AB] text-white rounded-xl hover:bg-[#1e3d8f] transition-all font-semibold text-[13px] shadow-sm"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
        New
      </button>
    </div>

    {/* Records list */}
    <div className="flex-1 overflow-y-auto">
      {records.map((record) => (
        <button
          key={record.id}
          onClick={() => onSelectRecord(record.id)}
          className={`w-full flex items-center justify-between px-4 py-3 border-b border-gray-100 hover:bg-gray-50 transition-colors text-left ${
            selectedRecord === record.id
              ? record.status === 'draft'
                ? 'bg-[#2548AB] text-white'
                : 'bg-blue-50'
              : ''
          }`}
        >
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
              selectedRecord === record.id && record.status === 'draft'
                ? 'bg-white/20'
                : record.status === 'draft' ? 'bg-blue-50' : 'bg-emerald-50'
            }`}>
              <svg className={`w-4 h-4 ${
                selectedRecord === record.id && record.status === 'draft'
                  ? 'text-white'
                  : record.status === 'draft' ? 'text-[#2548AB]' : 'text-emerald-500'
              }`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
            </div>
            <div>
              <p className={`text-[12px] font-medium ${selectedRecord === record.id && record.status === 'draft' ? 'text-white' : 'text-gray-800'}`}>{record.filename}</p>
              <p className={`text-[10px] ${selectedRecord === record.id && record.status === 'draft' ? 'text-white/70' : 'text-gray-400'}`}>{record.date}</p>
            </div>
          </div>
          <span className={`text-[11px] font-semibold ${
            selectedRecord === record.id && record.status === 'draft'
              ? 'text-white'
              : statusColor(record.status)
          }`}>
            {statusLabel(record.status)}
          </span>
        </button>
      ))}
    </div>
  </div>
);

export default ImportHistoryList;
