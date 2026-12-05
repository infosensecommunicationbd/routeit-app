import React, { useState } from 'react';
import SpinnerIcon from '../../../../components/common/SpinnerIcon';
import type { CSVPreviewRow } from '../types';

export const BatchValidationPreview: React.FC<{
  rows: CSVPreviewRow[];
  /** May return a promise; the Import button stays busy until it settles. */
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
}> = ({ rows, onConfirm, onCancel }) => {
  const errorCount = rows.filter((row) => row.errors.length > 0).length;
  const validCount = rows.length - errorCount;
  const [importing, setImporting] = useState(false);

  // One import at a time: the button is locked while the batch is being
  // created, so a second click cannot send the same file again.
  const handleConfirm = async () => {
    if (importing) return;
    setImporting(true);
    try {
      await onConfirm();
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white">
      <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
        <div>
          <h3 className="text-[13px] font-semibold text-gray-900">Import preview</h3>
          <p className="mt-0.5 text-[11px] text-gray-500">
            {validCount} valid, {errorCount} with errors &middot; {rows.length} total rows
          </p>
          <p className="mt-0.5 text-[11px] text-gray-500">
            Imported orders are saved as drafts. Nothing is dispatched or sent to customers until you publish them.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onCancel}
            disabled={importing}
            className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-[11px] font-medium text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            onClick={() => void handleConfirm()}
            disabled={validCount === 0 || importing}
            aria-busy={importing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#1e3d8f] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {importing ? (
              <>
                <SpinnerIcon className="h-3 w-3" />
                Importing {validCount} order{validCount === 1 ? '' : 's'}…
              </>
            ) : (
              <>Import {validCount} order{validCount === 1 ? '' : 's'} as draft{validCount === 1 ? '' : 's'}</>
            )}
          </button>
        </div>
      </div>

      <div className="routeit-table-scroll max-h-[300px] overflow-y-auto">
        <table className="routeit-table min-w-[760px]">
          <thead className="sticky top-0 bg-gray-50">
            <tr className="border-b border-gray-200">
              <th className="w-12 px-4 py-2.5 text-left text-[11px] font-semibold text-gray-600">#</th>
              <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-gray-600">Customer</th>
              <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-gray-600">Phone</th>
              <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-gray-600">Address</th>
              <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-gray-600">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.row} className={`border-b border-gray-50 ${row.errors.length > 0 ? 'bg-red-50/40' : ''}`}>
                <td className="px-4 py-2 align-top text-[11px] text-gray-500">{row.row}</td>
                <td className="px-4 py-2 align-top text-xs text-gray-700">{row.data.customer_name || '-'}</td>
                <td className="px-4 py-2 align-top whitespace-nowrap text-xs text-gray-700">{row.data.customer_phone || '-'}</td>
                <td className="min-w-[260px] px-4 py-2 align-top text-xs text-gray-700 break-words">{row.data.address || '-'}</td>
                <td className="px-4 py-2 align-top">
                  {row.errors.length > 0 ? (
                    <div>
                      <span className="inline-flex items-center gap-1 rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-medium text-red-700">
                        <svg className="h-2.5 w-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        {row.errors.length} error{row.errors.length > 1 ? 's' : ''}
                      </span>
                      <p className="mt-0.5 break-words text-[11px] text-red-500">{row.errors.join('; ')}</p>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700">
                      <svg className="h-2.5 w-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Valid
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
