import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import AdminPageHeader from './components/AdminPageHeader';
import { formatCentsAsCurrency } from '../../utils/money';
import {
  describeTrialRemaining,
  fetchRevenue,
  formatPlanPrice,
  type CurrencyAmount,
  type RevenueSummary,
} from '../../services/platformBilling';

import { formatAdminDateTime } from './formatters';

const formatDate = (iso: string | null): string => formatAdminDateTime(iso);

/**
 * Per-currency money list.
 *
 * Every amount on this page is rendered through this rather than summed,
 * because a plan priced in USD and one priced in EUR do not add up. A single
 * "platform MRR" figure would be the most quoted wrong number in the console.
 */
const CurrencyList: React.FC<{ rows: CurrencyAmount[]; emptyLabel?: string }> = ({ rows, emptyLabel = '-' }) => {
  if (rows.length === 0) return <span className="text-slate-400">{emptyLabel}</span>;

  return (
    <div className="space-y-0.5">
      {rows.map((row) => (
        <p key={row.currency} className="text-[15px] font-semibold tabular-nums text-slate-900">
          {formatCentsAsCurrency(row.amount_cents, row.currency)}
          <span className="ml-1 text-[11px] font-medium text-slate-400">{row.currency}</span>
        </p>
      ))}
    </div>
  );
};

const AdminRevenueView: React.FC = () => {
  const [data, setData] = useState<RevenueSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchRevenue());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load revenue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const hasAnything = data && (data.recurring.length > 0 || data.plans.length > 0);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Revenue"
        title="Revenue"
        description="Recurring revenue, plan mix, collection, and churn. Amounts are shown per currency and never added together."
        actions={
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-50"
          >
            {loading ? 'Loading…' : 'Refresh'}
          </button>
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
          <InlineLoader message="Adding up subscriptions…" />
        </div>
      ) : !hasAnything ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <EmptyState
            message="No revenue to report yet."
            hint="Create a plan and put a merchant on it, and the numbers will appear here."
          />
          <div className="mt-4 flex justify-center">
            <Link
              to="/admin/plans"
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700"
            >
              Go to plans
            </Link>
          </div>
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Monthly recurring</p>
              <div className="mt-1.5">
                <CurrencyList rows={data.recurring.map((r) => ({ currency: r.currency, amount_cents: r.mrr_cents }))} />
              </div>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Annual run rate</p>
              <div className="mt-1.5">
                <CurrencyList rows={data.recurring.map((r) => ({ currency: r.currency, amount_cents: r.arr_cents }))} />
              </div>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Churn (30 days)</p>
              <p className="mt-1.5 text-2xl font-semibold leading-none text-slate-900">
                {/* Null, not 0% — a rate computed against no subscribers is
                    not a fact, and 0% would read as healthy retention. */}
                {data.churn.rate_pct === null ? '—' : `${data.churn.rate_pct}%`}
              </p>
              <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                {data.churn.canceled_30d} canceled
                {data.churn.rate_pct === null && ' · no comparison base'}
              </p>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Subscriptions</p>
              <p className="mt-1.5 text-2xl font-semibold leading-none text-slate-900">
                {data.subscriptions.total ?? 0}
              </p>
              <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                {data.subscriptions.active ?? 0} active · {data.subscriptions.trialing ?? 0} trialing
                {(data.subscriptions.past_due ?? 0) > 0 && (
                  <span className="text-amber-600"> · {data.subscriptions.past_due} past due</span>
                )}
              </p>
            </article>
          </div>

          <section className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">Outstanding</h3>
              <p className="mt-0.5 text-[12px] text-slate-500">{data.collection.open_count} open invoice(s)</p>
              <div className="mt-3">
                <CurrencyList rows={data.collection.outstanding} emptyLabel="Nothing outstanding" />
              </div>
            </div>

            <div
              className={`rounded-2xl border p-5 shadow-sm ${
                data.collection.overdue_count > 0 ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-white'
              }`}
            >
              <h3 className="text-sm font-bold text-slate-900">Overdue</h3>
              <p className="mt-0.5 text-[12px] text-slate-500">{data.collection.overdue_count} past their due date</p>
              <div className="mt-3">
                <CurrencyList rows={data.collection.overdue} emptyLabel="Nothing overdue" />
              </div>
              {data.collection.overdue_count > 0 && (
                <Link
                  to="/admin/invoices?overdue=1"
                  className="mt-3 inline-block text-[12px] font-semibold text-amber-800 underline"
                >
                  Review overdue invoices
                </Link>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">Collected (30 days)</h3>
              <p className="mt-0.5 text-[12px] text-slate-500">Payments recorded in the last month</p>
              <div className="mt-3">
                <CurrencyList rows={data.collection.collected_30d} emptyLabel="Nothing collected" />
              </div>

              {/* Gross, then what Stripe took, then what is left. A platform
                  that only shows the top figure does not know what it earns —
                  and the fee is the difference between the two. */}
              {(data.collection.net_30d?.length ?? 0) > 0 && (
                <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Processing fees
                    </p>
                    <div className="mt-1">
                      <CurrencyList rows={data.collection.fees_30d ?? []} emptyLabel="No fees" />
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Net</p>
                    <div className="mt-1">
                      <CurrencyList rows={data.collection.net_30d ?? []} emptyLabel="Nothing net" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {data.plans.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 px-5 py-3">
                <h3 className="text-sm font-bold text-slate-900">Plan mix</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-left">
                      <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Plan</th>
                      <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Price</th>
                      <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Subscribers</th>
                      <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Paying</th>
                      <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">MRR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.plans.map((plan) => (
                      <tr key={plan.plan_id} className="border-b border-slate-100 last:border-0">
                        <td className="px-4 py-3">
                          <span className="font-semibold text-slate-900">{plan.name}</span>
                          {plan.key.toLowerCase() !== plan.name.toLowerCase() && (
                            <span className="ml-2 font-mono text-[11px] text-slate-400">{plan.key}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-700">
                          {formatPlanPrice(plan.price_cents, plan.currency, plan.interval, formatCentsAsCurrency)}
                        </td>
                        <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-800">{plan.subscribers}</td>
                        <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-600">{plan.paying}</td>
                        <td className="px-4 py-3 text-right text-[13px] tabular-nums font-semibold text-slate-900">
                          {plan.mrr_cents > 0 ? formatCentsAsCurrency(plan.mrr_cents, plan.currency) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {data.trials_ending_soon.length > 0 && (
            <section className="rounded-2xl border border-blue-200 bg-blue-50 p-5">
              <h3 className="text-sm font-bold text-slate-900">Trials ending within a week</h3>
              <p className="mt-0.5 text-[12px] text-slate-600">The platform's nearest revenue decisions.</p>
              <ul className="mt-3 space-y-1.5">
                {data.trials_ending_soon.map((trial) => (
                  <li key={trial.tenant_id} className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="font-medium text-slate-800">
                      {trial.tenant_id}
                      {trial.plan_name && <span className="ml-2 text-slate-500">{trial.plan_name}</span>}
                    </span>
                    <span className="flex items-baseline gap-2 tabular-nums text-slate-600">
                      {formatDate(trial.trial_ends_at)}
                      {/* The panel is sorted by urgency, so the count is the
                          column an admin is actually scanning. */}
                      {describeTrialRemaining(trial.trial_days_remaining) && (
                        <span
                          className={
                            (trial.trial_days_remaining ?? 99) <= 3
                              ? 'text-[12px] font-semibold text-amber-600'
                              : 'text-[12px] font-medium text-blue-600'
                          }
                        >
                          {describeTrialRemaining(trial.trial_days_remaining)}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : null}
    </div>
  );
};

export default AdminRevenueView;
