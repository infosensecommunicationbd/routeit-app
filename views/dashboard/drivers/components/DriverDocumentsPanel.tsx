import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchDriverDocumentRecords,
  uploadDriverDocumentAsMerchant,
  resolveDriverDocumentUrl,
  type DriverDocumentRecord,
  type DriverDocumentType,
} from '../../../../services/drivers';
import { isVehiclePhotoType } from '../../../../services/vehicleRequirements';
import DocumentViewer from '../../../../components/common/DocumentViewer';
import DocumentSlotRow from './DocumentSlotRow';
import { documentFileName, latestRecordPerSlot, visibleDocumentSlots } from './documentSlots';

/*
 * Documents on the Edit driver page — view what's on file and upload or
 * replace a file on the driver's behalf. Reviewing (approve / reject / undo)
 * is deliberately NOT here: it lives on the detail page's Verification tab,
 * the one place every review control sits, and this panel links there.
 */

interface DriverDocumentsPanelProps {
  driverId: number;
  /** The driver's vehicle type — filters the slots to the documents that
   *  type actually needs. Omit to show all four. */
  vehicleType?: string | null;
  /** Opens the Verification tab. */
  onReview?: () => void;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;

const DriverDocumentsPanel: React.FC<DriverDocumentsPanelProps> = ({ driverId, vehicleType, onReview }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadSlot, setUploadSlot] = useState<DriverDocumentType | null>(null);
  const [documents, setDocuments] = useState<DriverDocumentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyType, setBusyType] = useState<DriverDocumentType | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [viewerDoc, setViewerDoc] = useState<DriverDocumentRecord | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const records = await fetchDriverDocumentRecords(driverId);
      setDocuments(records.filter((r) => !isVehiclePhotoType(r.doc_type)));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load documents.');
    } finally {
      setIsLoading(false);
    }
  }, [driverId]);

  useEffect(() => { void load(); }, [load]);

  const bySlot = useMemo(() => latestRecordPerSlot(documents), [documents]);
  const slots = useMemo(() => visibleDocumentSlots(vehicleType, bySlot), [vehicleType, bySlot]);
  const pendingCount = slots.filter((s) => bySlot[s.id]?.status === 'pending').length;

  const handleUpload = async (docType: DriverDocumentType, file: File) => {
    if (file.size > MAX_FILE_BYTES) {
      setMessage('File is too large. Max 10 MB.');
      return;
    }
    setBusyType(docType);
    setMessage(null);
    try {
      await uploadDriverDocumentAsMerchant(driverId, docType, file);
      await load();
      setMessage('Uploaded — now pending review on the Verification tab.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusyType(null);
    }
  };

  const pickFile = (slot: DriverDocumentType) => {
    setUploadSlot(slot);
    fileInputRef.current?.click();
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800/60 dark:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-slate-700">
        <div>
          <h2 className="text-[13px] font-semibold text-gray-900 dark:text-slate-100">Documents</h2>
          <p className="mt-0.5 text-[11px] text-gray-500 dark:text-slate-400">Identity and compliance documents. PDF, JPG or PNG, up to 10 MB.</p>
        </div>
        {onReview && (
          <button
            type="button"
            onClick={onReview}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2548AB]/30 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#2548AB] transition-colors hover:bg-[#2548AB]/5 dark:border-blue-400/40 dark:bg-transparent dark:text-blue-300 dark:hover:bg-blue-500/10"
          >
            {pendingCount > 0 ? `Review ${pendingCount} pending` : 'Review on the Verification tab'}
            <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
          </button>
        )}
      </div>

      <div className="space-y-2.5 p-5">
        {loadError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">{loadError}</div>
        )}
        {message && (
          <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-[11px] font-medium text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">{message}</div>
        )}

        {isLoading ? (
          <div className="space-y-2.5" aria-hidden="true">
            {[1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-gray-100 dark:bg-slate-700" />)}
          </div>
        ) : (
          slots.map((slot) => {
            const record = bySlot[slot.id];
            const isBusy = busyType === slot.id;
            const url = record?.file_url ? resolveDriverDocumentUrl(record.file_url) : null;
            return (
              <DocumentSlotRow
                key={slot.id}
                label={slot.label}
                record={record}
                actions={(
                  <>
                    {url && record && (
                      <button
                        type="button"
                        onClick={() => setViewerDoc(record)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-gray-700 transition-colors hover:bg-gray-50 dark:border-slate-600 dark:bg-transparent dark:text-slate-200 dark:hover:bg-slate-700/50"
                      >
                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                        View
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => pickFile(slot.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                        isBusy ? 'bg-gray-100 text-gray-400' : 'bg-[#2548AB] text-white hover:bg-[#1e3d8f]'
                      }`}
                    >
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M12 12V4m0 0l-3 3m3-3l3 3" /></svg>
                      {isBusy ? 'Uploading…' : record ? 'Replace' : 'Upload'}
                    </button>
                  </>
                )}
              />
            );
          })
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file && uploadSlot) void handleUpload(uploadSlot, file);
          setUploadSlot(null);
        }}
      />

      {viewerDoc && (
        <DocumentViewer
          url={resolveDriverDocumentUrl(viewerDoc.file_url) || ''}
          fileName={documentFileName(viewerDoc)}
          mimeType={viewerDoc.mime_type}
          onClose={() => setViewerDoc(null)}
        />
      )}
    </div>
  );
};

export default DriverDocumentsPanel;
