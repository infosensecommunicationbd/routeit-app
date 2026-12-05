import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteDriverDocumentAsMerchant,
  fetchDriverDocumentRecords,
  reviewDriverDocument,
  uploadDriverDocumentAsMerchant,
  verifyAllDriverDocuments,
  type ApiDriver,
  type DriverDocumentRecord,
  type DriverDocumentType,
} from '../../../../../../services/drivers';
import { isVehiclePhotoType } from '../../../../../../services/vehicleRequirements';
import { DOCUMENT_SLOTS, latestRecordPerSlot, vehiclePhotoRecords } from '../../../components/documentSlots';
import type { ReviewStatus } from '../../../components/ReviewStatusPill';

/*
 * Everything the merchant reviews on the Verification tab — compliance
 * documents and vehicle photos — comes from one document list. This hook
 * fetches it once, splits it, and owns every mutation (review, undo, remove,
 * upload, approve-all) so the two step cards render state and nothing else.
 *
 * Every mutation saves on click and reports through a single `notice`; the
 * tab shows it in one place instead of each card carrying its own banner.
 */

export interface EvidenceNotice {
  tone: 'success' | 'error' | 'info';
  text: string;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Human label for a record — the slot name for documents, a plain "Vehicle
 *  photo" for gallery rows. */
export const recordLabel = (record: DriverDocumentRecord): string =>
  isVehiclePhotoType(record.doc_type)
    ? 'Vehicle photo'
    : DOCUMENT_SLOTS.find((s) => s.id === record.doc_type)?.label ?? 'Document';

interface Options {
  /** Handed a refreshed driver whenever a review completes the whole account
   *  (the backend auto-verifies once vehicle + documents are all done). */
  onDriverReplaced?: (driver: ApiDriver) => void;
}

export function useDriverEvidence(driverId: number, { onDriverReplaced }: Options = {}) {
  const [records, setRecords] = useState<DriverDocumentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<Set<number>>(() => new Set());
  const [uploadingType, setUploadingType] = useState<DriverDocumentType | null>(null);
  const [approvingAll, setApprovingAll] = useState(false);
  const [notice, setNotice] = useState<EvidenceNotice | null>(null);
  const noticeTimer = useRef<number | null>(null);

  const announce = useCallback((next: EvidenceNotice) => {
    setNotice(next);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    // Errors stay until the next action; good news fades on its own.
    if (next.tone !== 'error') {
      noticeTimer.current = window.setTimeout(() => setNotice(null), 4500);
    }
  }, []);

  useEffect(() => () => { if (noticeTimer.current) window.clearTimeout(noticeTimer.current); }, []);

  const reload = useCallback(async () => {
    setLoadError(null);
    try {
      setRecords(await fetchDriverDocumentRecords(driverId));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load the documents.');
    } finally {
      setIsLoading(false);
    }
  }, [driverId]);

  useEffect(() => { setIsLoading(true); void reload(); }, [reload]);

  // The driver can change what is being reviewed while this tab sits open:
  // re-uploading a rejected or expired document supersedes the record on
  // screen, and nothing above would ever fetch the replacement — a decision
  // could land on a record the driver has already replaced. Refresh on the
  // same 30s cadence the driver's own review screen polls with, and the
  // moment the tab comes back into view.
  useEffect(() => {
    const REFRESH_MS = 30_000;
    const tick = () => { if (!document.hidden) void reload(); };
    const interval = window.setInterval(tick, REFRESH_MS);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [reload]);

  const withBusy = async (id: number, work: () => Promise<void>) => {
    setBusyIds((prev) => new Set(prev).add(id));
    try {
      await work();
    } finally {
      setBusyIds((prev) => { const next = new Set(prev); next.delete(id); return next; });
    }
  };

  const review = useCallback(async (record: DriverDocumentRecord, status: ReviewStatus, reason?: string) => {
    const label = recordLabel(record);
    await withBusy(record.id, async () => {
      try {
        const { driver } = await reviewDriverDocument(record.id, status, status === 'rejected' ? reason?.trim() : undefined);
        await reload();
        announce({
          tone: status === 'rejected' ? 'info' : 'success',
          text: status === 'verified'
            ? `${label} verified.`
            : status === 'rejected'
            ? `${label} rejected — the driver has been told what to fix.`
            : `${label} moved back to pending review. The driver was not notified.`,
        });
        if (driver) onDriverReplaced?.(driver);
      } catch (err) {
        announce({ tone: 'error', text: err instanceof Error ? err.message : 'Could not save the decision.' });
      }
    });
  }, [announce, onDriverReplaced, reload]);

  const remove = useCallback(async (record: DriverDocumentRecord) => {
    const label = recordLabel(record);
    await withBusy(record.id, async () => {
      try {
        await deleteDriverDocumentAsMerchant(driverId, record.id);
        setRecords((prev) => prev.filter((r) => r.id !== record.id));
        announce({ tone: 'info', text: `${label} removed. The driver will be asked to upload it again.` });
      } catch (err) {
        announce({ tone: 'error', text: err instanceof Error ? err.message : 'Could not remove the file.' });
      }
    });
  }, [announce, driverId]);

  const upload = useCallback(async (docType: DriverDocumentType, files: File[]) => {
    if (files.some((f) => f.size > MAX_FILE_BYTES)) {
      announce({ tone: 'error', text: 'Each file must be under 10 MB.' });
      return;
    }
    setUploadingType(docType);
    try {
      for (const file of files) {
        await uploadDriverDocumentAsMerchant(driverId, docType, file);
      }
      await reload();
      announce({ tone: 'success', text: files.length === 1 ? 'Uploaded — now pending your review.' : `${files.length} files uploaded — now pending your review.` });
    } catch (err) {
      await reload();
      announce({ tone: 'error', text: err instanceof Error ? err.message : 'Upload failed.' });
    } finally {
      setUploadingType(null);
    }
  }, [announce, driverId, reload]);

  const approveAll = useCallback(async () => {
    setApprovingAll(true);
    try {
      const result = await verifyAllDriverDocuments(driverId);
      await reload();
      announce({
        tone: 'success',
        text: result.verified_count === 0
          ? 'Nothing was pending.'
          : result.verified_count === 1
          ? 'One item verified.'
          : `${result.verified_count} items verified.`,
      });
      if (result.driver) onDriverReplaced?.(result.driver);
    } catch (err) {
      announce({ tone: 'error', text: err instanceof Error ? err.message : 'Could not verify the pending items.' });
    } finally {
      setApprovingAll(false);
    }
  }, [announce, driverId, onDriverReplaced, reload]);

  const bySlot = useMemo(() => latestRecordPerSlot(records.filter((r) => !isVehiclePhotoType(r.doc_type))), [records]);
  const photos = useMemo(() => vehiclePhotoRecords(records), [records]);
  const pendingDocuments = useMemo(() => Object.values(bySlot).filter((r) => r?.status === 'pending').length, [bySlot]);
  const pendingPhotos = useMemo(() => photos.filter((r) => r.status === 'pending').length, [photos]);

  return {
    records,
    bySlot,
    photos,
    pendingDocuments,
    pendingPhotos,
    isLoading,
    loadError,
    busyIds,
    uploadingType,
    approvingAll,
    notice,
    announce,
    reload,
    review,
    remove,
    upload,
    approveAll,
  };
}

export type DriverEvidence = ReturnType<typeof useDriverEvidence>;
