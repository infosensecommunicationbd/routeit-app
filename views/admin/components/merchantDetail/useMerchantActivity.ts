import { useEffect, useMemo, useState } from 'react';
import { fetchMerchantAuditLog, type ActivityLogEntry } from '../../../../services/activityLog';
import type { MerchantSummary } from '../../../../services/auth';
import type { DetailTab } from './constants';

interface UseMerchantActivityParams {
  merchant: MerchantSummary;
  activeTab: DetailTab;
}

/** Activity-tab data for the merchant detail modal: audit-log entries,
 *  loading/error state, the type filter and the manual refresh tick. */
export function useMerchantActivity(params: UseMerchantActivityParams) {
  const { merchant, activeTab } = params;

  // ── Activity tab data ──────────────────────────────────────────────────
  const [activityEntries, setActivityEntries] = useState<ActivityLogEntry[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');
  const [activityTypeFilter, setActivityTypeFilter] = useState<string[]>([]);
  const [activityRefreshTick, setActivityRefreshTick] = useState(0);

  useEffect(() => {
    if (activeTab !== 'activity') return;
    let cancelled = false;
    setActivityLoading(true);
    setActivityError('');
    fetchMerchantAuditLog(merchant.id, {
      // Backend currently filters by a single `type` value. Pass the first
      // selection when exactly one is picked so the server narrows the
      // result; for multi-select we widen the fetch and rely on the
      // client-side filter below.
      type: activityTypeFilter.length === 1 ? activityTypeFilter[0] : undefined,
      per_page: 25,
    })
      .then((res) => {
        if (cancelled) return;
        setActivityEntries(res.entries);
      })
      .catch((err) => {
        if (cancelled) return;
        setActivityError(err instanceof Error ? err.message : 'Failed to load activity log');
        setActivityEntries([]);
      })
      .finally(() => {
        if (!cancelled) setActivityLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, merchant.id, activityTypeFilter, activityRefreshTick]);

  /** When 2+ activity types are selected, the backend filter only narrows
   *  to one of them (server takes a single value); we re-filter client-side
   *  so the timeline matches every checked option. */
  const visibleActivityEntries = useMemo(
    () => (activityTypeFilter.length <= 1
      ? activityEntries
      : activityEntries.filter((e) => activityTypeFilter.includes(e.type))),
    [activityEntries, activityTypeFilter],
  );

  return {
    activityLoading,
    activityError,
    activityTypeFilter,
    setActivityTypeFilter,
    setActivityRefreshTick,
    visibleActivityEntries,
  };
}
