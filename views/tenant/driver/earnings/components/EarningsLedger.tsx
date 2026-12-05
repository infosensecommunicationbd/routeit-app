import React, { useCallback, useEffect, useMemo, useState } from 'react';
import EmptyState from '../../../../../components/common/EmptyState';
import InlineLoader from '../../../../../components/common/InlineLoader';
import {
  fetchDriverEarningsLedger,
  type EarningLedgerEntry,
  type DriverEarningSource,
} from '../../../../../services/driverApp';
import { formatDate } from '../helpers';
import { formatCentsAsCurrency } from '../../../../../utils/money';
import { withSingleHash } from '../../../../../utils/orderNumber';

/**
 * Itemized earnings ledger — every credit that makes up the driver's balance:
 * per-delivery takes AND referral bonuses (order_id null). Referral rewards are
 * otherwise invisible here (no payout / no delivery row), which made the
 * balance unexplainable. Self-contained: fetches its own data.
 */

const SOURCE_LABEL: Record<DriverEarningSource, string> = {
  delivery: 'Delivery',
  referral: 'Referral reward',
  adjustment: 'Adjustment',
};

const SOURCE_TONE: Record<DriverEarningSource, string> = {
  delivery: 'text-blue-700 bg-blue-50 border-blue-200',
  referral: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  adjustment: 'text-gray-700 bg-gray-50 border-gray-200',
};

const STATUS_TONE: Record<string, string> = {
  Pending: 'text-amber-700 bg-amber-50 border-amber-200',
  Paid: 'text-emerald-700 bg-emerald-50 border-emerald-200',
};

type SourceFilter = '' | DriverEarningSource;

const FILTERS: { key: SourceFilter; label: string }[] = [
  { key: '', label: 'All' },
  { key: 'delivery', label: 'Deliveries' },
  { key: 'referral', label: 'Referrals' },
];

const reference = (e: EarningLedgerEntry): string => {
  if (e.order_ref) return withSingleHash(e.order_ref);
  if (e.order_number) return withSingleHash(e.order_number);
  if (e.source === 'referral') return 'Referral bonus';
  return '—';
};

const EarningsLedger: React.FC = () => {
  const [entries, setEntries] = useState<EarningLedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<SourceFilter>('');

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        // Fetch EVERY page, not just the first 100. The header sums these rows
        // into "Showing N · $total", so a first-page-only load made that total
        // silently understate a driver with >100 credits and never reconcile
        // with the summary stat cards. Hard-capped so a pathological account
        // can't loop unbounded.
        const all: EarningLedgerEntry[] = [];
        let page = 1;
        let lastPage = 1;
        const MAX_PAGES = 50;
        do {
          const res = await fetchDriverEarningsLedger({ source: source || undefined, per_page: 100, page });
          all.push(...res.data);
          lastPage = res.meta?.last_page ?? page;
          page += 1;
        } while (page <= lastPage && page <= MAX_PAGES);
        if (!cancelled) setEntries(all);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load earnings ledger');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [source]);

  useEffect(() => load(), [load]);

  const total = useMemo(
    () => entries.reduce((sum, e) => sum + (Number.isFinite(e.amount_cents) ? e.amount_cents : 0), 0),
    [entries],
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-0.5 rounded-lg border border-gray-200 bg-gray-50 p-0.5">
          {FILTERS.map((f) => (
            <button
              key={f.key || 'all'}
              type="button"
              onClick={() => setSource(f.key)}
              className={`rounded-md px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                source === f.key ? 'bg-white text-[#2548AB] shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        {!loading && !error && entries.length > 0 && (
          <p className="text-[12px] text-gray-500">
            Showing {entries.length} {entries.length === 1 ? 'entry' : 'entries'} · {formatCentsAsCurrency(total, entries[0]?.currency ?? 'USD')}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-gray-100 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <InlineLoader message="Loading earnings ledger…" className="py-12" />
        ) : error ? (
          <div className="m-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] font-medium text-rose-700">{error}</div>
        ) : entries.length === 0 ? (
          <EmptyState
            message="No earnings yet."
            hint="Completed deliveries and referral rewards appear here as they're earned."
            className="py-12"
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-gray-100 text-[11px] uppercase tracking-wide text-gray-500">
                    {['Date', 'Type', 'Reference', 'Status', 'Amount'].map((h) => (
                      <th key={h} className={`px-5 py-3 font-semibold ${h === 'Amount' ? 'text-right' : ''}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {entries.map((e) => (
                    <tr key={e.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-5 py-3.5 text-[12px] text-gray-500">{formatDate(e.earned_at)}</td>
                      <td className="px-5 py-3.5">
                        <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${SOURCE_TONE[e.source]}`}>
                          {SOURCE_LABEL[e.source]}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-[12px] text-gray-600">{reference(e)}</td>
                      <td className="px-5 py-3.5">
                        <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONE[e.status] ?? STATUS_TONE.Pending}`}>
                          {e.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right text-[13px] font-semibold text-gray-900 tabular-nums">
                        {formatCentsAsCurrency(e.amount_cents, e.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-gray-100">
              {entries.map((e) => (
                <div key={e.id} className="px-4 py-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${SOURCE_TONE[e.source]}`}>
                        {SOURCE_LABEL[e.source]}
                      </span>
                      <p className="mt-1 text-[11px] text-gray-500">{reference(e)} · {formatDate(e.earned_at)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[13px] font-bold text-gray-900 tabular-nums">{formatCentsAsCurrency(e.amount_cents, e.currency)}</p>
                      <span className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_TONE[e.status] ?? STATUS_TONE.Pending}`}>
                        {e.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {!loading && !error && entries.length > 0 && (
        // Each row's Paid/Pending badge reflects how payouts settled whole rows
        // oldest-first (a payout can leave a larger row still "Pending" even
        // after paying most of the balance), so summing the badges won't equal
        // the Paid/Balance stat cards above — those are derived from lifetime
        // totals and are the authoritative figures.
        <p className="text-[11px] text-gray-400">
          Row status reflects how payouts settled each entry; your balance cards above are the authoritative totals.
        </p>
      )}
    </div>
  );
};

export default EarningsLedger;
