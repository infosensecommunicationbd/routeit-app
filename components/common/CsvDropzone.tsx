import React, { useRef, useState } from 'react';
import { downloadImportTemplate, IMPORT_FILE_ACCEPT } from '../../utils/importFile';

interface CsvDropzoneProps {
  /** Name of the currently-chosen file, shown in place of the prompt. */
  fileName?: string | null;
  /** Called with the picked / dropped file (CSV or .xlsx — read it with
   *  `readImportFile` from utils/importFile). */
  onFile: (file: File) => void;
  /** Template contents as CSV. Downloaded as an .xlsx with phone-like
   *  columns formatted as Text, so Excel cannot turn numbers into 8.80E+12. */
  templateCsv: string;
  /** Filename for the downloaded template. */
  templateFileName: string;
  /** Sub-line under the primary copy (e.g. "Up to 500 rows per import"). */
  helperText?: string;
  /** External input ref for surfaces that also trigger the file picker from
   *  elsewhere (e.g. a toolbar button). Falls back to an internal ref. */
  inputRef?: React.RefObject<HTMLInputElement | null>;
  /** Accept attribute for the hidden file input. */
  accept?: string;
}

/**
 * Shared CSV file dropzone — one implementation for every CSV-import surface
 * (merchant Customers import modal, Orders batch-import tab). Previously each
 * surface hand-copied this identical drop/browse/template block, drifting over
 * time. Extracting it means the import affordance looks and behaves the same
 * everywhere; parsing lives in the shared `utils/csv` parser the callers run on
 * the returned file.
 */
export const CsvDropzone: React.FC<CsvDropzoneProps> = ({
  fileName,
  onFile,
  templateCsv,
  templateFileName,
  helperText,
  inputRef,
  accept = IMPORT_FILE_ACCEPT,
}) => {
  const internalRef = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? internalRef;
  const [isDragging, setIsDragging] = useState(false);

  const downloadTemplate = () => downloadImportTemplate(templateCsv, templateFileName);

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onFile(f);
      }}
      onClick={() => ref.current?.click()}
      className={`rounded-xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors group ${
        isDragging
          ? 'border-[#2548AB] bg-blue-50'
          : 'border-gray-200 hover:border-[#2548AB]/40 bg-linear-to-b from-gray-50/50 to-white'
      }`}
    >
      <input
        ref={ref}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = '';
        }}
      />
      <div className="mx-auto w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center mb-4 group-hover:bg-gray-200 transition-colors">
        <svg className="w-7 h-7 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
        </svg>
      </div>
      <p className="text-[12px] font-medium text-gray-900 mb-1">
        {fileName || 'Drop your CSV or Excel file here, or browse'}
      </p>
      {helperText && <p className="text-[11px] text-gray-500 mb-4">{helperText}</p>}
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); ref.current?.click(); }}
          className="inline-flex items-center gap-2 px-5 py-2 bg-[#2548AB] text-white text-[12px] font-medium rounded-xl hover:bg-[#1e3d8f] transition-all shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          Import file
        </button>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); downloadTemplate(); }}
          className="inline-flex items-center gap-2 px-5 py-2 bg-white text-gray-700 text-[12px] font-medium rounded-xl border border-gray-200 hover:bg-gray-50 transition-all"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4 4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Download template
        </button>
      </div>
    </div>
  );
};

export default CsvDropzone;
