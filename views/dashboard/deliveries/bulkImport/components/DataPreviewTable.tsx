import React from 'react';
import type { CsvPreviewRow } from '../types';

interface DataPreviewTableProps {
  /** The first rows of the file, shown exactly as typed. */
  rows: CsvPreviewRow[];
  /** Rows in the whole file, to say how many are not shown. */
  totalRows: number;
}

const DataPreviewTable: React.FC<DataPreviewTableProps> = ({ rows, totalRows }) => {
  // Columns come from the file's own header, in file order.
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      {rows.length > 0 ? (
        <>
          <div className="routeit-table-scroll">
            <table className="routeit-table min-w-[640px]">
              <thead>
                <tr className="bg-gray-50 text-left">
                  <th className="px-4 py-2.5 text-[11px] font-semibold text-gray-500">Row</th>
                  {columns.map((key) => (
                    <th key={key} data-no-sentence-case="true" className="px-4 py-2.5 text-[11px] font-semibold text-gray-500 whitespace-nowrap">
                      {key}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                    {/* Spreadsheet line: the header is line 1. */}
                    <td className="px-4 py-2.5 text-[12px] text-gray-500 border-b border-gray-100">{i + 2}</td>
                    {columns.map((key) => (
                      <td key={key} data-no-sentence-case="true" className="px-4 py-2.5 text-[12px] text-gray-800 border-b border-gray-100 break-words">
                        {row[key] || '-'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalRows > rows.length && (
            <p className="px-4 py-2.5 text-[11px] text-gray-500">
              Showing the first {rows.length} of {totalRows} rows.
            </p>
          )}
        </>
      ) : (
        <div className="px-5 py-8 text-center text-[13px] text-gray-400">
          No preview data available. The CSV file may be empty.
        </div>
      )}
    </div>
  );
};

export default DataPreviewTable;
