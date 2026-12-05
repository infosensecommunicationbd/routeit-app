import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DataTable from '../../../../components/common/DataTable';
import type { ColDef, DataTableAction, DataTableApi } from '../../../../components/common/DataTable';
import { DateRangePicker } from '../../orders/components/DateRangePicker';
import { FilterButton, ClearAllButton, SingleSelect, FILTER_STYLES } from '../../../../components/common/FilterDropdown';
import { formatMoney } from '../../../../utils/money';
import { formatInMerchantTz } from '../../../../utils/date';
import { referralStatusTone } from '../../../../services/referralStatus';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import {
  fetchMerchantReferrals,
  fetchMerchantReferralStats,
  rewardMerchantReferral,
  type MerchantReferral,
  type MerchantReferralStats,
  type MerchantReferralQuery,
} from '../../../../services/referrals';

/* ─── Status helpers ──────────────────────────────────────────────────── */

// Merchant-facing labels (the driver view uses its own wording). Badge TONES
// come from the shared services/referralStatus.ts so both audiences match.
const MERCHANT_STATUS_LABELS: Record<string, string> = {
  pending:   'Pending',
  completed: 'Completed',
  rewarded:  'Rewarded',
};

// Render in the merchant's timezone so driver + merchant referral dates line up
// (a browser-local date could show the previous/next day across a tz boundary).
function formatDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  return formatInMerchantTz(iso, { month: 'short', day: 'numeric', year: 'numeric' }) || '-';
}

const ReferralStatusBadge: React.FC<{ status: MerchantReferral['status'] }> = ({ status }) => {
  const tone = referralStatusTone(status);
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tone.text} ${tone.bg} ${tone.border}`}>
      {MERCHANT_STATUS_LABELS[status] ?? MERCHANT_STATUS_LABELS.pending}
    </span>
  );
};

/* ─── Columns ─────────────────────────────────────────────────────────── */

function getReferralColumns(currency: string): ColDef<MerchantReferral>[] {
  return [
    {
      field: 'referrer_name', headerName: 'Referrer', flex: 1.4, minWidth: 140,
      valueGetter: (p: any) => p.data?.referrer_name || '',
      comparator: (a: string, b: string) => String(a ?? '').localeCompare(String(b ?? ''), undefined, { sensitivity: 'base' }),
      cellRenderer: (p: any) => <span className="text-[13px] font-semibold text-gray-900 dark:text-white">{p.data?.referrer_name}</span>,
    },
    {
      field: 'referred_name', headerName: 'Referred', flex: 1.4, minWidth: 140,
      valueGetter: (p: any) => p.data?.referred_name || '',
      comparator: (a: string, b: string) => String(a ?? '').localeCompare(String(b ?? ''), undefined, { sensitivity: 'base' }),
      cellRenderer: (p: any) => <span className="text-[13px] text-gray-700 dark:text-slate-200">{p.data?.referred_name}</span>,
    },
    {
      field: 'referral_code', headerName: 'Code', flex: 1, minWidth: 100, sortable: false,
      cellRenderer: (p: any) => (
        <span className="font-mono text-[12px] text-gray-600 bg-gray-100 rounded px-1.5 py-0.5 dark:bg-slate-700 dark:text-slate-200" data-no-sentence-case="true">{p.data?.referral_code}</span>
      ),
    },
    {
      field: 'invited_at', headerName: 'Invited', flex: 1, minWidth: 110,
      valueGetter: (p: any) => { const t = p.data?.invited_at ? new Date(p.data.invited_at).getTime() : 0; return Number.isNaN(t) ? 0 : t; },
      comparator: (a: number, b: number) => a - b,
      cellRenderer: (p: any) => <span className="text-[12px] text-gray-500 dark:text-slate-400">{formatDate(p.data?.invited_at)}</span>,
    },
    {
      field: 'completed_at', headerName: 'Completed', flex: 1, minWidth: 110,
      valueGetter: (p: any) => { const t = p.data?.completed_at ? new Date(p.data.completed_at).getTime() : 0; return Number.isNaN(t) ? 0 : t; },
      comparator: (a: number, b: number) => a - b,
      cellRenderer: (p: any) => <span className="text-[12px] text-gray-500 dark:text-slate-400">{formatDate(p.data?.completed_at)}</span>,
    },
    {
      field: 'status', headerName: 'Status', flex: 1, minWidth: 110, filter: false,
      cellRenderer: (p: any) => (p.data ? <ReferralStatusBadge status={p.data.status} /> : null),
    },
    {
      field: 'reward_amount', headerName: 'Reward', flex: 0.9, minWidth: 100,
      valueGetter: (p: any) => p.data?.reward_amount ?? 0,
      comparator: (a: number, b: number) => a - b,
      cellRenderer: (p: any) => {
        const amt = p.data?.reward_amount ?? 0;
        return <span className="text-[12px] font-semibold tabular-nums text-gray-900 dark:text-white">{amt > 0 ? formatMoney(amt, currency) : '-'}</span>;
      },
    },
  ];
}

/* ─── Stat cards ──────────────────────────────────────────────────────── */

const StatCard: React.FC<{ label: string; value: string | number; tone?: string }> = ({ label, value, tone = 'text-gray-900' }) => (
  <div className="rounded-xl border border-gray-100 bg-white px-4 py-3 shadow-sm dark:border-slate-700 dark:bg-slate-800">
    <p className="text-[11px] font-medium text-gray-500 dark:text-slate-400">{label}</p>
    <p className={`mt-0.5 text-lg font-bold ${tone}`}>{value}</p>
  </div>
);

/* ─── Bulk reward bar ─────────────────────────────────────────────────── */

const ReferralBulkBar: React.FC<{
  count: number;
  onReward: () => void;
  onClear: () => void;
}> = ({ count, onReward, onClear }) => (
  <div className="bg-[#2548AB] text-white rounded-xl px-4 py-2.5 flex items-center gap-3 flex-wrap shadow-lg">
    <span className="text-[12px] font-semibold" data-no-sentence-case="true">{count} selected</span>
    <div className="hidden sm:block w-px h-5 bg-white/20" />
    <button onClick={onReward} className="px-3 py-1 text-[11px] font-medium bg-emerald-500/80 rounded-lg hover:bg-emerald-500 transition-colors">Reward</button>
    <div className="flex-1" />
    <button onClick={onClear} className="rounded-lg border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/20">Clear selection</button>
  </div>
);

/* ─── Main tab ─────────────────────────────────────────────────────────── */

type StatusFilter = 'pending' | 'completed' | 'rewarded' | '';

export const ReferralsTab: React.FC = () => {
  const merchantBrand = useMerchantBrand();
  const [referrals, setReferrals] = useState<MerchantReferral[]>([]);
  const [stats, setStats] = useState<MerchantReferralStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('');
  const [showFilters, setShowFilters] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selected, setSelected] = useState<MerchantReferral[]>([]);
  const [gridApi, setGridApi] = useState<DataTableApi | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Single shared dismiss timer — clear the prior one before re-arming so a
  // second toast can't be cleared early by the first toast's timeout.
  const flashToast = useCallback((tone: 'success' | 'error', message: string) => {
    setToast({ tone, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const clearSelection = useCallback(() => { setSelected([]); gridApi?.deselectAll(); }, [gridApi]);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);

    const query: MerchantReferralQuery = { per_page: 50 };
    if (statusFilter) query.status = statusFilter as MerchantReferralQuery['status'];
    if (dateFrom) query.date_from = dateFrom;
    if (dateTo)   query.date_to = dateTo;

    Promise.all([
      fetchMerchantReferrals(query),
      fetchMerchantReferralStats(),
    ])
      .then(([list, s]) => {
        if (cancelled) return;
        setReferrals(list.referrals);
        setStats(s);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load referral data');
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [statusFilter, dateFrom, dateTo]);

  useEffect(() => {
    const cleanup = load();
    return cleanup;
  }, [load]);

  // A filter change can drop a previously-selected row from the list — clear
  // the selection so the bulk bar never acts on rows no longer shown.
  useEffect(() => { setSelected([]); }, [statusFilter, dateFrom, dateTo]);

  const handleReward = useCallback(async (r: MerchantReferral) => {
    setBusy(true);
    try {
      await rewardMerchantReferral(r.id);
      flashToast('success', 'Referral rewarded — the bonus is now in the driver’s earnings.');
      load(); // refetches the list, stats and settings together
    } catch (e) {
      flashToast('error', e instanceof Error ? e.message : 'Could not reward referral.');
    } finally {
      setBusy(false);
    }
  }, [flashToast, load]);

  const handleBulkReward = useCallback(async () => {
    const targets = selected.filter((r) => r.status !== 'rewarded');
    if (targets.length === 0) { flashToast('error', 'No rewardable referrals selected.'); return; }
    setBusy(true);
    try {
      const results = await Promise.allSettled(targets.map((r) => rewardMerchantReferral(r.id)));
      const failed = results.filter((r) => r.status === 'rejected').length;
      clearSelection();
      if (failed === 0) flashToast('success', `${targets.length} referral${targets.length === 1 ? '' : 's'} rewarded.`);
      else flashToast('error', `${failed} of ${targets.length} could not be rewarded.`);
      load();
    } finally {
      setBusy(false);
    }
  }, [selected, clearSelection, flashToast, load]);

  const selectedRowIds = useMemo(() => selected.map((r) => String(r.id)), [selected]);

  const columns = useMemo(() => getReferralColumns(merchantBrand.currency), [merchantBrand.currency]);
  const actions: DataTableAction<MerchantReferral>[] = useMemo(() => [
    {
      label: 'Reward',
      icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" /></svg>,
      variant: 'success',
      onClick: (r) => { if (!busy) handleReward(r); },
      hidden: (r) => r.status === 'rewarded',
    },
  ], [busy, handleReward]);

  // No 'completed' chip: the backend never emits that status (referrals go
  // pending -> rewarded), so it would always return nothing.
  const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
    { key: '', label: 'All' },
    { key: 'pending', label: 'Pending' },
    { key: 'rewarded', label: 'Rewarded' },
  ];
  // Status now lives inside the toolbar filter panel (dropdown) rather than a
  // separate chip row, mirroring the Payouts tab's Filters button + panel.
  const statusOptions = STATUS_FILTERS.filter((f) => f.key).map((f) => ({ value: f.key as string, label: f.label }));
  const activeFilterCount = (statusFilter ? 1 : 0) + ((dateFrom || dateTo) ? 1 : 0);
  const clearAllFilters = () => { setStatusFilter(''); setDateFrom(''); setDateTo(''); };

  return (
    <div className="space-y-3">
      {/* Stats — Program settings now lives in the page header (top-right). */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total invited" value={stats?.total_invited ?? '-'} tone="text-gray-900 dark:text-white" />
        <StatCard
          label="Awaiting delivery"
          value={stats ? Math.max(0, stats.total_invited - stats.total_completed) : '-'}
          tone="text-amber-700"
        />
        <StatCard label="Rewarded" value={stats?.total_rewarded ?? '-'} tone="text-emerald-700" />
        <StatCard
          label="Total rewards paid"
          value={stats ? formatMoney(stats.total_rewards_paid, merchantBrand.currency) : '-'}
          tone="text-amber-700"
        />
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[12px] text-red-700">{error}</div>
      )}

      {selected.length > 0 && (
        <ReferralBulkBar count={selected.length} onReward={handleBulkReward} onClear={clearSelection} />
      )}

      {/* Table */}
      <div className="rounded-xl border border-gray-100 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <DataTable<MerchantReferral>
          rows={referrals}
          columns={columns}
          rowIdField="id"
          density="compact"
          compactActions
          pagination
          paginationPageSize={10}
          paginationPageSizeOptions={[10, 25, 50, 100]}
          rowSelection="multiple"
          selectedRowIds={selectedRowIds}
          onSelectionChanged={setSelected}
          onGridReady={setGridApi}
          loading={loading}
          showColumnToggle
          enableCsvExport
          csvFileName="driver-referrals-export"
          searchPlaceholder="Search referrals…"
          noRowsMessage={
            activeFilterCount > 0
              ? 'No referrals match these filters. Try adjusting them.'
              : 'Referrals appear here when drivers invite others using their referral code.'
          }
          toolbarStart={
            <FilterButton showFilters={showFilters} onToggle={() => setShowFilters((v) => !v)} activeCount={activeFilterCount} />
          }
          filterPanel={showFilters ? (
            <div className={FILTER_STYLES.panel}>
              <div className={`${FILTER_STYLES.grid} sm:grid-cols-2 lg:grid-cols-3`}>
                <SingleSelect
                  label="Status"
                  value={statusFilter || 'all'}
                  placeholder="All statuses"
                  options={statusOptions}
                  onChange={(v) => setStatusFilter(v === 'all' ? '' : (v as StatusFilter))}
                />
              </div>
            </div>
          ) : undefined}
          toolbarCenter={
            <>
              <DateRangePicker
                dateFrom={dateFrom}
                dateTo={dateTo}
                onApply={(from, to) => { setDateFrom(from); setDateTo(to); }}
              />
              {showFilters && <ClearAllButton count={activeFilterCount} onClear={clearAllFilters} />}
            </>
          }
          actions={actions}
        />
      </div>

      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 rounded-lg px-4 py-3 text-[12px] font-medium text-white shadow-lg ${toast.tone === 'success' ? 'bg-emerald-600' : 'bg-rose-600'}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
};
