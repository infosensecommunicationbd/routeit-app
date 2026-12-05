import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchDriverActivityLog, type DriverActivityEvent } from '../../../../services/driverApp';

export type ActivityFilter = 'all' | 'deliveries' | 'account';

/** Which filter chip an event belongs under. Deliveries is the day-to-day
 *  work; everything else is account history the driver looks up rarely. */
const FILTER_OF: Record<DriverActivityEvent['type'], ActivityFilter> = {
  order_assigned: 'deliveries',
  delivery_completed: 'deliveries',
  shift_started: 'account',
  status_changed: 'account',
  document_review: 'account',
};

interface DayGroup {
  /** ISO date (yyyy-mm-dd) used as the group key. */
  key: string;
  events: DriverActivityEvent[];
}

export function useDriverActivityLog() {
  const [events, setEvents] = useState<DriverActivityEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ActivityFilter>('all');

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { events: rows } = await fetchDriverActivityLog(100);
      setEvents(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your activity.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(
    () => (filter === 'all' ? events : events.filter((e) => FILTER_OF[e.type] === filter)),
    [events, filter],
  );

  // Grouped by calendar day so a long history stays scannable. The backend
  // already sorts newest first, so insertion order is the display order.
  const groups = useMemo<DayGroup[]>(() => {
    const byDay = new Map<string, DriverActivityEvent[]>();
    for (const event of filtered) {
      const key = event.date.slice(0, 10);
      const bucket = byDay.get(key);
      if (bucket) bucket.push(event);
      else byDay.set(key, [event]);
    }
    return Array.from(byDay, ([key, dayEvents]) => ({ key, events: dayEvents }));
  }, [filtered]);

  const counts = useMemo(() => ({
    all: events.length,
    deliveries: events.filter((e) => FILTER_OF[e.type] === 'deliveries').length,
    account: events.filter((e) => FILTER_OF[e.type] === 'account').length,
  }), [events]);

  return { groups, counts, filter, setFilter, isLoading, error, reload: load, isEmpty: events.length === 0 };
}
