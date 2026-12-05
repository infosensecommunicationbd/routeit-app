import React, { useRef, useState } from 'react';
import {
  IMPORT_CSV_TEMPLATE,
  importProductsCsv,
  type ImportProductsResult,
} from '../../../../services/inventory';
import { useActiveBranch } from '../../../../components/common/ActiveBranchProvider';

interface Props {
  onClose: () => void;
  /** Fired after an import that created at least one product. */
  onImported: () => void;
}

/**
 * CSV catalog import. One row = one product with one variant; the
 * server creates what it can and names every row it couldn't, so the
 * merchant fixes just those rows and re-uploads. Opening stock lands
 * in the active branch (or the default branch when "all branches" is
 * selected), matching how the product form treats it.
 */
export const ImportProductsDialog: React.FC<Props> = ({ onClose, onImported }) => {
  const { activeLocationId, activeLocation } = useActiveBranch();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportProductsResult | null>(null);

  const downloadTemplate = () => {
    const blob = new Blob([IMPORT_CSV_TEMPLATE], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'inventory-import-template.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImport = async () => {
    if (!file) return;
    setIsImporting(true);
    setError(null);
    try {
      const res = await importProductsCsv(file, activeLocationId);
      setResult(res);
      if (res.imported > 0) onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Import products from CSV</h2>
            <p className="text-xs text-slate-500">
              Opening stock lands in {activeLocation ? activeLocation.name : 'your default branch'}.
            </p>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100" aria-label="Close">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>
          )}

          {!result && (
            <>
              <div className="rounded-lg bg-slate-50 p-3 text-[13px] leading-relaxed text-slate-600">
                Columns: <span className="font-mono text-[12px]" data-no-sentence-case="true">name, sku, price</span> are required;{' '}
                <span className="font-mono text-[12px]" data-no-sentence-case="true">cost, barcode, category, variant_name, opening_stock, low_stock_threshold, description</span>{' '}
                are optional. One row makes one product with one variant; categories are created when new.
                Up to 1,000 rows per file.
                <button onClick={downloadTemplate} className="ml-1 font-medium text-[#2548AB] underline">
                  Download the template
                </button>
              </div>

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rounded-lg border border-dashed border-slate-300 px-4 py-6 text-sm text-slate-600 hover:border-slate-400 hover:bg-slate-50"
                >
                  {file ? (
                    <span className="font-medium text-slate-800">{file.name}</span>
                  ) : (
                    'Choose a CSV file…'
                  )}
                </button>
              </div>
            </>
          )}

          {result && (
            <div>
              <div className={`rounded-lg px-3 py-2 text-sm ${result.failed === 0 ? 'border border-emerald-200 bg-emerald-50 text-emerald-800' : 'border border-amber-200 bg-amber-50 text-amber-800'}`}>
                {result.imported} product{result.imported === 1 ? '' : 's'} imported
                {result.failed > 0 ? ` · ${result.failed} row${result.failed === 1 ? '' : 's'} failed` : ''}
              </div>
              {result.errors.length > 0 && (
                <div className="mt-3 max-h-56 overflow-y-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-[12px]">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2 font-medium">Row</th>
                        <th className="px-3 py-2 font-medium">SKU</th>
                        <th className="px-3 py-2 font-medium">What happened</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.errors.map((e, i) => (
                        <tr key={i} className="border-t border-slate-100">
                          <td className="px-3 py-1.5 text-slate-500">{e.row}</td>
                          <td className="px-3 py-1.5 font-mono text-slate-700">{e.sku ?? '—'}</td>
                          <td className="px-3 py-1.5 text-slate-700">{e.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-2 text-xs text-slate-400">Fix the failed rows in your file and import again — already-imported products are not duplicated (their SKUs will simply be reported as taken if re-sent).</p>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
          >
            {result ? 'Done' : 'Cancel'}
          </button>
          {!result && (
            <button
              type="button"
              onClick={() => void handleImport()}
              disabled={!file || isImporting}
              className="rounded-lg bg-[#2548AB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1e3d8f] disabled:opacity-50"
            >
              {isImporting ? 'Importing…' : 'Import'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
