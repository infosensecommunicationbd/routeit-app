import React from 'react';
import InlineLoader from '../../../../components/common/InlineLoader';
import EmptyState from '../../../../components/common/EmptyState';
import { MultiSelectDropdown } from '../../../../components/common/FilterDropdown';
import type { ActivityLogEntry } from '../../../../services/activityLog';
import { ACTIVITY_TYPE_OPTIONS, formatActivityTimestamp } from './constants';

interface MerchantActivityTabProps {
  activityLoading: boolean;
  activityError: string;
  activityTypeFilter: string[];
  setActivityTypeFilter: React.Dispatch<React.SetStateAction<string[]>>;
  setActivityRefreshTick: React.Dispatch<React.SetStateAction<number>>;
  visibleActivityEntries: ActivityLogEntry[];
}

const MerchantActivityTab: React.FC<MerchantActivityTabProps> = ({
  activityLoading,
  activityError,
  activityTypeFilter,
  setActivityTypeFilter,
  setActivityRefreshTick,
  visibleActivityEntries,
}) => (
  <div className="space-y-4">
    <div className="flex items-center justify-between gap-3">
      <h4 className="text-[10px] font-semibold tracking-wider text-gray-400">Merchant activity</h4>
      <div className="flex items-center gap-2">
        <MultiSelectDropdown
          compact
          placeholder="All events"
          allLabel="All events"
          selected={activityTypeFilter}
          onChange={setActivityTypeFilter}
          options={ACTIVITY_TYPE_OPTIONS}
        />
        <button
          type="button"
          onClick={() => setActivityRefreshTick((t) => t + 1)}
          disabled={activityLoading}
          className="flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2 py-1 text-[11px] font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
          aria-label="Refresh audit log"
        >
          <svg className={`w-3 h-3 ${activityLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </button>
      </div>
    </div>

    {activityLoading ? (
      <InlineLoader message="Loading audit trail…" />
    ) : activityError ? (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium">{activityError}</span>
          <button
            type="button"
            onClick={() => setActivityRefreshTick((t) => t + 1)}
            className="text-[11px] font-semibold text-rose-700 underline hover:text-rose-900"
          >
            Try again
          </button>
        </div>
      </div>
    ) : visibleActivityEntries.length === 0 ? (
      <EmptyState message="No audit events yet" hint="Sign-ins and merchant changes will appear here." />
    ) : (
      <div className="space-y-0">
        {visibleActivityEntries.map((event, i) => {
          const metaParts: string[] = [];
          if (event.user_agent_short) metaParts.push(event.user_agent_short);
          if (event.ip_address) metaParts.push(event.ip_address);
          const metaLine = metaParts.length
            ? metaParts.join(' • ')
            : event.description || '';
          return (
            <div key={String(event.id)} className="relative flex gap-3 pb-4 last:pb-0">
              {i < visibleActivityEntries.length - 1 && (
                <div className="absolute bottom-0 left-[11px] top-6 w-px bg-gray-200" />
              )}
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#2548AB]">
                <svg
                  className="h-3.5 w-3.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                  />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-gray-900">{event.title}</p>
                {metaLine && (
                  <p className="mt-0.5 text-[11px] text-gray-500">{metaLine}</p>
                )}
                <p className="mt-1 text-[10px] text-gray-400">
                  {formatActivityTimestamp(event.created_at)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);

export default MerchantActivityTab;
