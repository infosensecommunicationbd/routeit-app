import React, { useCallback, useState } from 'react';
import { importCustomers, type ImportCustomerRow, type ImportCustomersResult, type CustomerType } from '../../../../services/customers';
import { parseCsv } from '../../../../utils/csv';
import { CsvDropzone } from '../../../../components/common/CsvDropzone';
import { isImportFile, readImportFile } from '../../../../utils/importFile';
import { normalizeImportedPhone } from '../../../../utils/importPhone';
import useMerchantCountry from '../../../../utils/useMerchantCountry';

interface ImportCustomersModalProps {
  onClose: () => void;
  onImported: (result: ImportCustomersResult) => void;
}

const TEMPLATE_CSV = 'name,email,phone,type,address\nJane Doe,jane@example.com,+15551234567,regular,"123 Main St, Springfield"\nJohn Smith,,+15551239999,vip,\n';

const REQUIRED_COLUMNS = ['name'];

// CSV parsing now lives in the shared utils/csv.parseCsv (one quote-aware
// parser for both the Customers and Orders imports). The local copy was
// removed so a single implementation handles quoted commas everywhere.

/** A file row as an import row, or the reason it cannot be imported. */
function toImportRow(r: Record<string, string>, dialCode: string | null): { row: ImportCustomerRow } | { reason: string } {
  const type = (r.type || '').toLowerCase();
  // E.164, rebuilt when a spreadsheet dropped the "+"; a cell Excel
  // shortened to 8.80E+12 is refused rather than saved as a phone.
  const phone = normalizeImportedPhone(r.phone, dialCode);
  if (phone.error) return { reason: phone.error };
  return {
    row: {
      name: r.name?.trim() ?? '',
      email: r.email?.trim() || undefined,
      phone: phone.phone,
      type: (['new', 'regular', 'vip'].includes(type) ? type : 'new') as CustomerType,
      address: r.address?.trim() || undefined,
    },
  };
}

export const ImportCustomersModal: React.FC<ImportCustomersModalProps> = ({ onClose, onImported }) => {
  const [file, setFile] = useState<File | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportCustomerRow[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<ImportCustomersResult | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Rows left out of the import, with why — shown so a bad phone is fixed
  // rather than silently lost.
  const [skippedRows, setSkippedRows] = useState<Array<{ row: number; reason: string }>>([]);
  // File row number of each submitted row. The server numbers its errors by
  // position in what was sent; this maps them back to the merchant's file.
  const [fileRowNumbers, setFileRowNumbers] = useState<number[]>([]);
  const { country: merchantCountry } = useMerchantCountry();
  const dialCode = merchantCountry?.phone_code ?? null;

  const handleFileChosen = useCallback(async (f: File) => {
    setFile(f);
    setParseError(null);
    setRows([]);
    setSkippedRows([]);
    setFileRowNumbers([]);
    setResult(null);
    if (!isImportFile(f)) {
      setParseError('Upload a CSV or Excel (.xlsx) file.');
      return;
    }
    let text: string;
    try {
      text = await readImportFile(f);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Could not read that file.');
      return;
    }
    const { rows: parsed, error } = parseCsv(text, { requiredColumns: REQUIRED_COLUMNS });
    if (error) {
      setParseError(error);
      return;
    }
    // A row needs a name and at least one contact channel — same rule the
    // info banner promises and the backend enforces.
    const mapped: ImportCustomerRow[] = [];
    const rowNumbers: number[] = [];
    const skipped: Array<{ row: number; reason: string }> = [];
    parsed.forEach((record, i) => {
      const result = toImportRow(record, dialCode);
      if ('reason' in result) {
        skipped.push({ row: i + 1, reason: result.reason });
      } else if (!result.row.name) {
        skipped.push({ row: i + 1, reason: 'Missing name' });
      } else if (!result.row.email && !result.row.phone) {
        skipped.push({ row: i + 1, reason: 'Needs an email or a phone' });
      } else {
        mapped.push(result.row);
        rowNumbers.push(i + 1);
      }
    });
    setRows(mapped);
    setFileRowNumbers(rowNumbers);
    setSkippedRows(skipped);
    if (mapped.length === 0) {
      setParseError('No importable rows found. Each row needs a name and either an email or a valid phone.');
    }
  }, [dialCode]);

  const handleSubmit = async () => {
    if (rows.length === 0) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const r = await importCustomers(rows);
      setResult(r);
      onImported(r);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Import failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[2100] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col" style={{ maxHeight: 'calc(100vh - 2rem)' }} onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-[14px] font-semibold text-gray-900">Import customers</h3>
            <p className="text-[11px] text-gray-500 mt-0.5">Upload a CSV or Excel file with customer rows</p>
          </div>
          <button onClick={onClose} disabled={isSubmitting} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg disabled:opacity-50">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!result ? (
            <>
              <div className="flex items-start gap-3 bg-blue-50 border border-blue-100 rounded-lg p-3">
                <svg className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                <div className="flex-1 text-[11px] text-blue-700">
                  <p>Required column: <code className="bg-white px-1 rounded">name</code>. Optional: <code className="bg-white px-1 rounded">email</code>, <code className="bg-white px-1 rounded">phone</code>, <code className="bg-white px-1 rounded">type</code> (new/regular/vip), <code className="bg-white px-1 rounded">address</code>. At least one of email or phone is required.</p>
                </div>
              </div>

              {/* Shared CSV dropzone — same component the Orders batch-import
                  tab uses, so the import affordance is one family app-wide. */}
              <CsvDropzone
                fileName={file?.name}
                onFile={handleFileChosen}
                templateCsv={TEMPLATE_CSV}
                templateFileName="customers-template.xlsx"
                helperText="Up to 500 rows per import"
              />

              {parseError && (
                <div className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">{parseError}</div>
              )}

              {skippedRows.length > 0 && (
                <div className="border border-amber-100 rounded-lg overflow-hidden">
                  <div className="px-3 py-2 bg-amber-50 border-b border-amber-100 text-[11px] font-semibold text-amber-800">
                    {skippedRows.length} row{skippedRows.length !== 1 ? 's' : ''} will be skipped
                  </div>
                  <div className="max-h-32 overflow-y-auto text-[11px]">
                    {skippedRows.map((s) => (
                      <div key={s.row} className="px-3 py-1.5 border-t border-amber-50 first:border-t-0 flex items-start gap-2">
                        <span className="shrink-0 text-[10px] font-mono text-gray-400">Row {s.row}</span>
                        <span className="text-gray-700">{s.reason}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {rows.length > 0 && (
                <div className="border border-gray-100 rounded-lg overflow-hidden">
                  <div className="px-3 py-2 bg-gray-50 border-b border-gray-100 text-[11px] font-semibold text-gray-700">
                    Preview · {rows.length} row{rows.length !== 1 ? 's' : ''} (showing first 10)
                  </div>
                  <div className="max-h-56 overflow-y-auto">
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr className="text-left text-[10px] uppercase tracking-wider text-gray-400 bg-gray-50">
                          <th className="px-3 py-2">Name</th>
                          <th className="px-3 py-2">Email</th>
                          <th className="px-3 py-2">Phone</th>
                          <th className="px-3 py-2">Type</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.slice(0, 10).map((r, i) => (
                          <tr key={i} className="border-t border-gray-100">
                            <td className="px-3 py-1.5 text-gray-800">{r.name}</td>
                            <td className="px-3 py-1.5 text-gray-600">{r.email || '-'}</td>
                            <td className="px-3 py-1.5 text-gray-600">{r.phone || '-'}</td>
                            <td className="px-3 py-1.5 text-gray-600 capitalize">{r.type}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {submitError && (
                <div className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">{submitError}</div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2.5">
                <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                <p className="text-[12px] font-semibold text-emerald-800">
                  {result.created} created · {result.skipped} skipped (duplicates) · {result.errors.length} error{result.errors.length !== 1 ? 's' : ''}
                </p>
              </div>
              {result.errors.length > 0 && (
                <div className="border border-rose-100 rounded-lg overflow-hidden">
                  <div className="px-3 py-2 bg-rose-50 border-b border-rose-100 text-[11px] font-semibold text-rose-700">Errors</div>
                  <div className="max-h-48 overflow-y-auto text-[11px]">
                    {result.errors.map((err, i) => (
                      <div key={i} className="px-3 py-1.5 border-t border-rose-50 first:border-t-0 flex items-center gap-2">
                        <span className="text-[10px] font-mono text-gray-400">Row {fileRowNumbers[err.row - 1] ?? err.row}</span>
                        <span className="text-gray-700">{err.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-gray-100 px-5 py-3 flex items-center justify-end gap-2 bg-gray-50">
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-[12px] font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-white disabled:opacity-50"
          >
            {result ? 'Close' : 'Cancel'}
          </button>
          {!result && (
            <button
              onClick={handleSubmit}
              disabled={rows.length === 0 || isSubmitting || !!parseError}
              className="px-4 py-2 text-[12px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f] disabled:opacity-50 shadow-sm"
            >
              {isSubmitting ? 'Importing…' : `Import ${rows.length || ''}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
