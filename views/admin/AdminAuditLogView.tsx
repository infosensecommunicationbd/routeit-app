import React, { useCallback, useEffect, useMemo, useState } from 'react';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import AdminPageHeader from './components/AdminPageHeader';
import AuditEntryRow from './audit/AuditEntryRow';
import { ADMIN_TIMES_CAPTION } from './formatters';
import {
  fetchAuditLog,
  fetchAuditLogFilters,
  type AuditLogEntry,
  type AuditLogFilterOptions,
  type AuditLogQuery,
} from '../../services/platformAdmin';

const selectClass =
  'rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-slate-700 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15';

const PER_PAGE = 50;

const AdminAuditLogView: React.FC = () => {
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [meta, setMeta] = useState({ total: 0, current_page: 1, last_page: 1, per_page: PER_PAGE });
  const [options, setOptions] = useState<AuditLogFilterOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [action, setAction] = useState('');
  const [actorId, setActorId] = useState('');
  const [tenantId, setTenantId] = useState('');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  // Debounced so typing in the search box does not fire a request per
  // keystroke; the other filters are selects and settle immediately.
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  const query = useMemo<AuditLogQuery>(
    () => ({
      action: action || undefined,
      actorId: actorId ? Number(actorId) : undefined,
      tenantId: tenantId || undefined,
      search: debouncedSearch || undefined,
      from: from || undefined,
      to: to || undefined,
      page,
      perPage: PER_PAGE,
    }),
    [action, actorId, tenantId, debouncedSearch, from, to, page],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAuditLog(query);
      setEntries(data.entries);
      setMeta(data.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the audit log.');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    fetchAuditLogFilters()
      .then(setOptions)
      .catch(() => {
        // The filter catalogs are a convenience — the log itself still lists
        // without them, so a failure here stays silent.
      });
  }, []);

  // Any filter change restarts paging; staying on page 7 of a narrower result
  // set shows an empty page and reads as "no entries".
  const onFilterChange = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  const hasFilters = Boolean(action || actorId || tenantId || debouncedSearch || from || to);

  const clearFilters = () => {
    setAction('');
    setActorId('');
    setTenantId('');
    setSearch('');
    setFrom('');
    setTo('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Overview"
        title="Audit log"
        caption={ADMIN_TIMES_CAPTION}
        description="Every state-changing action taken from this console — who did it, to what, and when. Entries are never edited or deleted."
      />

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => onFilterChange(setSearch)(e.target.value)}
            placeholder="Search summary, admin, or target…"
            aria-label="Search the audit log"
            className="w-64 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-700 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
          />

          <select
            value={action}
            onChange={(e) => onFilterChange(setAction)(e.target.value)}
            aria-label="Filter by action"
            className={selectClass}
          >
            <option value="">All actions</option>
            {options?.actions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={actorId}
            onChange={(e) => onFilterChange(setActorId)(e.target.value)}
            aria-label="Filter by admin"
            className={selectClass}
          >
            <option value="">All admins</option>
            {options?.actors.map((actor) => (
              <option key={actor.id} value={String(actor.id)}>
                {actor.name}
              </option>
            ))}
          </select>

          <select
            value={tenantId}
            onChange={(e) => onFilterChange(setTenantId)(e.target.value)}
            aria-label="Filter by merchant"
            className={selectClass}
          >
            <option value="">All merchants</option>
            {options?.tenants.map((tenant) => (
              <option key={tenant.id} value={tenant.id}>
                {tenant.name}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            From
            <input
              type="date"
              value={from}
              onChange={(e) => onFilterChange(setFrom)(e.target.value)}
              className={selectClass}
            />
          </label>

          <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            To
            <input
              type="date"
              value={to}
              onChange={(e) => onFilterChange(setTo)(e.target.value)}
              className={selectClass}
            />
          </label>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[13px] font-medium text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="text-[12px] font-semibold underline">
            Retry
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8">
            <InlineLoader message="Loading audit entries…" />
          </div>
        ) : entries.length === 0 ? (
          <div className="p-8">
            <EmptyState
              message={hasFilters ? 'No entries match these filters.' : 'No admin actions recorded yet.'}
              hint={
                hasFilters
                  ? 'Try widening the date range or clearing a filter.'
                  : 'Actions taken from this console will appear here.'
              }
            />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {entries.map((entry) => (
              <AuditEntryRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </section>

      {meta.last_page > 1 && (
        <div className="flex items-center justify-between gap-3 text-[12px] font-medium text-slate-600">
          <span>
            Page {meta.current_page} of {meta.last_page} · {meta.total.toLocaleString()} entries
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={meta.current_page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold transition hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={meta.current_page >= meta.last_page || loading}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold transition hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminAuditLogView;
