import { useCallback, useEffect, useState } from 'react';
import { fetchPlanQuotas, type PlanQuota, type QuotaFeature } from '../../services/planUsage';

/**
 * One plan limit's live counter, for the page where that thing is created.
 *
 * `refreshKey` re-reads it — pass something that changes when an item is
 * added or removed (a list length, a counter) so "N left" stays honest.
 * Failures resolve to null: a counter that cannot load is simply not shown,
 * never a blocker.
 */
export function usePlanQuota(feature: QuotaFeature, refreshKey?: unknown): { quota: PlanQuota | null; reload: () => void } {
  const [quota, setQuota] = useState<PlanQuota | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchPlanQuotas([feature])
      .then((quotas) => { if (!cancelled) setQuota(quotas[feature] ?? null); })
      .catch(() => { if (!cancelled) setQuota(null); });
    return () => { cancelled = true; };
  }, [feature, refreshKey, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { quota, reload };
}

export default usePlanQuota;
