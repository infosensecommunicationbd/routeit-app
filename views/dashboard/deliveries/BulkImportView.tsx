import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { bulkImportOrders, newBulkImportKey, type CreateOrderPayload } from '../../../services/orders';
import { fetchDeliveryFees, type DeliveryTypeConfig } from '../../../services/settings';
import { initialRecords, BULK_ORDERS_TEMPLATE_CSV } from './bulkImport/constants';
import { pick, parseCsv, mapRowToPayload, ignoredColumnsNotice } from './bulkImport/helpers';
import { stripRowPrefix } from '../../../utils/importReason';
import type { CsvPreviewRow, ImportRecord, RowResult, UploadedFile } from './bulkImport/types';
import HeaderBar from './bulkImport/components/HeaderBar';
import ImportHistoryList from './bulkImport/components/ImportHistoryList';
import { CsvDropzone } from '../../../components/common/CsvDropzone';
import { isImportFile, readImportFile } from '../../../utils/importFile';
import useMerchantCountry from '../../../utils/useMerchantCountry';
import PreviewOptionsBar from './bulkImport/components/PreviewOptionsBar';
import ServiceOrderOptions from './bulkImport/components/ServiceOrderOptions';
import DataPreviewTable from './bulkImport/components/DataPreviewTable';
import RowResultsTable from './bulkImport/components/RowResultsTable';
import ToastBanner from './bulkImport/components/ToastBanner';
import ImportingOverlay from './bulkImport/components/ImportingOverlay';

/** How many rows of the file the validation preview shows. */
const PREVIEW_ROW_LIMIT = 10;

const BulkImportView: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const batchKeyRef = useRef<string>('');
  const [records, setRecords] = useState<ImportRecord[]>(initialRecords);
  const [selectedRecord, setSelectedRecord] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);

  // Uploaded file state
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  // Default to a REAL delivery_type ('standard') so a row without its own
  // Delivery Type column prices off a genuine Settings rate — the old default
  // 'e_commerce' isn't a valid delivery_type, so the fee silently fell to the
  // flat floor.
  const [serviceType, setServiceType] = useState('standard');
  const [deliveryTypes, setDeliveryTypes] = useState<DeliveryTypeConfig[]>([]);
  const [orderType, setOrderType] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [weightUnit, setWeightUnit] = useState('kg');
  // Dial code for rebuilding phones a spreadsheet stripped of their "+".
  const { country: merchantCountry } = useMerchantCountry();

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rowResults, setRowResults] = useState<RowResult[] | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // Plain-words notices the API returned with a finished import (e.g. which
  // columns it left out), shown with the results.
  const [importNotes, setImportNotes] = useState<string[]>([]);
  // Batch-level failures (plan cap, another import running, network)
  // produce no per-row results — they used to exist only in the toast,
  // which dismisses itself after 4 seconds and left the merchant no way
  // to verify what happened (item 39). This banner persists until
  // dismissed or a new file is staged.
  const [failureBanner, setFailureBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Load the merchant's configured delivery types once so the "Service type"
  // dropdown offers real, priceable keys (the same source the manual Add Order
  // wizard reads). If the merchant deleted 'standard', snap the default to
  // their first configured type so we never submit a key the backend can't
  // price. Best-effort — ServiceOrderOptions falls back to the seed list on
  // failure.
  useEffect(() => {
    let cancelled = false;
    fetchDeliveryFees()
      .then((data) => {
        if (cancelled) return;
        const types = data.delivery_types ?? [];
        setDeliveryTypes(types);
        if (types.length > 0 && !types.some((t) => t.key === 'standard')) {
          setServiceType(types[0].key);
        }
      })
      .catch(() => { /* leave defaults — fallback seed list keeps a valid type */ });
    return () => { cancelled = true; };
  }, []);

  // The shared CsvDropzone doesn't enforce a file extension, so keep the
  // guard here — this is the single entry point for both the drop and the
  // browse paths (CsvDropzone calls `onFile={processFile}` for each).
  const processFile = (file: File) => {
    if (!isImportFile(file)) {
      setToast('Upload a CSV or Excel (.xlsx) file.');
      return;
    }

    readImportFile(file).catch((err: unknown) => {
      setToast(err instanceof Error ? err.message : 'Could not read that file.');
      return null;
    }).then((text) => {
      if (text === null) return;
      const data = parseCsv(text);
      // New file, new idempotency key (reused on every retry of this file).
      batchKeyRef.current = newBulkImportKey();
      const now = new Date();
      const dateStr = `${now.getDate()} ${now.toLocaleString('en', { month: 'short' })}, ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      // Add as draft record
      const newRecord: ImportRecord = {
        id: `draft-${Date.now()}`,
        filename: file.name,
        date: dateStr,
        status: 'draft',
      };
      setRecords(prev => [newRecord, ...prev]);
      setSelectedRecord(newRecord.id);
      setDraftId(newRecord.id);
      setUploadedFile({ name: file.name, data });
      setRowResults(null);
      setFailureBanner(null);
    });
  };

  const handleRemove = () => {
    if (uploadedFile) {
      setRecords(prev => prev.filter(r => r.id !== draftId));
      setDraftId(null);
      setUploadedFile(null);
      setSelectedRecord(null);
      setRowResults(null);
      setFailureBanner(null);
      // Clear the native file input so picking the SAME file again re-fires
      // onChange (browsers no-op a re-selection of an unchanged input value).
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  /**
   * Convert parsed CSV rows into `CreateOrderPayload`s, then POST the
   * survivors to the backend's bulk endpoint. Branches:
   *
   * 1. Client-side filter rejects rows missing required fields. They
   *    show up in the per-row result table immediately.
   * 2. Survivors POST in one batch. Backend runs them through the same
   *    OrderService.createOrder() inside a strict all-or-nothing
   *    transaction, so on validation failure NO rows land — even the
   *    ones marked as `created` in the response are rolled back.
   * 3. On 201, navigate to /dashboard/orders. On 422, stay + render the
   *    per-row table so the user can fix + retry. On 429, surface the
   *    retry_after seconds. On any other failure, show the server
   *    message verbatim.
   */
  const handleUpload = async () => {
    if (!uploadedFile || isSubmitting) return;

    // A header-only / empty CSV parses to zero data rows. There's nothing to
    // validate and no result table renders, so say so plainly rather than
    // pointing the user at a table that never appears.
    if (uploadedFile.data.length === 0) {
      setToast('This file has no data rows to import.');
      return;
    }

    setIsSubmitting(true);
    setRowResults(null);
    setImportNotes([]);
    setFailureBanner(null);

    // Stage 1: client-side validation. Build payloads + a parallel
    // index of which rows survived to know how to map server indices
    // back to source rows in the result table.
    const clientRejections: RowResult[] = [];
    const survivors: Array<{ sourceIndex: number; label: string; payload: CreateOrderPayload }> = [];

    uploadedFile.data.forEach((row: CsvPreviewRow, sourceIndex: number) => {
      const mapped = mapRowToPayload(row, { serviceType, orderType, vehicleType, weightUnit, dialCode: merchantCountry?.phone_code });
      // Narrow the fallback Object.values()[0] to string — TS otherwise
      // infers it as `unknown` under the CsvPreviewRow index signature,
      // which previously broke the `label: string` contract below.
      const firstValueRaw = Object.values(row)[0];
      const firstValue: string = typeof firstValueRaw === 'string'
        ? firstValueRaw
        : String(firstValueRaw ?? '');
      const label: string = pick(row, 'Customer Name', 'customer_name', 'Name')
        || pick(row, 'Customer Address', 'customer_address', 'Address')
        || firstValue
        || `Row ${sourceIndex + 1}`;
      if (mapped.ok === true) {
        survivors.push({ sourceIndex, label, payload: mapped.payload });
      } else {
        clientRejections.push({ index: sourceIndex, row: sourceIndex + 2, label, status: 'rejected', reason: mapped.reason });
      }
    });

    if (survivors.length === 0) {
      setRowResults(clientRejections);
      setToast('No valid rows to import. Check the result table for details.');
      setIsSubmitting(false);
      return;
    }

    try {
      const response = await bulkImportOrders(survivors.map(s => s.payload), batchKeyRef.current || undefined);

      // 429 — rate-limited. Surface the retry_after window.
      if (response.retry_after !== undefined && !response.success) {
        setToast(`Too many bulk imports. Try again in ${response.retry_after}s.`);
        setFailureBanner(`The import was not started: too many bulk imports. Try again in ${response.retry_after}s.`);
        return;
      }

      if (response.success) {
        const count = response.data.summary?.created ?? response.data.created.length;
        // Mark the draft record as finished.
        setRecords(prev => prev.map(r =>
          r.id === draftId
            ? { ...r, status: 'finished' as const, filename: r.filename.replace(/\.(csv|xlsx)$/i, '.record') }
            : r,
        ));
        // Reset the native file input so a follow-up import of the same file
        // name still fires onChange.
        if (fileInputRef.current) fileInputRef.current.value = '';
        if (clientRejections.length > 0) {
          // Some rows were left out before sending (bad phone, unreadable
          // date). Stay on the page with the file staged (the results table
          // lives in that panel) and list them — navigating away would hide
          // exactly the rows the merchant still has to fix. Pressing Confirm
          // again only replays this batch's key; nothing is created twice.
          // The history record is already "finished" — detach it so Remove
          // only clears the panel, not the record.
          setDraftId(null);
          setRowResults([
            ...clientRejections,
            ...survivors.map(s => ({ index: s.sourceIndex, row: s.sourceIndex + 2, label: s.label, status: 'created' as const })),
          ].sort((a, b) => a.index - b.index));
          setImportNotes(response.data.notes ?? []);
          setToast(`${count} order${count === 1 ? '' : 's'} saved as draft${count === 1 ? '' : 's'}. Review and publish ${count === 1 ? 'it' : 'them'} in Orders. ${clientRejections.length} row${clientRejections.length === 1 ? ' was' : 's were'} skipped — see the table.`);
          return;
        }
        setDraftId(null);
        setUploadedFile(null);
        setSelectedRecord(null);
        const notes = response.data.notes ?? [];
        setToast(`${count} order${count === 1 ? '' : 's'} saved as draft${count === 1 ? '' : 's'}. Review and publish ${count === 1 ? 'it' : 'them'} in Orders.${notes.length > 0 ? ` ${notes.join(' ')}` : ''}`);
        // Defer the navigation a beat so the toast is visible before unmount.
        setTimeout(() => navigate('/dashboard/orders'), 400);
        return;
      }

      // Refused as a whole with no per-row detail — monthly order cap (402)
      // or another import already running (409). Nothing was attempted, so
      // don't paint every row as "rolled back"; say what happened — in the
      // persistent banner, not only the self-dismissing toast.
      if (response.data.rejected.length === 0) {
        setToast(response.message || 'The import could not be started.');
        setFailureBanner(response.message || 'The import could not be started.');
        return;
      }

      // 422 — validation or transaction failure. Build the per-row
      // result table: client-side rejections + server-side rejections,
      // with the remaining survivors marked as "would-be created"
      // (visually still rejected because the all-or-nothing
      // transaction rolled them back).
      const serverRejections: RowResult[] = response.data.rejected.map((rej) => {
        // index === -1 indicates a batch-level failure (transaction
        // rollback after a downstream error). Map it to the whole
        // batch rather than a single row.
        if (rej.index < 0) {
          return { index: -1, label: 'Entire batch', status: 'rejected' as const, reason: rej.reason };
        }
        // `rej.index` counts the rows actually sent, so map it back to the
        // spreadsheet line through the survivor (the API's own `row` is
        // relative to that batch, not to the file).
        const survivor = survivors[rej.index];
        const sourceIndex = survivor?.sourceIndex ?? rej.index;
        return {
          index: sourceIndex,
          row: sourceIndex + 2,
          label: survivor?.label ?? `Row ${sourceIndex + 2}`,
          status: 'rejected' as const,
          reason: stripRowPrefix(rej.reason),
        };
      });

      const rejectedSourceIndices = new Set(serverRejections.map(r => r.index));
      const wouldBeCreated: RowResult[] = survivors
        .filter(s => !rejectedSourceIndices.has(s.sourceIndex))
        .map(s => ({
          index: s.sourceIndex,
          row: s.sourceIndex + 2,
          label: s.label,
          // All-or-nothing: surface these as rejected ("not imported")
          // so the user understands nothing landed. The reason makes
          // the rollback explicit.
          status: 'rejected' as const,
          reason: 'Not imported - batch rolled back due to other failures',
        }));

      // Compose + sort by source row order so the table mirrors the CSV.
      const combined = [...clientRejections, ...serverRejections, ...wouldBeCreated]
        .sort((a, b) => a.index - b.index);

      setRowResults(combined);
      setToast(response.message || 'Some rows failed validation');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Bulk import failed';
      setToast(message);
      setFailureBanner(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // The first rows of the file, shown as typed, plus the columns the importer
  // will not read — told before the import runs.
  const previewRows = uploadedFile?.data?.slice(0, PREVIEW_ROW_LIMIT) ?? [];
  const ignoredNotice = uploadedFile ? ignoredColumnsNotice(uploadedFile.data) : '';

  return (
    <div className="fixed inset-0 z-50 bg-gray-50">
      <HeaderBar onBack={() => navigate(-1)} />

      {/* Content */}
      <div className="flex h-[calc(100vh-65px)]">
        {/* Left - Import history list */}
        <ImportHistoryList
          records={records}
          selectedRecord={selectedRecord}
          onSelectRecord={setSelectedRecord}
          onNewClick={() => { setRecords(prev => prev.filter(r => r.id !== draftId)); setDraftId(null); setSelectedRecord(null); setUploadedFile(null); setRowResults(null); setFailureBanner(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
        />

        {/* Right - Drop zone OR Preview */}
        <div className="flex-1 overflow-y-auto">
          {uploadedFile ? (
            /* Preview panel */
            <div className="p-6">
              <PreviewOptionsBar
                isSubmitting={isSubmitting}
                onRemove={handleRemove}
                onUpload={handleUpload}
              />

              <ServiceOrderOptions
                serviceType={serviceType}
                orderType={orderType}
                vehicleType={vehicleType}
                weightUnit={weightUnit}
                deliveryTypes={deliveryTypes}
                onServiceTypeChange={setServiceType}
                onOrderTypeChange={setOrderType}
                onVehicleTypeChange={setVehicleType}
                onWeightUnitChange={setWeightUnit}
              />

              {/* Persistent batch-failure banner — survives the toast */}
              {failureBanner && !isSubmitting && (
                <div className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3" role="alert">
                  <p className="text-[13px] font-medium text-rose-700">{failureBanner}</p>
                  <button type="button" onClick={() => setFailureBanner(null)} className="shrink-0 text-[12px] font-semibold text-rose-700 underline">
                    Dismiss
                  </button>
                </div>
              )}

              {/* Submitting overlay */}
              {isSubmitting && <ImportingOverlay rowCount={uploadedFile.data.length} />}

              {/* Columns the importer does not read */}
              {ignoredNotice && !isSubmitting && (
                <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3" role="status">
                  <p className="text-[13px] font-medium text-amber-800" data-no-sentence-case="true">{ignoredNotice}</p>
                </div>
              )}

              {/* Data preview table */}
              {!isSubmitting && <DataPreviewTable rows={previewRows} totalRows={uploadedFile.data.length} />}

              {/* Per-row result table — shown after a failed/partial import */}
              {rowResults && rowResults.length > 0 && (
                <RowResultsTable rowResults={rowResults} notes={importNotes} onDismiss={() => setRowResults(null)} />
              )}
            </div>
          ) : (
            <div className="p-6 h-full flex items-center justify-center">
              <div className="w-full max-w-2xl">
                <CsvDropzone
                  onFile={processFile}
                  inputRef={fileInputRef}
                  templateCsv={BULK_ORDERS_TEMPLATE_CSV}
                  templateFileName="bulk-orders-template.xlsx"
                  helperText="CSV or Excel (.xlsx) files"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Toast */}
      {toast && <ToastBanner message={toast} onDismiss={() => setToast(null)} />}
    </div>
  );
};

export default BulkImportView;
