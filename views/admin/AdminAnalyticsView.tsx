import React, { useCallback, useEffect, useMemo, useState } from 'react';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import AdminPageHeader from './components/AdminPageHeader';
import DegradedNotice from './components/DegradedNotice';
import { compactNumber } from './components/AdminStatCard';
import { formatCentsAsCurrency } from '../../utils/money';
import { fetchTenantBreakdown, type MerchantMetricRow, type TenantBreakdown } from '../../services/platformMetrics';

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
];

type SortKey = 'orders' | 'gmv_cents' | 'success_rate' | 'name';

import { formatAdminDateTime } from './formatters';

const formatDate = (iso: string | null): string => formatAdminDateTime(iso, 'Never');

/**
 * Inline magnitude bar for the leaderboard.
 *
 * A bar in the cell rather than a separate bar chart: the table already
 * carries the labels and the exact figures, so a chart beside it would repeat
 * both. The bar adds the one thing the number alone does not — relative size
 * at a glance, down the column.
 */
const MagnitudeBar: React.FC<{ value: number; max: number }> = ({ value, max }) => {
  const pct = max > 0 ? Math.max((value / max) * 100, value > 0 ? 2 : 0) : 0;
  return (
    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full bg-[#2548AB]" style={{ width: `${pct}%` }} />
    </div>
  );
};

const AdminAnalyticsView: React.FC = () => {
  const [data, setData] = useState<TenantBreakdown | null>(null);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('orders');
  const [showInactive, setShowInactive] = useState(false);

  const load = useCallback(async (windowDays: number) => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchTenantBreakdown(windowDays));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load merchant analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(days);
  }, [load, days]);

  const rows = useMemo(() => {
    const source = (data?.merchants ?? []).filter((row) => showInactive || row.is_active);
    const sorted = [...source];

    sorted.sort((a, b) => {
      if (sortKey === 'name') return a.name.localeCompare(b.name);
      if (sortKey === 'success_rate') {
        // Merchants with no orders have no rate; they sort last rather than
        // as zero, which would read as "every delivery failed".
        if (a.success_rate === null && b.success_rate === null) return 0;
        if (a.success_rate === null) return 1;
        if (b.success_rate === null) return -1;
        return b.success_rate - a.success_rate;
      }
      return b[sortKey] - a[sortKey];
    });

    return sorted;
  }, [data, sortKey, showInactive]);

  const maxOrders = useMemo(() => Math.max(1, ...rows.map((row) => row.orders)), [rows]);

  // Totals are per-currency for the same reason the dashboard's are: adding
  // GMV across merchants that bill in different currencies is arithmetic on
  // unlike units.
  const totals = useMemo(() => {
    const byCurrency = new Map<string, number>();
    let orders = 0;
    for (const row of rows) {
      orders += row.orders;
      byCurrency.set(row.currency, (byCurrency.get(row.currency) ?? 0) + row.gmv_cents);
    }
    return { orders, byCurrency: Array.from(byCurrency.entries()).sort((a, b) => b[1] - a[1]) };
  }, [rows]);

  const activeMerchants = rows.filter((row) => row.orders > 0).length;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Overview"
        title="Merchant analytics"
        description="Order volume, delivery success, and value per merchant across the estate."
        actions={
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 p-0.5">
            {RANGES.map((range) => (
              <button
                key={range.days}
                type="button"
                onClick={() => setDays(range.days)}
                aria-pressed={days === range.days}
                className={`rounded-md px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
                  days === range.days ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {range.label}
              </button>
            ))}
          </div>
        }
      />

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[13px] font-medium text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={() => void load(days)} className="text-[12px] font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {data && <DegradedNotice degraded={data.degraded} />}

      {data && rows.length > 0 && (
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Orders</p>
            <p className="mt-1.5 text-xl font-semibold text-slate-900">{compactNumber(totals.orders)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Merchants with orders</p>
            <p className="mt-1.5 text-xl font-semibold text-slate-900">
              {activeMerchants}
              <span className="text-sm font-medium text-slate-400"> of {rows.length}</span>
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Value</p>
            <div className="mt-1.5 space-y-0.5">
              {totals.byCurrency.slice(0, 3).map(([currency, cents]) => (
                <p key={currency} className="text-[13px] font-semibold tabular-nums text-slate-900">
                  {formatCentsAsCurrency(cents, currency)}
                  <span className="ml-1 text-[11px] font-medium text-slate-400">{currency}</span>
                </p>
              ))}
              {totals.byCurrency.length === 0 && <p className="text-[13px] text-slate-400">-</p>}
            </div>
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
          <h3 className="text-sm font-bold text-slate-900">Merchant leaderboard</h3>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="rounded border-slate-300"
              />
              Include inactive
            </label>
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              aria-label="Sort merchants by"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-slate-700 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            >
              <option value="orders">Most orders</option>
              <option value="gmv_cents">Highest value</option>
              <option value="success_rate">Best success rate</option>
              <option value="name">Name</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-8">
            <InlineLoader message="Gathering per-merchant numbers…" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-8">
            <EmptyState
              message="No merchants to show."
              hint={showInactive ? undefined : 'Try including inactive merchants.'}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Merchant</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Orders</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Change
                  </th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Success
                  </th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Value
                  </th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Drivers
                  </th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Last order
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row: MerchantMetricRow) => (
                  <tr key={row.tenant_id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{row.name}</span>
                        {!row.is_active && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Inactive
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">{row.code ?? row.tenant_id}</div>
                    </td>
                    <td className="w-40 px-4 py-3">
                      <span className="text-[13px] font-semibold tabular-nums text-slate-800">
                        {row.orders.toLocaleString()}
                      </span>
                      <MagnitudeBar value={row.orders} max={maxOrders} />
                    </td>
                    <td className="px-4 py-3 text-right text-[12px] tabular-nums">
                      {row.orders_delta_pct === null ? (
                        <span className="text-slate-400">-</span>
                      ) : (
                        <span className={row.orders_delta_pct >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                          <span aria-hidden>{row.orders_delta_pct >= 0 ? '▲' : '▼'}</span>{' '}
                          {row.orders_delta_pct > 0 ? '+' : ''}
                          {row.orders_delta_pct.toFixed(1)}%
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-700">
                      {row.success_rate === null ? (
                        <span className="text-slate-400" title="No orders in this period">
                          -
                        </span>
                      ) : (
                        `${row.success_rate}%`
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-800">
                      {formatCentsAsCurrency(row.gmv_cents, row.currency)}
                    </td>
                    <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-600">{row.drivers}</td>
                    <td className="px-4 py-3 text-right text-[12px] text-slate-500">{formatDate(row.last_order_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default AdminAnalyticsView;
