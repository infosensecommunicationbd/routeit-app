import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import InlineLoader from '../../components/common/InlineLoader';
import AdminPageHeader from './components/AdminPageHeader';
import AdminStatCard, { compactNumber } from './components/AdminStatCard';
import DegradedNotice from './components/DegradedNotice';
import { formatCentsAsCurrency } from '../../utils/money';
import { adminCan } from '../../services/platformAdmin';
import { fetchPlatformOverview, type PlatformOverview } from '../../services/platformMetrics';

/** Queue tiles link straight to the page that clears them. */
interface QueueEntry {
  label: string;
  /** Null when the count could not be read — rendered as unknown, never as 0. */
  count: number | null;
  to: string;
  visible: boolean;
}

const relativeTime = (iso: string): string => {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const seconds = Math.round((Date.now() - then) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return `${Math.floor(seconds / 3600)}h ago`;
};

const AdminDashboardView: React.FC = () => {
  const [data, setData] = useState<PlatformOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (fresh = false) => {
    if (fresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    try {
      setData(await fetchPlatformOverview(fresh));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load platform metrics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const queues: QueueEntry[] = data
    ? [
        {
          label: 'Open support tickets',
          count: data.queues.open_tickets,
          to: '/admin/support-tickets',
          visible: adminCan('platform.support.view'),
        },
        {
          label: 'Payouts awaiting review',
          count: data.queues.pending_payouts,
          to: '/admin/payouts',
          visible: adminCan('platform.payouts.view'),
        },
        {
          label: 'Plan requests awaiting a decision',
          count: data.queues.pending_plan_requests ?? null,
          to: '/admin/plan-requests',
          visible: adminCan('platform.billing.view'),
        },
      ].filter((entry) => entry.visible)
    : [];

  const headlineGmv = data?.gmv[0] ?? null;
  const otherCurrencies = Math.max((data?.gmv.length ?? 0) - 1, 0);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Overview"
        title="Platform dashboard"
        description={
          data
            ? `Across ${data.tenants.active} active merchant${data.tenants.active === 1 ? '' : 's'}. Trailing ${data.window_days} days, ${data.timezone}.`
            : 'Estate-wide numbers across every merchant.'
        }
        actions={
          <div className="flex items-center gap-3">
            {data && <span className="text-[11px] text-slate-400">Updated {relativeTime(data.generated_at)}</span>}
            <button
              type="button"
              onClick={() => void load(true)}
              disabled={refreshing || loading}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-50"
            >
              {refreshing ? 'Refreshing…' : 'Refresh'}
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
          <InlineLoader message="Gathering numbers from every merchant…" />
        </div>
      ) : data ? (
        <>
          <DegradedNotice degraded={data.degraded} />

          {/* KPI row. Figures are the point of this page, so it leads with them. */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <AdminStatCard
              label="Orders"
              value={compactNumber(data.orders.current)}
              hint={`${compactNumber(data.orders.today)} today · ${compactNumber(data.orders.previous)} in the previous 30 days`}
              delta={data.orders.delta_pct}
            />

            <AdminStatCard
              label="Gross merchandise value"
              value={
                headlineGmv
                  ? formatCentsAsCurrency(headlineGmv.current_cents, headlineGmv.currency)
                  : formatCentsAsCurrency(0, 'USD')
              }
              // Currencies are never summed — merchants bill in their own, so
              // the tile leads with the largest and names the rest.
              hint={
                otherCurrencies > 0
                  ? `${headlineGmv?.currency} · ${otherCurrencies} other currenc${otherCurrencies === 1 ? 'y' : 'ies'} below`
                  : headlineGmv?.currency
              }
              delta={headlineGmv?.delta_pct ?? null}
            />

            <AdminStatCard
              label="Merchants"
              value={compactNumber(data.tenants.active)}
              hint={`${data.tenants.inactive} inactive · ${data.tenants.new_30d} new`}
              sparkline={data.signups.map((point) => point.count)}
              sparklineLabel="Daily merchant signups"
            />

            <AdminStatCard
              label="Drivers online"
              value={compactNumber(data.drivers.online)}
              hint={`of ${compactNumber(data.drivers.total)} registered`}
            />
          </div>

          {/* Everything waiting on a person. */}
          {queues.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">Waiting on you</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {queues.map((queue) => (
                  <Link
                    key={queue.to}
                    to={queue.to}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition ${
                      (queue.count ?? 0) > 0
                        ? 'border-amber-200 bg-amber-50 hover:border-amber-400'
                        : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <span className="text-[13px] font-semibold text-slate-700">{queue.label}</span>
                    <span
                      className={`text-lg font-semibold tabular-nums ${
                        (queue.count ?? 0) > 0 ? 'text-amber-700' : 'text-slate-400'
                      }`}
                      title={queue.count === null ? 'This count could not be read' : undefined}
                    >
                      {queue.count ?? '—'}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Per-currency GMV. The tile above shows one; this shows all of them. */}
          {data.gmv.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">Value by currency</h3>
              <p className="mt-0.5 text-[12px] text-slate-500">
                Merchants bill in their own currency, so these are never added together.
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[420px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left">
                      <th className="py-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">Currency</th>
                      <th className="py-2 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Last {data.window_days} days
                      </th>
                      <th className="py-2 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Previous
                      </th>
                      <th className="py-2 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Change
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.gmv.map((row) => (
                      <tr key={row.currency} className="border-b border-slate-100 last:border-0">
                        <td className="py-2 font-semibold text-slate-800">{row.currency}</td>
                        <td className="py-2 text-right tabular-nums text-slate-800">
                          {formatCentsAsCurrency(row.current_cents, row.currency)}
                        </td>
                        <td className="py-2 text-right tabular-nums text-slate-500">
                          {formatCentsAsCurrency(row.previous_cents, row.currency)}
                        </td>
                        <td className="py-2 text-right tabular-nums">
                          {row.delta_pct === null ? (
                            <span className="text-slate-400">-</span>
                          ) : (
                            <span className={row.delta_pct >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                              <span aria-hidden>{row.delta_pct >= 0 ? '▲' : '▼'}</span>{' '}
                              {row.delta_pct > 0 ? '+' : ''}
                              {row.delta_pct.toFixed(1)}%
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Customers</p>
              <p className="mt-1.5 text-xl font-semibold text-slate-900">{compactNumber(data.customers.total)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">New merchants (7 days)</p>
              <p className="mt-1.5 text-xl font-semibold text-slate-900">{data.tenants.new_7d}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">New merchants (30 days)</p>
              <p className="mt-1.5 text-xl font-semibold text-slate-900">{data.tenants.new_30d}</p>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
};

export default AdminDashboardView;
