import React, { useCallback, useEffect, useMemo, useState } from 'react';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import AdminPageHeader from './components/AdminPageHeader';
import { formatAdminDateTime } from './formatters';
import AssignPlanModal from './billing/AssignPlanModal';
import { formatCentsAsCurrency } from '../../utils/money';
import { adminCan } from '../../services/platformAdmin';
import {
  fetchSubscriptions,
  SUBSCRIPTION_STATUS_STYLES,
  type PlanSummary,
  type SubscriptionRow,
  type SubscriptionsPayload,
  describeTrialRemaining,
} from '../../services/platformBilling';

const formatDate = (iso: string | null): string => formatAdminDateTime(iso);

type SortKey = 'merchant' | 'plan' | 'status' | 'price' | 'mrr' | 'renews';

const SORT_ACCESSORS: Record<SortKey, (row: SubscriptionRow) => string | number> = {
  merchant: (row) => row.merchant_name.toLowerCase(),
  plan: (row) => (row.subscription?.plan?.name ?? '').toLowerCase(),
  status: (row) => (row.subscription?.status_label ?? 'None').toLowerCase(),
  price: (row) => row.subscription?.effective_price_cents ?? -1,
  mrr: (row) => row.subscription?.mrr_cents ?? -1,
  // ISO strings order lexicographically; rows without a period end sort
  // as '' (first ascending, last descending).
  renews: (row) => row.subscription?.current_period_end ?? '',
};

const AdminSubscriptionsView: React.FC = () => {
  const [data, setData] = useState<SubscriptionsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [target, setTarget] = useState<SubscriptionRow | null>(null);
  // The API returns every row in one payload, so sorting is a pure
  // client-side concern — default matches the API's merchant-name order.
  const [sortKey, setSortKey] = useState<SortKey>('merchant');
  const [sortDir, setSortDir] = useState<1 | -1>(1);

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((d) => (d === 1 ? -1 : 1));
    } else {
      setSortKey(key);
      setSortDir(1);
    }
  };

  const canManage = adminCan('platform.billing.manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchSubscriptions());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load subscriptions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = useMemo(() => {
    const all = data?.rows ?? [];
    const term = search.trim().toLowerCase();

    const filtered = all.filter((row) => {
      // "none" covers merchants who have never been put on a plan — the
      // first question this page has to answer.
      const statusKey = row.subscription?.status ?? 'none';
      if (statusFilter && statusFilter !== statusKey) return false;

      if (!term) return true;
      return (
        row.merchant_name.toLowerCase().includes(term) ||
        (row.merchant_code ?? '').toLowerCase().includes(term) ||
        row.tenant_id.toLowerCase().includes(term)
      );
    });

    const accessor = SORT_ACCESSORS[sortKey];
    return [...filtered].sort((a, b) => {
      const av = accessor(a);
      const bv = accessor(b);
      const cmp = typeof av === 'number' && typeof bv === 'number'
        ? av - bv
        : String(av).localeCompare(String(bv));
      return cmp * sortDir;
    });
  }, [data, statusFilter, search, sortKey, sortDir]);

  const unassignedCount = useMemo(
    () => (data?.rows ?? []).filter((row) => row.subscription === null).length,
    [data],
  );

  const plans: PlanSummary[] = data?.plans ?? [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Revenue"
        title="Subscriptions"
        description="Which merchants are on which plan. Merchants with no plan are listed too — until one is assigned, nothing is restricted for them."
      />

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] font-medium text-emerald-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="text-[12px] font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[13px] font-medium text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="text-[12px] font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {plans.length === 0 && !loading && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] font-medium text-amber-900">
          No plans exist yet, so no merchant can be put on one. Create a plan first.
        </div>
      )}

      {unassignedCount > 0 && !loading && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] text-slate-600 shadow-sm">
          <span className="font-semibold text-slate-900">{unassignedCount}</span> merchant
          {unassignedCount === 1 ? ' is' : 's are'} not on a plan.
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-5 py-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search merchants…"
            aria-label="Search merchants"
            className="w-56 rounded-lg border border-slate-200 px-3 py-1.5 text-[12px] font-medium text-slate-700 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] font-medium text-slate-700 focus:border-slate-900 focus:outline-none"
          >
            <option value="">All statuses</option>
            <option value="none">No plan</option>
            {(data?.statuses ?? []).map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="p-8">
            <InlineLoader message="Loading subscriptions…" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-8">
            <EmptyState message="No merchants match these filters." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  {(
                    [
                      { key: 'merchant', label: 'Merchant' },
                      { key: 'plan', label: 'Plan' },
                      { key: 'status', label: 'Status' },
                      { key: 'price', label: 'Price', right: true },
                      { key: 'mrr', label: 'MRR', right: true },
                      { key: 'renews', label: 'Renews', right: true },
                    ] as Array<{ key: SortKey; label: string; right?: boolean }>
                  ).map((col) => (
                    <th key={col.key} className={`px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 ${col.right ? 'text-right' : ''}`}>
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        aria-sort={sortKey === col.key ? (sortDir === 1 ? 'ascending' : 'descending') : undefined}
                        className="inline-flex items-center gap-1 uppercase tracking-wider transition hover:text-slate-900"
                        title={`Sort by ${col.label.toLowerCase()}`}
                      >
                        {col.label}
                        <span className={sortKey === col.key ? 'text-slate-900' : 'text-slate-300'}>
                          {sortKey === col.key ? (sortDir === 1 ? '↑' : '↓') : '↕'}
                        </span>
                      </button>
                    </th>
                  ))}
                  {canManage && <th className="px-4 py-3" />}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const sub = row.subscription;
                  const statusKey = sub?.status ?? 'none';

                  return (
                    <tr key={row.tenant_id} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{row.merchant_name}</span>
                          {!row.merchant_active && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              Inactive
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">{row.merchant_code ?? row.tenant_id}</div>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-slate-700">
                        {sub?.plan?.name ?? <span className="text-slate-400">No plan</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${SUBSCRIPTION_STATUS_STYLES[statusKey]}`}
                        >
                          {sub?.status_label ?? 'None'}
                        </span>
                        {(() => {
                          const trialEnd = sub?.trial_ends_at && sub.status === 'trialing' ? formatDate(sub.trial_ends_at) : null;
                          const cancelAt = sub?.cancel_at ? formatDate(sub.cancel_at) : null;
                          // The count is what tells an admin which trials need
                          // chasing this week; the date alone makes them work
                          // it out per row.
                          const remaining = trialEnd ? describeTrialRemaining(sub?.trial_days_remaining) : null;
                          const countdown = remaining ? <> &middot; {remaining}</> : null;
                          // A trial set to cancel (no card, or the merchant
                          // cancelled) ends on the trial's last day — one
                          // date, said once, rather than two identical lines.
                          if (trialEnd && cancelAt === trialEnd) {
                            return (
                              <div className="mt-0.5 text-[11px] text-amber-600">
                                Trial ends {trialEnd} · won't convert{countdown}
                              </div>
                            );
                          }
                          return (
                            <>
                              {cancelAt && <div className="mt-0.5 text-[11px] text-amber-600">Cancels {cancelAt}</div>}
                              {trialEnd && (
                                <div
                                  className={`mt-0.5 text-[11px] ${
                                    (sub?.trial_days_remaining ?? 99) <= 3 ? 'font-semibold text-amber-600' : 'text-blue-600'
                                  }`}
                                >
                                  Trial ends {trialEnd}{countdown}
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-800">
                        {sub ? formatCentsAsCurrency(sub.effective_price_cents, sub.currency) : '-'}
                        {sub?.price_cents_override !== null && sub?.price_cents_override !== undefined && (
                          <div className="text-[10px] font-medium uppercase tracking-wider text-violet-600">Custom</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-600">
                        {sub && sub.mrr_cents > 0 ? formatCentsAsCurrency(sub.mrr_cents, sub.currency) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right text-[12px] text-slate-500">
                        {/* While trialing, current_period_end IS the trial
                            end — the Status column already prints it as
                            "Trial ends {date}". Repeating the same date
                            here makes one event look like two dates on
                            the row; nothing renews until the trial
                            converts, so the honest value is "—". */}
                        {sub?.status === 'trialing' ? '—' : formatDate(sub?.current_period_end ?? null)}
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={plans.length === 0}
                            onClick={() => setTarget(row)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {sub ? 'Manage' : 'Assign plan'}
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AssignPlanModal
        open={target !== null}
        row={target}
        plans={plans}
        onClose={() => setTarget(null)}
        onSaved={(message) => {
          setTarget(null);
          setNotice(message);
          void load();
        }}
      />
    </div>
  );
};

export default AdminSubscriptionsView;
