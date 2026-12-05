import React from 'react';
import { resolveDriverDocumentUrl, type DriverDocumentRecord } from '../../../../../../services/drivers';
import SpinnerIcon from '../../../../../../components/common/SpinnerIcon';
import ReviewStatusPill from '../../../components/ReviewStatusPill';
import ReviewActions from './ReviewActions';

/*
 * One vehicle photo under review: the image (click to enlarge), its status
 * badge, an always-visible remove button, and the shared review control
 * underneath. Nothing here hides behind a hover — the old edit-page tile
 * did, and merchants never found the remove button.
 */

interface PhotoTileProps {
  record: DriverDocumentRecord;
  index: number;
  busy: boolean;
  onView: (url: string) => void;
  onApprove: () => void;
  onReject: () => void;
  onUndo: () => void;
  onRemove: () => void;
}

const RING: Record<DriverDocumentRecord['status'], string> = {
  pending: 'ring-amber-300 dark:ring-amber-500/60',
  verified: 'ring-emerald-400 dark:ring-emerald-500/70',
  rejected: 'ring-rose-400 dark:ring-rose-500/70',
};

const PhotoTile: React.FC<PhotoTileProps> = ({ record, index, busy, onView, onApprove, onReject, onUndo, onRemove }) => {
  const url = resolveDriverDocumentUrl(record.file_url);

  return (
    <div className="flex flex-col gap-1.5">
      <div className={`group relative aspect-square overflow-hidden rounded-xl bg-gray-100 ring-2 dark:bg-slate-700 ${RING[record.status]}`}>
        <button
          type="button"
          disabled={!url}
          onClick={() => url && onView(url)}
          className="block h-full w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]"
          aria-label={`View vehicle photo ${index + 1}`}
        >
          {url && <img src={url} alt={`Vehicle photo ${index + 1}`} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />}
        </button>
        <ReviewStatusPill status={record.status} size="xs" className="absolute left-1.5 top-1.5 shadow-sm" />
        <button
          type="button"
          disabled={busy}
          onClick={onRemove}
          title="Remove this photo"
          aria-label={`Remove vehicle photo ${index + 1}`}
          className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white shadow-sm backdrop-blur-sm transition-colors hover:bg-rose-600 disabled:opacity-40"
        >
          <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        {record.status === 'rejected' && record.review_notes && (
          <p className="absolute inset-x-0 bottom-0 line-clamp-2 bg-gradient-to-t from-black/75 to-black/0 px-2 pb-1.5 pt-4 text-[9px] font-medium text-white" title={record.review_notes}>
            {record.review_notes}
          </p>
        )}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/60 dark:bg-slate-900/60" aria-hidden="true">
            <SpinnerIcon className="h-5 w-5 text-[#2548AB]" />
          </div>
        )}
      </div>
      <ReviewActions
        size="xs"
        status={record.status}
        busy={busy}
        onApprove={onApprove}
        onReject={onReject}
        onUndo={onUndo}
      />
    </div>
  );
};

export default PhotoTile;
