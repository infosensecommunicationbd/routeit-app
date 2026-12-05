import React from 'react';
import EmptyState from '../../../components/common/EmptyState';
import InlineLoader from '../../../components/common/InlineLoader';
import ActivityTimeline from './activityLog/components/ActivityTimeline';
import { useDriverActivityLog, type ActivityFilter } from './activityLog/useDriverActivityLog';

/*
 * The driver's own activity log.
 *
 * Shows what THIS driver did — account created, identity verified, documents
 * uploaded, orders assigned and delivered, shifts. Merchant decisions and the
 * staff who made them are not here by design: the backend endpoint composes
 * this list from the driver's activity alone, and the merchant's own copy of
 * the timeline (driver detail page) is where staff actions live. Decisions
 * that affect the driver reach them through notifications and the settings
 * checklist instead.
 */

const FILTERS: Array<{ key: ActivityFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'deliveries', label: 'Deliveries' },
  { key: 'account', label: 'Account' },
];

const DriverActivityLogView: React.FC = () => {
  const { groups, counts, filter, setFilter, isLoading, error, reload, isEmpty } = useDriverActivityLog();

  return (
    <div className="dashboard-page">
      <div className="mb-4 flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[20px] font-bold text-gray-900 dark:text-slate-100">Activity log</h1>
          <p className="text-[12px] text-gray-500 mt-0.5 dark:text-slate-400">
            A record of your account and delivery activity.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void reload()}
          disabled={isLoading}
          className="px-3 py-1.5 text-[12px] font-medium text-gray-700 border border-gray-200 bg-white rounded-lg transition-colors hover:bg-gray-50 disabled:opacity-50 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          {isLoading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-[12px] font-medium text-rose-700 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-300">
          {error}
        </div>
      )}

      {!isEmpty && (
        <div className="mb-4 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                filter === f.key
                  ? 'border-[#2548AB] bg-[#2548AB] text-white'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {f.label}
              <span className={filter === f.key ? 'text-white/70' : 'text-gray-400 dark:text-slate-500'}>
                {counts[f.key]}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden dark:bg-slate-900 dark:border-slate-800">
        {isLoading && isEmpty ? (
          <InlineLoader message="Loading your activity…" />
        ) : groups.length === 0 ? (
          <EmptyState
            message={isEmpty ? 'No activity yet' : 'Nothing under this filter'}
            hint={
              isEmpty
                ? 'Your account and delivery history will appear here as you work.'
                : 'Try a different filter to see the rest of your history.'
            }
          />
        ) : (
          <ActivityTimeline groups={groups} />
        )}
      </div>
    </div>
  );
};

export default DriverActivityLogView;
