import React, { useMemo } from 'react';
import DataTable from '../../../../../components/common/DataTable';
import type { BatchImport } from '../../../../../data/mockDashboardData';
import { CSV_TEMPLATE } from '../../constants';
import type { CSVPreviewRow } from '../../types';
import type { CsvImportRejection } from '../useOrderActions';
import { BatchValidationPreview } from '../../filters/BatchValidationPreview';
import { CsvDropzone } from '../../../../../components/common/CsvDropzone';
import { csvDataLines } from '../../../../../utils/csv';
import { isImportFile, readImportFile } from '../../../../../utils/importFile';
import { getBatchColumns } from '../../components/OrderColumns';
import { batchStatusStyles } from '../helpers';

interface BatchImportTabProps {
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  batchImports: BatchImport[];
  setBatchImports: React.Dispatch<React.SetStateAction<BatchImport[]>>;
  csvPreview: CSVPreviewRow[] | null;
  /** Rows the server refused on the last import attempt — rendered as a
   *  persistent list under the preview so a failure stays verifiable
   *  after the toast dismisses (item 39). */
  csvRejections: CsvImportRejection[];
  onDismissRejections: () => void;
  onCsvCancel: () => void;
  /** Resolves when the import request settles, so the preview can show busy. */
  onCsvConfirm: () => Promise<void> | void;
  parseCSVForPreview: (text: string) => void;
  /** Surface a file that could not be read (wrong type, corrupt workbook). */
  onFileError: (message: string) => void;
}

export const BatchImportTab: React.FC<BatchImportTabProps> = ({
  fileInputRef,
  batchImports,
  setBatchImports,
  csvPreview,
  csvRejections,
  onDismissRejections,
  onCsvCancel,
  onCsvConfirm,
  parseCSVForPreview,
  onFileError,
}) => {
  const batchColumns = useMemo(() => getBatchColumns(batchStatusStyles), []);

  // Number of data rows in the CSV (everything after the header line),
  // ignoring blank and delimiter-only lines — the same rule the preview
  // uses, so the batch row and the preview agree on the count.
  const countCsvDataRows = (text: string): number => Math.max(0, csvDataLines(text).length - 1);

  const handleCsvFile = async (file: File) => {
    if (!isImportFile(file)) {
      onFileError('Upload a CSV or Excel (.xlsx) file.');
      return;
    }
    let text: string;
    try {
      // CSV or .xlsx — both arrive here as CSV text.
      text = await readImportFile(file);
    } catch (err) {
      onFileError(err instanceof Error ? err.message : 'Could not read that file.');
      return;
    }
    // A header-only or empty file produces no preview — and previously
    // still added a batch row that sat in "processing" forever with no
    // message, which read as "the import button does nothing".
    const dataRows = text ? countCsvDataRows(text) : 0;
    if (dataRows === 0) {
      onFileError('That file has no data rows.');
      return;
    }
    parseCSVForPreview(text);
    setBatchImports((prev) => [
      { id: `batch_${Date.now()}`, fileName: file.name, orderCount: dataRows, status: 'processing', uploadedAt: new Date() },
      ...prev,
    ]);
  };

  return (
    <div className="space-y-6">
      {/* Shared CSV dropzone — same component the Customers import modal uses. */}
      <div className="relative bg-white rounded-2xl border border-gray-200/80 p-1">
        <CsvDropzone
          inputRef={fileInputRef}
          onFile={handleCsvFile}
          templateCsv={CSV_TEMPLATE}
          templateFileName="routeit-import-template.xlsx"
          helperText="CSV or Excel (.xlsx) files up to 10 MB"
        />
      </div>
      {csvPreview && <BatchValidationPreview rows={csvPreview} onConfirm={onCsvConfirm} onCancel={onCsvCancel} />}
      {csvRejections.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4" role="alert">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[13px] font-semibold text-rose-800">
              {csvRejections.length} row{csvRejections.length === 1 ? '' : 's'} could not be imported
            </p>
            <button
              type="button"
              onClick={onDismissRejections}
              className="text-[12px] font-semibold text-rose-700 underline"
            >
              Dismiss
            </button>
          </div>
          <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-[12px] text-rose-700">
            {csvRejections.map((r, i) => (
              <li key={i}>{r.row !== null ? `Row ${r.row}: ` : ''}{r.reason}</li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-rose-600">Nothing was imported — fix the file and try again. This list stays here until you dismiss it or upload a new file.</p>
        </div>
      )}
      <DataTable<BatchImport> rows={batchImports} columns={batchColumns} rowIdField="id" pagination paginationPageSize={10} paginationPageSizeOptions={[5, 10, 25]} searchPlaceholder="Search…" showColumnToggle enableCsvExport csvFileName="batch-imports-export" noRowsMessage="No batch imports yet" />
    </div>
  );
};
