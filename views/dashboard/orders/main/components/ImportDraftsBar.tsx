import React from 'react';
import type { DummyOrder } from '../../types';
import type { PublishFailure } from '../useBulkPublish';

interface ImportDraftsBarProps {
  /** Every imported draft still waiting to be published. */
  drafts: DummyOrder[];
  /** The rows ticked in the table below. */
  selected: DummyOrder[];
  publishing: boolean;
  failures: PublishFailure[];
  canPublish: boolean;
  onPublish: (orders: DummyOrder[]) => void;
  onDismissFailures: () => void;
}

/**
 * Header of the imported-drafts list in the Import tab: explains the state,
 * offers publish selected / publish all, and keeps the per-order failure
 * reasons visible until the merchant dismisses them.
 */
export const ImportDraftsBar: React.FC<ImportDraftsBarProps> = ({
  drafts, selected, publishing, failures, canPublish, onPublish, onDismissFailures,
}) => {
  if (drafts.length === 0 && failures.length === 0) return null;
  // Only imported drafts can be published from here, whatever else is ticked.
  const draftIds = new Set(drafts.map((d) => d.id));
  const chosen = selected.filter((o) => draftIds.has(o.id));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200/80 bg-white px-5 py-4">
        <div>
          <h3 className="text-[13px] font-semibold text-gray-900">
            Imported drafts ({drafts.length})
          </h3>
          <p className="mt-0.5 text-[11px] text-gray-500">
            Review these orders, then publish them. Nothing is dispatched or sent to customers until you do.
          </p>
        </div>
        {canPublish && drafts.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={publishing || chosen.length === 0}
              onClick={() => onPublish(chosen)}
              className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-[11px] font-medium text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Publish selected{chosen.length > 0 ? ` (${chosen.length})` : ''}
            </button>
            <button
              type="button"
              disabled={publishing}
              onClick={() => onPublish(drafts)}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {publishing ? 'Publishing…' : `Publish all (${drafts.length})`}
            </button>
          </div>
        )}
      </div>

      {failures.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4" role="alert">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[13px] font-semibold text-rose-800">
              {failures.length} order{failures.length === 1 ? '' : 's'} could not be published
            </p>
            <button type="button" onClick={onDismissFailures} className="text-[12px] font-semibold text-rose-700 underline">
              Dismiss
            </button>
          </div>
          <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-[12px] text-rose-700">
            {failures.map((f) => (
              <li key={f.id}>{f.label}: {f.reason}</li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-rose-600">These orders are still drafts. Fix the problem, then publish them again.</p>
        </div>
      )}
    </div>
  );
};
