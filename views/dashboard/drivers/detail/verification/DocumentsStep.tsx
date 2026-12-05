import React, { useEffect, useRef, useState } from 'react';
import { resolveDriverDocumentUrl, type DriverDocumentRecord, type DriverDocumentType } from '../../../../../services/drivers';
import DocumentViewer from '../../../../../components/common/DocumentViewer';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import KebabMenu from '../../../../../components/common/KebabMenu';
import DocumentSlotRow from '../../components/DocumentSlotRow';
import { documentFileName, type DocumentSlot } from '../../components/documentSlots';
import type { DriverEvidence } from './hooks/useDriverEvidence';
import ReviewActions from './components/ReviewActions';
import StepCardHeader from './components/StepCardHeader';

/*
 * Step 1 — the compliance documents, one row per slot the vehicle type
 * needs. Each row carries exactly one review control (Approve / Reject /
 * Undo, saving on click) plus View; Replace and Remove sit in the row's
 * menu so the common path stays two buttons wide.
 */

interface DocumentsStepProps {
  slots: DocumentSlot[];
  noun: string;
  evidence: DriverEvidence;
  /** Deep link (`?section=documents`) — scroll here and flash the card. */
  focusOnMount?: boolean;
  onReject: (record: DriverDocumentRecord) => void;
}

const DocumentsStep: React.FC<DocumentsStepProps> = ({ slots, noun, evidence, focusOnMount, onReject }) => {
  const { bySlot, busyIds, uploadingType, isLoading, loadError, review, remove, upload } = evidence;
  const containerRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadSlot, setUploadSlot] = useState<DriverDocumentType | null>(null);
  const [viewerDoc, setViewerDoc] = useState<DriverDocumentRecord | null>(null);
  const [removeTarget, setRemoveTarget] = useState<DriverDocumentRecord | null>(null);

  useEffect(() => {
    if (!focusOnMount || isLoading) return;
    const el = containerRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.classList.add('ring-2', 'ring-[#2548AB]/50');
    const t = window.setTimeout(() => el.classList.remove('ring-2', 'ring-[#2548AB]/50'), 2200);
    return () => window.clearTimeout(t);
  }, [focusOnMount, isLoading]);

  const pickFile = (slot: DriverDocumentType) => {
    setUploadSlot(slot);
    fileInputRef.current?.click();
  };

  const verifiedCount = slots.filter((s) => bySlot[s.id]?.status === 'verified').length;

  return (
    <section
      ref={containerRef}
      id="verification-step-documents"
      className="scroll-mt-24 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition-shadow dark:border-slate-700 dark:bg-slate-800/60 dark:shadow-none"
    >
      <StepCardHeader
        number={1}
        title="Documents"
        subtitle={`Identity and compliance papers for a ${noun}. PDF, JPG or PNG up to 10 MB.`}
        aside={!isLoading && slots.length > 0 ? `${verifiedCount} of ${slots.length} verified` : undefined}
        asideTone={verifiedCount === slots.length && slots.length > 0 ? 'done' : 'neutral'}
      />

      <div className="space-y-2.5 p-5">
        {loadError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">{loadError}</div>
        )}

        {isLoading ? (
          <div className="space-y-2.5" aria-hidden="true">
            {[1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-gray-100 dark:bg-slate-700" />)}
          </div>
        ) : slots.length === 0 ? (
          <p className="py-4 text-center text-[12px] text-gray-400 dark:text-slate-500">No documents are required for a {noun}.</p>
        ) : (
          slots.map((slot) => {
            const record = bySlot[slot.id];
            const busy = record ? busyIds.has(record.id) : false;
            const uploading = uploadingType === slot.id;
            const url = record?.file_url ? resolveDriverDocumentUrl(record.file_url) : null;

            return (
              <DocumentSlotRow
                key={slot.id}
                label={slot.label}
                record={record}
                actions={record ? (
                  <>
                    {url && (
                      <button
                        type="button"
                        onClick={() => setViewerDoc(record)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-gray-700 transition-colors hover:bg-gray-50 dark:border-slate-600 dark:bg-transparent dark:text-slate-200 dark:hover:bg-slate-700/50"
                      >
                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                        View
                      </button>
                    )}
                    <ReviewActions
                      status={record.status}
                      busy={busy || uploading}
                      onApprove={() => void review(record, 'verified')}
                      onReject={() => onReject(record)}
                      onUndo={() => void review(record, 'pending')}
                    />
                    <KebabMenu
                      title="More"
                      items={[
                        { label: uploading ? 'Uploading…' : 'Replace file', onClick: () => pickFile(slot.id) },
                        { label: 'Remove', variant: 'danger', onClick: () => setRemoveTarget(record) },
                      ]}
                    />
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => pickFile(slot.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#1e3d8f] disabled:opacity-60"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M12 12V4m0 0l-3 3m3-3l3 3" /></svg>
                    {uploading ? 'Uploading…' : 'Upload for the driver'}
                  </button>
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
          if (file && uploadSlot) void upload(uploadSlot, [file]);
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

      <ConfirmDialog
        open={!!removeTarget}
        variant="danger"
        title="Remove this document?"
        message="The file is deleted and the driver is asked to upload it again. Use Reject instead if you want them to fix a specific problem."
        confirmLabel="Remove"
        onConfirm={() => {
          const record = removeTarget;
          setRemoveTarget(null);
          if (record) void remove(record);
        }}
        onCancel={() => setRemoveTarget(null)}
      />
    </section>
  );
};

export default DocumentsStep;
