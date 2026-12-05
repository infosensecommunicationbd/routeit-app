/**
 * Shared type definitions for the BulkImport feature. Extracted from the
 * original `BulkImportView.tsx` so children + helpers can share the same
 * shapes without forcing the view to re-export them.
 */

export interface ImportRecord {
  id: string;
  filename: string;
  date: string;
  status: 'finished' | 'processing' | 'failed' | 'draft';
}

export interface CsvPreviewRow {
  [key: string]: string;
}

/**
 * Per-row outcome surfaced after a failed bulk import. We hold this in
 * state so the user can fix their CSV without losing the diagnostic
 * table. `created` rows render with a green check (so a partial-success
 * narrative is possible if the backend ever loosens its all-or-nothing
 * rule); `rejected` rows render with the backend's `reason` string.
 */
export interface RowResult {
  index: number;
  /** Spreadsheet line of the row (the header is line 1); absent for a
   *  whole-batch failure. */
  row?: number;
  label: string;
  status: 'created' | 'rejected';
  reason?: string;
}

export interface UploadedFile {
  name: string;
  data: CsvPreviewRow[];
}
