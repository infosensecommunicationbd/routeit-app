import React, { useCallback, useEffect, useState } from 'react';
import InlineLoader from '../../components/common/InlineLoader';
import AdminPageHeader from './components/AdminPageHeader';
import { formatAdminDateTime } from './formatters';
import { fetchSystemHealth, type HealthSnapshot } from '../../services/platformMetrics';

/**
 * Status colours are reserved for state and never reused as series colours,
 * and each ships with a word as well as a hue — colour alone is not a status.
 */
const STATUS_STYLES: Record<HealthSnapshot['status'], { chip: string; label: string }> = {
  healthy: { chip: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Healthy' },
  warning: { chip: 'bg-amber-50 text-amber-800 border-amber-200', label: 'Needs attention' },
  critical: { chip: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Critical' },
};

const Check: React.FC<{
  title: string;
  state: 'ok' | 'warn' | 'bad' | 'unknown';
  summary: string;
  children?: React.ReactNode;
}> = ({ title, state, summary, children }) => {
  const dot =
    state === 'ok'
      ? 'bg-emerald-500'
      : state === 'warn'
        ? 'bg-amber-500'
        : state === 'bad'
          ? 'bg-rose-500'
          : 'bg-slate-300';

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          <p className="mt-0.5 text-[13px] text-slate-600">{summary}</p>
          {children && <div className="mt-3">{children}</div>}
        </div>
      </div>
    </section>
  );
};

const AdminHealthView: React.FC = () => {
  const [data, setData] = useState<HealthSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchSystemHealth());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run the health checks.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const status = data ? STATUS_STYLES[data.status] : null;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Overview"
        title="System health"
        description="Background jobs, merchant databases, and schema drift. Checked live — these numbers are never cached."
        actions={
          <div className="flex items-center gap-3">
            {status && (
              <span className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider ${status.chip}`}>
                {status.label}
              </span>
            )}
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-50"
            >
              {loading ? 'Checking…' : 'Re-check'}
            </button>
          </div>
        }
      />

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[13px] font-medium text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="text-[12px] font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <InlineLoader message="Running health checks…" />
        </div>
      ) : data ? (
        <div className="space-y-4">
          <Check
            title="Merchant databases"
            state={data.databases.unreachable.length > 0 ? 'bad' : 'ok'}
            summary={
              data.databases.unreachable.length > 0
                ? `${data.databases.unreachable.length} of ${data.databases.checked} merchants could not be reached.`
                : `All ${data.databases.checked} merchants answered.`
            }
          >
            {data.databases.unreachable.length > 0 && (
              <ul className="space-y-1.5">
                {data.databases.unreachable.map((row) => (
                  <li key={row.tenant_id} className="rounded-lg border border-rose-100 bg-rose-50 px-3 py-2">
                    <p className="text-[12px] font-semibold text-rose-800">
                      {row.name} <span className="font-mono font-normal text-rose-600">{row.tenant_id}</span>
                    </p>
                    <p className="mt-0.5 break-all font-mono text-[11px] text-rose-600">{row.error}</p>
                  </li>
                ))}
              </ul>
            )}
          </Check>

          <Check
            title="Schema drift"
            state={
              data.migrations === null
                ? 'unknown'
                : data.migrations.behind.length > 0
                  ? 'bad'
                  : 'ok'
            }
            summary={
              data.migrations === null
                ? 'Not applicable — every merchant shares one schema under single-database tenancy, so drift cannot occur.'
                : data.migrations.behind.length > 0
                  ? `${data.migrations.behind.length} merchant${data.migrations.behind.length === 1 ? '' : 's'} behind on migrations.`
                  : `All ${data.migrations.checked} merchants are up to date on ${data.migrations.expected_count} migrations.`
            }
          >
            {data.migrations && data.migrations.behind.length > 0 && (
              <ul className="space-y-1.5">
                {data.migrations.behind.map((row) => (
                  <li key={row.tenant_id} className="rounded-lg border border-rose-100 bg-rose-50 px-3 py-2">
                    <p className="text-[12px] font-semibold text-rose-800">
                      {row.name} <span className="font-mono font-normal text-rose-600">{row.tenant_id}</span>
                    </p>
                    {row.error ? (
                      <p className="mt-0.5 font-mono text-[11px] text-rose-600">{row.error}</p>
                    ) : (
                      <ul className="mt-1 space-y-0.5">
                        {(row.missing ?? []).map((migration) => (
                          <li key={migration} className="font-mono text-[11px] text-rose-600">
                            {migration}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Check>

          <Check
            title="Background jobs"
            state={
              data.jobs.failed === null ? 'unknown' : data.jobs.failed > 0 ? 'warn' : 'ok'
            }
            summary={
              data.jobs.failed === null
                ? `Not tracked — the ${data.jobs.driver} queue driver keeps no job table.`
                : `${data.jobs.failed} failed, ${data.jobs.queued ?? 0} queued on the ${data.jobs.driver} driver.`
            }
          >
            {data.jobs.recent_failures.length > 0 && (
              <ul className="space-y-1.5">
                {data.jobs.recent_failures.map((failure) => (
                  <li key={failure.id} className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2">
                    <p className="text-[11px] font-semibold text-amber-800">
                      {failure.queue} · {failure.failed_at}
                    </p>
                    <p className="mt-0.5 break-all font-mono text-[11px] text-amber-700">{failure.exception}</p>
                  </li>
                ))}
              </ul>
            )}
          </Check>

          <Check
            title="Cache"
            state={data.cache.writable ? 'ok' : 'bad'}
            summary={
              data.cache.writable
                ? `The ${data.cache.store} store accepted a write and read it back.`
                : `The ${data.cache.store} store is not writable. Dashboard and analytics figures will be recomputed on every request.`
            }
          >
            {data.cache.error && (
              <p className="break-all rounded-lg bg-rose-50 px-3 py-2 font-mono text-[11px] text-rose-700">
                {data.cache.error}
              </p>
            )}
          </Check>

          <p className="text-[11px] text-slate-400">
            Tenancy mode: {data.tenancy_mode === 'single_database' ? 'single database' : 'database per merchant'} ·
            checked {formatAdminDateTime(data.generated_at)}
          </p>
        </div>
      ) : null}
    </div>
  );
};

export default AdminHealthView;
