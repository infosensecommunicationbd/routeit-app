import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  approveMerchantPayoutRequest,
  confirmMerchantPayoutPaid,
  fetchMerchantPayoutRequests,
  rejectMerchantPayoutRequest,
  archiveMerchantPayoutRequest,
  restoreMerchantPayoutRequest,
  forceDeleteMerchantPayoutRequest,
  bulkArchiveMerchantPayoutRequests,
  bulkRestoreMerchantPayoutRequests,
  bulkForceDeleteMerchantPayoutRequests,
  type MerchantPayoutRequest,
  type MerchantPayoutStats,
  type MerchantPayoutStatus,
} from '../../../services/driverPayouts';
import type { DataTableApi } from '../../../components/common/DataTable';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import RejectPayoutModal from '../../../components/common/RejectPayoutModal';
import { ReferralsTab } from './components/ReferralsTab';
import { ReferralSettingsBar } from './components/ReferralSettingsBar';
import { PayoutsTable } from './components/PayoutsTable';
import { PayoutBulkActionsBar } from './components/PayoutBulkActionsBar';
import { EMPTY_PAYOUT_FILTERS, payoutActiveFilterCount, type PayoutFilterState } from './components/PayoutFilters';
import { money, isSettled } from './components/helpers';
import { useMerchantBrand } from '../../../services/merchantBrand';

/* ----------------------------------------------------------------- */
/*  Stat card                                                         */
/* ----------------------------------------------------------------- */

const StatCard: React.FC<{ label: string; value: string; tone: string }> = ({ label, value, tone }) => (
  <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
    <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-slate-400">{label}</p>
    <p className={`mt-1 text-2xl font-bold tabular-nums ${tone}`}>{value}</p>
  </div>
);

const EMPTY_STATS: MerchantPayoutStats = { pending: 0, processing: 0, paid_count: 0, paid_cents: 0 };
const ALL_STATUSES: MerchantPayoutStatus[] = ['Pending', 'Processing', 'Paid', 'Rejected', 'Cancelled'];

/* ----------------------------------------------------------------- */
/*  Page                                                              */
/* ----------------------------------------------------------------- */

const DriverPayoutsView: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const merchantBrand = useMerchantBrand();
  const trashView: 'active' | 'only' = location.pathname.endsWith('/trash') ? 'only' : 'active';

  const [activeTab, setActiveTab] = useState<'payouts' | 'referrals'>('payouts');
  const [rows, setRows] = useState<MerchantPayoutRequest[]>([]);
  const [stats, setStats] = useState<MerchantPayoutStats>(EMPTY_STATS);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<MerchantPayoutRequest[]>([]);
  const [gridApi, setGridApi] = useState<DataTableApi | null>(null);
  const [filters, setFilters] = useState<PayoutFilterState>(EMPTY_PAYOUT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [busy, setBusy] = useState(false);

  // Reject modal — holds either a single row or the whole selected batch.
  const [rejectTarget, setRejectTarget] = useState<MerchantPayoutRequest[] | null>(null);
  // Confirm dialogs for archive + delete-forever (single row or batch).
  const [archiveTarget, setArchiveTarget] = useState<MerchantPayoutRequest[] | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MerchantPayoutRequest[] | null>(null);
  // Confirm dialogs for restore (single row or batch) and the two row status
  // advances — approve (→ Processing) and mark paid (terminal).
  const [restoreTarget, setRestoreTarget] = useState<MerchantPayoutRequest[] | null>(null);
  const [approveTarget, setApproveTarget] = useState<MerchantPayoutRequest | null>(null);
  const [paidTarget, setPaidTarget] = useState<MerchantPayoutRequest | null>(null);
  // Bulk-bar variants of the same two money-state advances.
  const [bulkApproveTarget, setBulkApproveTarget] = useState<MerchantPayoutRequest[] | null>(null);
  const [bulkPaidTarget, setBulkPaidTarget] = useState<MerchantPayoutRequest[] | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const [toast, setToast] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flash = useCallback((tone: 'success' | 'error', message: string) => {
    setToast({ tone, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const clearSelection = useCallback(() => { setSelected([]); gridApi?.deselectAll(); }, [gridApi]);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchMerchantPayoutRequests({
      per_page: 100,
      trash: trashView,
      date_from: filters.dateFrom || undefined,
      date_to: filters.dateTo || undefined,
    })
      .then((res) => {
        if (cancelled) return;
        setRows(res.data);
        setStats(res.meta.stats ?? EMPTY_STATS);
        setTotal(res.meta.total ?? res.data.length);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load payout requests.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [trashView, filters.dateFrom, filters.dateTo]);

  // Refetch whenever the trash scope changes. Clear stale selection on scope
  // switch so a row selected in the active list can't leak into a trash bulk
  // action (and vice-versa).
  useEffect(() => { const cleanup = load(); return cleanup; }, [load]);
  useEffect(() => { setSelected([]); }, [trashView]);

  const driverNames = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => { if (r.driver_name) set.add(r.driver_name); });
    return [...set].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  }, [rows]);

  // Rows narrowed by every dimension EXCEPT status (driver + date). The chip
  // counts derive from this set so they stay honest when a driver/date filter
  // is active, while still reflecting how many rows each status would match.
  const nonStatusFilteredRows = useMemo(() => {
    const fromTs = filters.dateFrom ? new Date(filters.dateFrom + 'T00:00:00').getTime() : null;
    const toTs = filters.dateTo ? new Date(filters.dateTo + 'T23:59:59').getTime() : null;
    return rows.filter((r) => {
      if (filters.driver.length > 0 && !filters.driver.includes(r.driver_name)) return false;
      if (fromTs !== null || toTs !== null) {
        const t = r.requested_at ? new Date(r.requested_at).getTime() : NaN;
        if (Number.isNaN(t)) return false;
        if (fromTs !== null && t < fromTs) return false;
        if (toTs !== null && t > toTs) return false;
      }
      return true;
    });
  }, [rows, filters.driver, filters.dateFrom, filters.dateTo]);

  // Status counts from the driver/date-filtered set drive the chips + panel.
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    ALL_STATUSES.forEach((s) => { counts[s] = 0; });
    nonStatusFilteredRows.forEach((r) => { counts[r.status] = (counts[r.status] || 0) + 1; });
    return counts;
  }, [nonStatusFilteredRows]);

  // Final visible set: the non-status set narrowed by the status filter.
  const filteredRows = useMemo(() => {
    if (filters.status.length === 0) return nonStatusFilteredRows;
    return nonStatusFilteredRows.filter((r) => filters.status.includes(r.status));
  }, [nonStatusFilteredRows, filters.status]);

  const selectedRowIds = useMemo(() => selected.map((r) => String(r.id)), [selected]);
  const activeFilterCount = payoutActiveFilterCount(filters);

  /* ----- single-row actions ----- */

  const runAction = useCallback(
    async (fn: () => Promise<unknown>, successMsg: string) => {
      setBusy(true);
      try {
        await fn();
        flash('success', successMsg);
        load();
      } catch (err) {
        flash('error', err instanceof Error ? err.message : 'Action failed.');
      } finally {
        setBusy(false);
      }
    },
    [flash, load],
  );

  const handleApprove = useCallback((r: MerchantPayoutRequest) => runAction(() => approveMerchantPayoutRequest(r.id), 'Request approved.'), [runAction]);
  const handleMarkPaid = useCallback((r: MerchantPayoutRequest) => runAction(() => confirmMerchantPayoutPaid(r.id), 'Payout marked paid.'), [runAction]);
  const handleRestore = useCallback((r: MerchantPayoutRequest) => runAction(() => restoreMerchantPayoutRequest(r.id), 'Payout request restored.'), [runAction]);

  /* ----- reject (single or batch) ----- */

  const handleRejectConfirm = useCallback(
    async (reason: string) => {
      const targets = rejectTarget;
      if (!targets || targets.length === 0) return;
      setBusy(true);
      try {
        const results = await Promise.allSettled(targets.map((r) => rejectMerchantPayoutRequest(r.id, reason)));
        const failed = results.filter((r) => r.status === 'rejected').length;
        setRejectTarget(null);
        clearSelection();
        if (failed === 0) flash('success', targets.length === 1 ? 'Payout request rejected.' : `${targets.length} requests rejected.`);
        else flash('error', `${failed} of ${targets.length} could not be rejected.`);
        load();
      } catch (err) {
        flash('error', err instanceof Error ? err.message : 'Action failed.');
      } finally {
        setBusy(false);
      }
    },
    [rejectTarget, clearSelection, flash, load],
  );

  /* ----- bulk approve / mark paid (per-id fan-out) ----- */

  const runBulkPerId = useCallback(
    async (targets: MerchantPayoutRequest[], fn: (id: number) => Promise<unknown>, verb: string) => {
      if (targets.length === 0) return;
      setBusy(true);
      try {
        const results = await Promise.allSettled(targets.map((r) => fn(r.id)));
        const failed = results.filter((r) => r.status === 'rejected').length;
        clearSelection();
        if (failed === 0) flash('success', `${targets.length} request${targets.length === 1 ? '' : 's'} ${verb}.`);
        else flash('error', `${failed} of ${targets.length} could not be ${verb}.`);
        load();
      } catch (err) {
        flash('error', err instanceof Error ? err.message : 'Action failed.');
      } finally {
        setBusy(false);
      }
    },
    [clearSelection, flash, load],
  );

  /* ----- archive / restore / delete (bulk endpoints) ----- */

  const confirmArchive = useCallback(async () => {
    const targets = archiveTarget;
    if (!targets || targets.length === 0) return;
    setBusy(true);
    setConfirmError(null);
    try {
      if (targets.length === 1) await archiveMerchantPayoutRequest(targets[0].id);
      else await bulkArchiveMerchantPayoutRequests(targets.map((r) => r.id));
      setArchiveTarget(null);
      clearSelection();
      flash('success', targets.length === 1 ? 'Payout request archived.' : `${targets.length} requests archived.`);
      load();
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : 'Could not archive the selected requests.');
    } finally {
      setBusy(false);
    }
  }, [archiveTarget, clearSelection, flash, load]);

  const confirmDeleteForever = useCallback(async () => {
    const targets = deleteTarget;
    if (!targets || targets.length === 0) return;
    setBusy(true);
    setConfirmError(null);
    try {
      if (targets.length === 1) await forceDeleteMerchantPayoutRequest(targets[0].id);
      else await bulkForceDeleteMerchantPayoutRequests(targets.map((r) => r.id));
      setDeleteTarget(null);
      clearSelection();
      flash('success', targets.length === 1 ? 'Payout request permanently deleted.' : `${targets.length} requests permanently deleted.`);
      load();
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : 'Could not delete the selected requests.');
    } finally {
      setBusy(false);
    }
  }, [deleteTarget, clearSelection, flash, load]);

  const handleBulkRestore = useCallback(async () => {
    const targets = selected;
    if (targets.length === 0) return;
    setBusy(true);
    try {
      await bulkRestoreMerchantPayoutRequests(targets.map((r) => r.id));
      clearSelection();
      flash('success', `${targets.length} request${targets.length === 1 ? '' : 's'} restored.`);
      load();
    } catch (err) {
      flash('error', err instanceof Error ? err.message : 'Could not restore the selected requests.');
    } finally {
      setBusy(false);
    }
  }, [selected, clearSelection, flash, load]);

  const statCards = useMemo(
    () => [
      { label: 'Pending', value: String(stats.pending), tone: 'text-amber-600' },
      { label: 'Processing', value: String(stats.processing), tone: 'text-blue-600' },
      { label: 'Paid', value: String(stats.paid_count), tone: 'text-emerald-600' },
      { label: 'Paid total', value: money(stats.paid_cents, merchantBrand.currency), tone: 'text-gray-900 dark:text-white' },
    ],
    [stats, merchantBrand.currency],
  );

  const rejectSubtitle = useMemo(() => {
    if (!rejectTarget) return '';
    if (rejectTarget.length === 1) {
      const r = rejectTarget[0];
      return `${r.driver_name} · ${money(r.amount_cents, r.currency)}.`;
    }
    return `${rejectTarget.length} payout requests.`;
  }, [rejectTarget]);

  return (
    <div className="dashboard-page min-h-screen">
      {/* Header row — tabs on the left, referral program settings top-right
          (referrals tab only). Wraps to its own line on narrow screens. */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="inline-flex items-center gap-0.5 rounded-lg border border-gray-200 bg-gray-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
          {(['payouts', 'referrals'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`rounded-md px-4 py-1.5 text-[12px] font-semibold capitalize transition-colors ${
                activeTab === tab
                  ? 'bg-white text-[#2548AB] shadow-sm dark:bg-slate-900 dark:text-cyan-300'
                  : 'text-gray-500 hover:text-gray-700 dark:text-slate-400'
              }`}
            >
              {tab === 'payouts' ? 'Payouts' : 'Referrals'}
            </button>
          ))}
        </div>

        {activeTab === 'referrals' && <ReferralSettingsBar />}
      </div>

      {activeTab === 'referrals' ? (
        <ReferralsTab />
      ) : (
        <>
          {trashView === 'only' ? (
            <div className="mb-4 flex items-center gap-2">
              <span className="text-[14px] font-semibold text-gray-900 dark:text-white">Trash</span>
              <button
                type="button"
                onClick={() => navigate('/dashboard/driver-payouts')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:text-gray-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Back to active
              </button>
            </div>
          ) : (
            <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {statCards.map((c) => (
                <StatCard key={c.label} label={c.label} value={c.value} tone={c.tone} />
              ))}
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] font-medium text-rose-700">{error}</div>
          )}

          {selected.length > 0 && (
            <PayoutBulkActionsBar
              selected={selected}
              busy={busy}
              trashView={trashView === 'only'}
              onApprove={() => { const t = selected.filter((r) => r.status === 'Pending'); if (t.length) setBulkApproveTarget(t); }}
              onReject={() => setRejectTarget(selected.filter((r) => r.status === 'Pending'))}
              onMarkPaid={() => { const t = selected.filter((r) => r.status === 'Processing'); if (t.length) setBulkPaidTarget(t); }}
              onArchive={() => { setConfirmError(null); setArchiveTarget(selected.filter(isSettled)); }}
              onRestore={() => setRestoreTarget(selected)}
              onDeleteForever={() => { setConfirmError(null); setDeleteTarget(selected.filter((r) => r.deleted_at)); }}
              onClearSelection={clearSelection}
            />
          )}

          <div className="rounded-xl border border-gray-100 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <PayoutsTable
              rows={filteredRows}
              loading={loading}
              selectedRowIds={selectedRowIds}
              onSelectionChanged={setSelected}
              setGridApi={setGridApi}
              filters={filters}
              setFilters={setFilters}
              showFilters={showFilters}
              setShowFilters={setShowFilters}
              activeFilterCount={activeFilterCount}
              statusCounts={statusCounts}
              driverNames={driverNames}
              trashView={trashView}
              archivedCount={trashView === 'only' ? total : 0}
              onNavigateTrashToggle={() => { clearSelection(); navigate(trashView === 'only' ? '/dashboard/driver-payouts' : '/dashboard/driver-payouts/trash'); }}
              onApprove={(r) => setApproveTarget(r)}
              onReject={(r) => setRejectTarget([r])}
              onMarkPaid={(r) => setPaidTarget(r)}
              onArchive={(r) => { setConfirmError(null); setArchiveTarget([r]); }}
              onRestore={(r) => setRestoreTarget([r])}
              onDeleteForever={(r) => { setConfirmError(null); setDeleteTarget([r]); }}
            />
          </div>

          {!loading && total > rows.length && filteredRows.length > 0 && (
            <p className="mt-3 text-[12px] text-gray-500 dark:text-slate-400">
              Showing the 100 most recent — narrow with the date range.
            </p>
          )}

          <RejectPayoutModal
            open={rejectTarget !== null}
            subtitle={rejectSubtitle}
            busy={busy}
            onClose={() => setRejectTarget(null)}
            onConfirm={handleRejectConfirm}
          />

          <ConfirmDialog
            open={archiveTarget !== null}
            title={archiveTarget && archiveTarget.length > 1 ? `Archive ${archiveTarget.length} payout requests?` : 'Archive payout request?'}
            message="Archived requests move to the trash. You can restore them or delete them forever there. Only settled requests can be archived."
            error={confirmError ?? undefined}
            confirmLabel="Archive"
            variant="primary"
            isBusy={busy}
            onConfirm={confirmArchive}
            onCancel={() => { setArchiveTarget(null); setConfirmError(null); }}
          />

          <ConfirmDialog
            open={deleteTarget !== null}
            title={deleteTarget && deleteTarget.length > 1 ? `Delete ${deleteTarget.length} payout requests forever?` : 'Delete payout request forever?'}
            message="This permanently removes the request. This cannot be undone."
            error={confirmError ?? undefined}
            confirmLabel="Delete forever"
            variant="danger"
            isBusy={busy}
            onConfirm={confirmDeleteForever}
            onCancel={() => { setDeleteTarget(null); setConfirmError(null); }}
          />

          <ConfirmDialog
            open={restoreTarget !== null}
            title={restoreTarget && restoreTarget.length > 1 ? `Restore ${restoreTarget.length} payout requests?` : 'Restore payout request?'}
            message={restoreTarget && restoreTarget.length > 1
              ? 'The selected requests move out of the trash and back to the active list.'
              : 'The request moves out of the trash and back to the active list.'}
            confirmLabel="Restore"
            variant="primary"
            isBusy={busy}
            onConfirm={() => {
              const targets = restoreTarget;
              setRestoreTarget(null);
              if (!targets || targets.length === 0) return;
              // Single row goes through the per-row endpoint; a batch keeps the
              // existing bulk handler (it reads the still-intact selection).
              if (targets.length === 1) handleRestore(targets[0]);
              else void handleBulkRestore();
            }}
            onCancel={() => setRestoreTarget(null)}
          />

          <ConfirmDialog
            open={approveTarget !== null}
            title="Approve this payout request?"
            message={approveTarget ? `${approveTarget.driver_name} · ${money(approveTarget.amount_cents, approveTarget.currency)} moves to Processing for payment.` : undefined}
            confirmLabel="Approve"
            variant="primary"
            isBusy={busy}
            onConfirm={() => { if (approveTarget) handleApprove(approveTarget); setApproveTarget(null); }}
            onCancel={() => setApproveTarget(null)}
          />

          <ConfirmDialog
            open={paidTarget !== null}
            title="Mark this payout as paid?"
            message={paidTarget ? `${paidTarget.driver_name} · ${money(paidTarget.amount_cents, paidTarget.currency)}. This is final — the driver is notified that the money was sent.` : undefined}
            confirmLabel="Mark paid"
            variant="primary"
            isBusy={busy}
            onConfirm={() => { if (paidTarget) handleMarkPaid(paidTarget); setPaidTarget(null); }}
            onCancel={() => setPaidTarget(null)}
          />

          <ConfirmDialog
            open={bulkApproveTarget !== null}
            title={bulkApproveTarget && bulkApproveTarget.length === 1 ? 'Approve this payout request?' : `Approve ${bulkApproveTarget?.length ?? 0} payout requests?`}
            message={bulkApproveTarget && bulkApproveTarget.length === 1
              ? `${bulkApproveTarget[0].driver_name} · ${money(bulkApproveTarget[0].amount_cents, bulkApproveTarget[0].currency)} moves to Processing for payment.`
              : 'The selected pending requests move to Processing for payment.'}
            confirmLabel="Approve"
            variant="primary"
            isBusy={busy}
            onConfirm={() => {
              const targets = bulkApproveTarget;
              setBulkApproveTarget(null);
              if (targets?.length) void runBulkPerId(targets, approveMerchantPayoutRequest, 'approved');
            }}
            onCancel={() => setBulkApproveTarget(null)}
          />

          <ConfirmDialog
            open={bulkPaidTarget !== null}
            title={bulkPaidTarget && bulkPaidTarget.length === 1 ? 'Mark this payout as paid?' : `Mark ${bulkPaidTarget?.length ?? 0} payouts as paid?`}
            message={bulkPaidTarget && bulkPaidTarget.length === 1
              ? `${bulkPaidTarget[0].driver_name} · ${money(bulkPaidTarget[0].amount_cents, bulkPaidTarget[0].currency)}. This is final — the driver is notified that the money was sent.`
              : 'This is final — each driver is notified that the money was sent.'}
            confirmLabel="Mark paid"
            variant="primary"
            isBusy={busy}
            onConfirm={() => {
              const targets = bulkPaidTarget;
              setBulkPaidTarget(null);
              if (targets?.length) void runBulkPerId(targets, confirmMerchantPayoutPaid, 'marked paid');
            }}
            onCancel={() => setBulkPaidTarget(null)}
          />

          {toast && (
            <div className={`fixed bottom-5 right-5 z-50 rounded-lg px-4 py-3 text-[12px] font-medium text-white shadow-lg ${toast.tone === 'success' ? 'bg-emerald-600' : 'bg-rose-600'}`}>
              {toast.message}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default DriverPayoutsView;
