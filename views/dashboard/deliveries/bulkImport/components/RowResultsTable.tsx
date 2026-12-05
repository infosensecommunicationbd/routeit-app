import React from 'react';
import type { RowResult } from '../types';

interface RowResultsTableProps {
  rowResults: RowResult[];
  /** Plain-words notices the API returned with the import. */
  notes?: string[];
  onDismiss: () => void;
}

const RowResultsTable: React.FC<RowResultsTableProps> = ({ rowResults, notes = [], onDismiss }) => (
  <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mt-6">
    <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
      <div>
        <h3 className="text-[13px] font-semibold text-gray-800">Import results</h3>
        <p className="text-[11px] text-gray-400 mt-0.5">
          {rowResults.filter(r => r.status === 'rejected').length} rejected
          {' · '}
          {rowResults.filter(r => r.status === 'created').length} created
        </p>
      </div>
      <button
        onClick={onDismiss}
        className="text-[11px] font-medium text-gray-500 hover:text-gray-800"
      >
        Dismiss
      </button>
    </div>
    {notes.length > 0 && (
      <div className="border-b border-gray-100 bg-amber-50 px-5 py-2.5" role="status">
        {notes.map((n, i) => (
          <p key={i} className="text-[12px] text-amber-800" data-no-sentence-case="true">{n}</p>
        ))}
      </div>
    )}
    <div className="routeit-table-scroll">
      <table className="routeit-table min-w-[640px] w-full">
        <thead>
          <tr className="bg-gray-50 text-left">
            <th className="px-5 py-2.5 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Row</th>
            <th className="px-5 py-2.5 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Customer</th>
            <th className="px-5 py-2.5 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Status</th>
            <th className="px-5 py-2.5 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Reason</th>
          </tr>
        </thead>
        <tbody>
          {rowResults.map((result, i) => (
            <tr key={`${result.index}-${i}`} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
              <td className="px-5 py-2.5 text-[12px] text-gray-700 border-b border-gray-100">
                {result.row ?? '-'}
              </td>
              <td data-no-sentence-case="true" className="px-5 py-2.5 text-[12px] text-gray-800 border-b border-gray-100">{result.label}</td>
              <td className="px-5 py-2.5 border-b border-gray-100">
                {result.status === 'created' ? (
                  <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-600">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                    Created
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-red-600">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
                    Rejected
                  </span>
                )}
              </td>
              <td data-no-sentence-case="true" className="px-5 py-2.5 text-[12px] text-gray-600 border-b border-gray-100">
                {result.reason || '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

export default RowResultsTable;
