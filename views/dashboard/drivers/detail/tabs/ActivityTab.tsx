import React, { useEffect, useState } from 'react';
import { clearDriverActivity, type ApiDriverActivityEvent } from '../../../../../services/drivers';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import { ActivityIcon } from '../badges';
import { formatDateTime, formatRelative } from '../formatters';

interface ActivityTabProps {
  activity: ApiDriverActivityEvent[];
  isLoading: boolean;
  driverId: number;
  /** Invalidates the parent's cached activity so the tab refetches the
   *  (now cutoff-filtered) timeline after a clear. */
  onCleared: () => void;
}

/** Events per page — the timeline was previously one unbounded scroll. */
const PAGE_SIZE = 10;

const ActivityTab: React.FC<ActivityTabProps> = ({ activity, isLoading, driverId, onCleared }) => {
  const [page, setPage] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);

  // Snap back to the first page whenever the feed itself changes (refetch
  // after a clear, or switching drivers re-mounts with a new list).
  useEffect(() => { setPage(0); }, [activity]);

  if (isLoading) return <p className="text-[12px] text-gray-400 italic">Loading activity…</p>;
  if (activity.length === 0) {
    return (
      <div className="text-center py-12">
        <svg className="w-10 h-10 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        <p className="text-[12px] text-gray-500 font-medium">No activity yet</p>
      </div>
    );
  }

  const pageCount = Math.ceil(activity.length / PAGE_SIZE);
  const safePage = Math.min(page, pageCount - 1);
  const start = safePage * PAGE_SIZE;
  const pageEvents = activity.slice(start, start + PAGE_SIZE);

  const handleClear = async () => {
    setIsClearing(true);
    setClearError(null);
    try {
      await clearDriverActivity(driverId);
      setConfirmOpen(false);
      onCleared();
    } catch {
      setClearError("Couldn't clear the activity. Please try again.");
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div>
      {/* Toolbar — range summary + the clear action. */}
      <div className="flex items-center justify-between mb-4">
        <p className="text-[11px] text-gray-400">
          Showing {start + 1}–{Math.min(start + PAGE_SIZE, activity.length)} of {activity.length}
        </p>
        <button
          type="button"
          onClick={() => { setClearError(null); setConfirmOpen(true); }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors dark:border-rose-500/30 dark:hover:bg-rose-500/10"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          Clear activity
        </button>
      </div>

      <div className="space-y-0">
        {pageEvents.map((event, i) => {
          const when = new Date(event.date);
          return (
            <div key={event.id} className="flex gap-3 pb-5 last:pb-0 relative">
              {i < pageEvents.length - 1 && <div className="absolute left-[11px] top-7 bottom-0 w-px bg-gray-200" />}
              <div className="shrink-0 mt-0.5"><ActivityIcon type={event.type} /></div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-[13px] font-medium text-gray-900">{event.title}</p>
                  <SourceChip source={event.source} />
                </div>
                {event.description && <p className="text-[12px] text-gray-500 mt-0.5">{event.description}</p>}
                <p className="text-[10px] text-gray-400 mt-1">
                  {formatRelative(when)} · {formatDateTime(when)}
                  {event.actor && <> · by <span className="font-medium text-gray-500">{event.actor}</span></>}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pager — only when there is more than one page. */}
      {pageCount > 1 && (
        <div className="flex items-center justify-between mt-5 pt-4 border-t border-gray-100 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={safePage === 0}
            className={`px-3 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
              safePage === 0
                ? 'border-gray-200 text-gray-300 cursor-not-allowed dark:border-slate-700 dark:text-slate-600'
                : 'border-gray-200 text-gray-700 hover:bg-gray-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700/50'
            }`}
          >
            Previous
          </button>
          <p className="text-[11px] text-gray-500">Page {safePage + 1} of {pageCount}</p>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
            disabled={safePage >= pageCount - 1}
            className={`px-3 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
              safePage >= pageCount - 1
                ? 'border-gray-200 text-gray-300 cursor-not-allowed dark:border-slate-700 dark:text-slate-600'
                : 'border-gray-200 text-gray-700 hover:bg-gray-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700/50'
            }`}
          >
            Next
          </button>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Clear activity?"
        message="This hides everything currently in the timeline. Orders, documents, and the audit trail are not deleted — new activity keeps appearing from now on, starting with a note that the activity was cleared."
        error={clearError}
        confirmLabel={isClearing ? 'Clearing…' : 'Clear activity'}
        variant="danger"
        isBusy={isClearing}
        onConfirm={() => { void handleClear(); }}
        onCancel={() => { if (!isClearing) setConfirmOpen(false); }}
      />
    </div>
  );
};

/*
 * Marks who caused the event. The driver's own activity carries no chip — it
 * is the bulk of the timeline and labelling every row would be noise. Staff
 * and system actions are the exceptions worth calling out, and the actor name
 * (when known) sits on the timestamp line below.
 */
const SourceChip: React.FC<{ source: ApiDriverActivityEvent['source'] }> = ({ source }) => {
  if (source === 'driver') return null;
  const isMerchant = source === 'merchant';
  return (
    <span
      title={isMerchant ? 'Action taken by merchant staff' : 'Recorded automatically by the system'}
      className={`inline-flex h-4 items-center rounded-full px-1.5 text-[9px] font-bold uppercase tracking-wider ${
        isMerchant
          ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300'
          : 'bg-gray-100 text-gray-500 dark:bg-slate-700 dark:text-slate-300'
      }`}
    >
      {isMerchant ? 'Merchant' : 'System'}
    </span>
  );
};

export default ActivityTab;
