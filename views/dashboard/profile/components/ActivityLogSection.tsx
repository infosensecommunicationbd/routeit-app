import React, { useEffect, useMemo, useState } from 'react';
import { sectionIcon, sectionTitle, helpText } from '../constants';
import {
  fetchProfileActivityLog,
  type ActivityLogEntry,
  type ActivityLogMeta,
} from '../../../../services/activityLog';
import { formatMerchantDateTime, formatMerchantShortDate, formatOrderStamp } from '../../../../utils/date';
import InlineLoader from '../../../../components/common/InlineLoader';
import EmptyState from '../../../../components/common/EmptyState';
import { SUPPORT_EMAIL } from '../../../../data/supportContact';

/** Rows fetched per page. "Load more" grows the request by this increment. */
const PAGE_SIZE = 25;

type IconKey = 'login' | 'profile' | 'password' | 'settings' | 'order' | 'merchant' | 'product' | 'stock' | 'customer' | 'team' | 'default';

const iconMap: Record<IconKey, { path: string; bg: string; text: string }> = {
  login: {
    path: 'M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9',
    bg: 'bg-blue-50',
    text: 'text-blue-500',
  },
  profile: {
    path: 'M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z',
    bg: 'bg-purple-50',
    text: 'text-purple-500',
  },
  password: {
    path: 'M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z',
    bg: 'bg-amber-50',
    text: 'text-amber-500',
  },
  settings: {
    path: 'M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z',
    bg: 'bg-gray-100',
    text: 'text-gray-500',
  },
  order: {
    path: 'M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12',
    bg: 'bg-emerald-50',
    text: 'text-emerald-500',
  },
  merchant: {
    path: 'M13.5 21v-7.5a.75.75 0 01.75-.75h3a.75.75 0 01.75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349M3.75 21V9.349m0 0a3.001 3.001 0 003.75-.615A2.993 2.993 0 009.75 9.75c.896 0 1.7-.393 2.25-1.016a2.993 2.993 0 002.25 1.016c.896 0 1.7-.393 2.25-1.016a3.001 3.001 0 003.75.614m-16.5 0a3.004 3.004 0 01-.621-4.72L4.318 3.44A1.5 1.5 0 015.378 3h13.243a1.5 1.5 0 011.06.44l1.19 1.189a3 3 0 01-.621 4.72M6.75 18h3.75a.75.75 0 00.75-.75V13.5a.75.75 0 00-.75-.75H6.75a.75.75 0 00-.75.75v3.75c0 .414.336.75.75.75z',
    bg: 'bg-indigo-50',
    text: 'text-indigo-500',
  },
  product: {
    path: 'M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z',
    bg: 'bg-sky-50',
    text: 'text-sky-500',
  },
  stock: {
    path: 'M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z',
    bg: 'bg-teal-50',
    text: 'text-teal-500',
  },
  customer: {
    path: 'M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.25a7.5 7.5 0 0115 0',
    bg: 'bg-rose-50',
    text: 'text-rose-500',
  },
  team: {
    path: 'M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z',
    bg: 'bg-violet-50',
    text: 'text-violet-500',
  },
  default: {
    path: 'M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z',
    bg: 'bg-gray-100',
    text: 'text-gray-500',
  },
};

/** Map a backend event `type` to one of our icon buckets. */
function iconForType(type: string): IconKey {
  if (type === 'login' || type === 'signup' || type === 'logout') return 'login';
  if (type.startsWith('profile')) return 'profile';
  if (type.includes('password')) return 'password';
  if (type.startsWith('order')) return 'order';
  if (type.startsWith('product') || type.startsWith('category')) return 'product';
  if (type.startsWith('stock')) return 'stock';
  if (type.startsWith('customer')) return 'customer';
  if (type.startsWith('team')) return 'team';
  if (type.startsWith('merchant')) return 'merchant';
  if (type.startsWith('settings') || type.includes('notifications')) return 'settings';
  return 'default';
}

function formatRelativeTime(timestamp: string): string {
  const now = Date.now();
  const diff = now - new Date(timestamp).getTime();
  if (Number.isNaN(diff)) return '';
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  // Older than a week: show a calendar date in the merchant's timezone (not the
  // browser's) so it matches every other date on the page.
  return formatMerchantShortDate(timestamp);
}

/* Workspace activity spans far too many individual event types for a flat
   list, so anything with more than one event filters by resource family —
   the backend reads a trailing `.*` as a prefix match. */
const TYPE_FILTER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'All events' },
  { value: 'login', label: 'Sign in' },
  { value: 'signup', label: 'Signup' },
  { value: 'security.*', label: 'Security' },
  { value: 'profile.updated', label: 'Profile updated' },
  { value: 'order.*', label: 'Orders' },
  { value: 'product.*', label: 'Products' },
  { value: 'category.*', label: 'Product categories' },
  { value: 'stock.*', label: 'Stock' },
  { value: 'customer.*', label: 'Customers' },
  { value: 'driver.*', label: 'Drivers' },
  { value: 'team.*', label: 'Team' },
  { value: 'settings.*', label: 'Settings' },
  { value: 'merchant.*', label: 'Merchant account' },
];

export const ActivityLogSection: React.FC<{
  /** Page variant: drop the compact 420px cap and let the card grow to fill
   *  the dedicated Activity log page instead of the profile-stack slot. */
  fullHeight?: boolean;
}> = ({ fullHeight = false }) => {
  const [entries, setEntries] = useState<ActivityLogEntry[]>([]);
  const [meta, setMeta] = useState<ActivityLogMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Separate flag for "Load more" so the existing rows stay on screen (the full
  // loader would replace them) while the larger page is fetched.
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  // How many rows to request. "Load more" grows this by PAGE_SIZE and refetches,
  // so the wider result set replaces the list (visually appending more rows).
  // Changing the filter or refreshing resets it back to the first page.
  const [perPage, setPerPage] = useState(PAGE_SIZE);
  // Bump to trigger a refetch without changing filters (used by the
  // refresh button).
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const isFirstPage = perPage === PAGE_SIZE;
    if (isFirstPage) setIsLoading(true);
    else setIsLoadingMore(true);
    setError('');
    fetchProfileActivityLog({ type: typeFilter, per_page: perPage })
      .then((res) => {
        if (cancelled) return;
        setEntries(res.entries);
        setMeta(res.meta);
      })
      .catch((err) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Failed to load activity log';
        console.warn('[activity-log]', message);
        setError(message);
        setEntries([]);
        setMeta(null);
      })
      .finally(() => {
        if (cancelled) return;
        setIsLoading(false);
        setIsLoadingMore(false);
      });
    return () => {
      cancelled = true;
    };
  }, [typeFilter, perPage, refreshTick]);

  // Reset to the first page and refetch — shared by the filter and refresh
  // controls so "Load more" progress never carries across a filter/refresh.
  const resetAndRefresh = (nextFilter?: string) => {
    if (nextFilter !== undefined) setTypeFilter(nextFilter);
    setPerPage(PAGE_SIZE);
    setRefreshTick((t) => t + 1);
  };

  const hasMore = meta ? entries.length < meta.total : false;

  const countLabel = useMemo(() => {
    if (isLoading) return 'Loading…';
    const total = meta?.total ?? entries.length;
    if (total === 0) return 'No events';
    return `${entries.length} of ${total} ${total === 1 ? 'event' : 'events'}`;
  }, [isLoading, entries.length, meta]);

  return (
    <div
      className="rounded-2xl border border-gray-200 bg-white shadow-sm flex flex-col"
      style={{ maxHeight: fullHeight ? 'calc(100vh - 180px)' : 420 }}
    >
      <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className={sectionIcon}>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </div>
          <h2 className={sectionTitle}>Recent activity</h2>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => resetAndRefresh(e.target.value)}
            disabled={!!error}
            className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-[11px] font-medium text-gray-700 focus:border-[#2548AB] focus:outline-none focus:ring-1 focus:ring-[#2548AB]/20 disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Filter activity by type"
          >
            {TYPE_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => resetAndRefresh()}
            disabled={isLoading}
            className="flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2 py-1 text-[11px] font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
            aria-label="Refresh activity log"
          >
            <svg className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
          <span className={`${helpText} tabular-nums`}>{countLabel}</span>
        </div>
      </div>

      <div className="p-5 overflow-y-auto flex-1 min-h-0">
        {isLoading ? (
          <InlineLoader message="Loading activity…" />
        ) : error ? (
          <div className="flex h-full min-h-[160px] flex-col items-center justify-center gap-1.5 text-center">
            <p className="text-[12px] font-medium text-red-600">We couldn't load your activity history.</p>
            <p className={helpText}>Please try again in a moment.</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => resetAndRefresh()}
                className="text-[11px] font-semibold text-[#2548AB] hover:underline"
              >
                Try again
              </button>
              <span className="text-gray-300">·</span>
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="text-[11px] font-semibold text-[#2548AB] hover:underline"
              >
                Still stuck? Contact support
              </a>
            </div>
          </div>
        ) : entries.length === 0 ? (
          <EmptyState message="No activity yet" hint="Sign-ins, account changes, and what you do in the workspace will show up here." />
        ) : (
          <div className="space-y-1">
            {entries.map((entry) => {
              const icon = iconMap[iconForType(entry.type)];
              const meta: string[] = [];
              if (entry.user_agent_short) meta.push(entry.user_agent_short);
              if (entry.ip_address) meta.push(entry.ip_address);
              const metaLine = meta.length ? meta.join(' • ') : entry.description || '';
              return (
                <div key={String(entry.id)} className="flex items-start gap-3 rounded-xl px-2 py-2.5 hover:bg-gray-50 transition-colors">
                  <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${icon.bg} ${icon.text}`}>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d={icon.path} />
                      {iconForType(entry.type) === 'settings' && <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />}
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-medium text-gray-900">{entry.title}</p>
                    {metaLine && <p className={`${helpText} truncate`}>{metaLine}</p>}
                  </div>
                  {/* Actual timestamp leads — an audit trail has to answer
                      "when", which "54m ago" alone never does. The relative
                      form stays underneath for at-a-glance recency. */}
                  <div className="shrink-0 text-right">
                    <p className={`${helpText} tabular-nums`} title={formatMerchantDateTime(entry.created_at)}>
                      {formatOrderStamp(entry.created_at)}
                    </p>
                    <p className={`${helpText} tabular-nums opacity-70`}>{formatRelativeTime(entry.created_at)}</p>
                  </div>
                </div>
              );
            })}
            {hasMore && (
              <button
                type="button"
                onClick={() => setPerPage((p) => p + PAGE_SIZE)}
                disabled={isLoadingMore}
                className="mt-1 w-full rounded-xl border border-gray-200 py-2 text-[12px] font-medium text-[#2548AB] hover:bg-[#2548AB]/5 transition-colors disabled:opacity-50"
              >
                {isLoadingMore ? 'Loading…' : 'Load more'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
