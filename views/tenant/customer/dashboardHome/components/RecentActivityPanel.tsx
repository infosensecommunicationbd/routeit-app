import React from 'react';
import { Link } from 'react-router-dom';
import type { ActivityItem } from '../types';
import EmptyState from '../../../../../components/common/EmptyState';

const ACTIVITY_ICONS: Record<ActivityItem['type'], React.ReactNode> = {
  delivery: (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
    </div>
  ),
  placed: (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
    </div>
  ),
  cancelled: (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
    </div>
  ),
  payment: (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
    </div>
  ),
};

interface RecentActivityPanelProps {
  activity: ActivityItem[];
  /** True while the customer's orders are still loading, so the panel shows a
   *  skeleton instead of a false "no activity yet" empty state. */
  loading?: boolean;
}

export const RecentActivityPanel: React.FC<RecentActivityPanelProps> = ({ activity, loading = false }) => {
  return (
    <div className="rounded-xl border border-gray-100 bg-white shadow-sm lg:col-span-2 flex flex-col">
      <div className="flex items-center justify-between border-b border-gray-100 bg-[#2548AB]/[0.03] px-5 py-4">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Recent activity</h3>
          <p className="mt-0.5 text-xs text-gray-500">Latest updates on your orders</p>
        </div>
        <Link
          to="/customer/dashboard/orders"
          className="dashboard-accent-link flex items-center gap-1 text-xs font-semibold transition-colors"
        >
          View all
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
        </Link>
      </div>
      <div className="flex-1 divide-y divide-gray-100">
        {loading ? (
          Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="flex items-start gap-3 px-5 py-3">
              <div className="h-9 w-9 shrink-0 animate-pulse rounded-xl bg-gray-100" />
              <div className="min-w-0 flex-1">
                <div className="h-3.5 w-3/4 animate-pulse rounded bg-gray-100" />
                <div className="mt-2 h-3 w-1/3 animate-pulse rounded bg-gray-100" />
              </div>
            </div>
          ))
        ) : activity.length === 0 ? (
          <EmptyState
            message="No activity yet"
            hint="Updates appear here as your orders progress"
            className="py-10"
          />
        ) : (
          activity.map((item) => {
            const inner = (
              <>
                {ACTIVITY_ICONS[item.type]}
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-gray-900">{item.message}</p>
                  <p className="mt-0.5 text-[11px] text-gray-400">{item.time}</p>
                </div>
              </>
            );
            return item.link ? (
              <Link
                key={item.id}
                to={item.link.to}
                className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-gray-50/60"
              >
                {inner}
              </Link>
            ) : (
              <div key={item.id} className="flex items-start gap-3 px-5 py-3">
                {inner}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
