import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import EmptyState from '../../../components/common/EmptyState';
import InlineLoader from '../../../components/common/InlineLoader';
import { type DataTableApi } from '../../../components/common/DataTable';
import { downloadCsv } from '../../../utils/exportCsv';
import {
  fetchDriverEarningsSummary,
  fetchDriverPayouts,
  fetchDriverPayoutRequests,
  cancelDriverPayoutRequest,
  type DriverEarningsSummary,
  type Payout,
  type PayoutRequest,
} from '../../../services/driverApp';

import { EMPTY_PAYOUT_FILTERS, EMPTY_REQUEST_FILTERS } from './earnings/constants';
import { centsToMajor, formatDate, formatSource, payoutMethodLabel } from './earnings/helpers';
import type {
  PayoutFilterState,
  RequestFilterState,
  Tab,
  ToastShape,
} from './earnings/types';
import StatsCards from './earnings/components/StatsCards';
import EarningsBreakdownCard from './earnings/components/EarningsBreakdownCard';
import EarningsToolbar from './earnings/components/EarningsToolbar';
import PayoutsTable from './earnings/components/PayoutsTable';
import RequestsTable from './earnings/components/RequestsTable';
import EarningsBulkActionsBar from './earnings/components/EarningsBulkActionsBar';
import RequestPayoutInline from './earnings/components/RequestPayoutInline';
import PayoutDetailsInline from './earnings/components/PayoutDetailsInline';
import CancelPayoutInline from './earnings/components/CancelPayoutInline';
import EarningsToast from './earnings/components/EarningsToast';
import EarningsLedger from './earnings/components/EarningsLedger';
import DeliveryHistoryTab from './settings/deliveryHistory/DeliveryHistoryTab';

const DriverEarningsView: React.FC = () => {
  // Top-level section - the Earnings/payouts view, the itemized Ledger (every
  // credit incl. referral bonuses), and the Delivery history (moved here from
  // the driver Settings tabs).
  const [section, setSection] = useState<'earnings' | 'ledger' | 'history'>('earnings');
  const [activeTab, setActiveTab] = useState<Tab>('all');

  // Server-backed datasets - replace the local mock store.
  const [summary, setSummary] = useState<DriverEarningsSummary | null>(null);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [driverRequests, setDriverRequests] = useState<PayoutRequest[]>([]);

  // Payouts (scheduled) filter state
  const [payoutFilters, setPayoutFilters] = useState<PayoutFilterState>(EMPTY_PAYOUT_FILTERS);
  const [showPayoutFilters, setShowPayoutFilters] = useState(false);

  // Payout request filter state
  const [requestFilters, setRequestFilters] = useState<RequestFilterState>(EMPTY_REQUEST_FILTERS);
  const [showRequestFilters, setShowRequestFilters] = useState(false);

  // Modal state
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [detailsPayout, setDetailsPayout] = useState<Payout | null>(null);
  const [cancellingRequest, setCancellingRequest] = useState<PayoutRequest | null>(null);

  // Bulk selection - mirrors the merchant dashboard tables. The DataTable owns
  // the checkbox column; we hold the selected ids here so the bulk-actions bar
  // can act on them and `deselectAll()` (via the grid api refs) clears them.
  const [selectedPayoutIds, setSelectedPayoutIds] = useState<Set<number>>(new Set());
  const [selectedRequestIds, setSelectedRequestIds] = useState<Set<number>>(new Set());
  const [isBulkCancelling, setIsBulkCancelling] = useState(false);
  const payoutTableApiRef = useRef<DataTableApi | null>(null);
  const requestTableApiRef = useRef<DataTableApi | null>(null);

  const clearPayoutSelection = useCallback(() => {
    payoutTableApiRef.current?.deselectAll();
    setSelectedPayoutIds(new Set());
  }, []);
  const clearRequestSelection = useCallback(() => {
    requestTableApiRef.current?.deselectAll();
    setSelectedRequestIds(new Set());
  }, []);

  // Initial-load gate: shows InlineLoader briefly on mount so the user sees a
  // loading state before the table appears. Subsequent refetches swap data
  // atomically without re-toggling this flag.
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [toast, setToast] = useState<ToastShape | null>(null);

  /** Bump to force a refetch - used by the request/cancel modals after
   *  they mutate. We re-derive from the server rather than mutating local
   *  state, so the summary card + tables can never drift. */
  const [dataVersion, setDataVersion] = useState(0);
  const bumpDataVersion = useCallback(() => setDataVersion((v) => v + 1), []);

  // Auto-dismiss toasts so a stale error message doesn't linger forever.
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Drop any selection when the visible dataset changes (tab or section
  // switch) so a bulk action can never hit rows the user can no longer see.
  useEffect(() => {
    clearPayoutSelection();
    clearRequestSelection();
  }, [activeTab, section, clearPayoutSelection, clearRequestSelection]);

  // Build query params for the backend from local filter state. The status
  // multiselect can have multiple values; the backend expects a single
  // string, so we only forward when exactly one is picked and otherwise
  // filter client-side.
  const payoutQuery = useMemo(() => {
    return {
      status: payoutFilters.status.length === 1 ? payoutFilters.status[0] : undefined,
      source: payoutFilters.source.length === 1 ? payoutFilters.source[0] : undefined,
      date_from: payoutFilters.dateFrom || undefined,
      date_to: payoutFilters.dateTo || undefined,
      per_page: 100,
    };
  }, [payoutFilters]);

  const requestQuery = useMemo(() => {
    return {
      status: requestFilters.status.length === 1 ? requestFilters.status[0] : undefined,
      date_from: requestFilters.dateFrom || undefined,
      date_to: requestFilters.dateTo || undefined,
      per_page: 100,
    };
  }, [requestFilters]);

  // Fetch on mount + whenever filters or dataVersion change.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [s, p, r] = await Promise.all([
          fetchDriverEarningsSummary(),
          fetchDriverPayouts(payoutQuery),
          fetchDriverPayoutRequests(requestQuery),
        ]);
        if (cancelled) return;
        setSummary(s);
        setPayouts(p.data);
        setDriverRequests(r.data);
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Failed to load earnings';
        setToast({ tone: 'error', message });
      } finally {
        if (!cancelled) setIsInitialLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [payoutQuery, requestQuery, dataVersion]);

  /* Tab counts - derived purely from the server-returned rows. */
  const tabCounts = useMemo(
    () => ({
      all: payouts.length,
      pending: payouts.filter((p) => p.status === 'Pending' || p.status === 'Processing').length,
      paid: payouts.filter((p) => p.status === 'Paid').length,
      requests: driverRequests.length,
    }),
    [payouts, driverRequests]
  );

  /* Stats - feed straight from the new summary endpoint. */
  const statValues = useMemo(() => {
    // Wallet model: "Total balance" is the spendable/withdrawable balance -
    // it drops the moment a payout is requested (pending_payout already nets
    // out in-flight requests). "Pending" is the amount you've requested that's
    // awaiting payout. available + requested + paid === lifetime earned.
    const totalEarned = summary?.pending_payout ?? 0;     // Total balance (available)
    const pending = summary?.requested_pending ?? 0;      // requested, awaiting payout
    const paid = summary?.paid_lifetime ?? 0;
    // Authoritative lifetime rejected-request count from the summary endpoint —
    // NOT derived from the filtered, first-100 requests list (which dropped to
    // 0 whenever the Requests tab was filtered by another status or date).
    const rejected = summary?.rejected_requests ?? 0;
    return { totalEarned, pending, paid, rejected };
  }, [summary]);

  /* Currency for every major-unit summary figure (stat cards + payout-request
     modal). Cents-based row cells format with their own row currency instead. */
  const currencyCode = summary?.currency ?? 'USD';

  /* Local-side filtering: the server already narrows by single status /
     source / date range, but the multiselect can return multiple values
     we still need to AND-filter client-side. */
  const filteredPayouts = useMemo(() => {
    return payouts.filter((p) => {
      if (activeTab === 'pending' && p.status !== 'Pending' && p.status !== 'Processing') return false;
      if (activeTab === 'paid' && p.status !== 'Paid') return false;
      if (payoutFilters.status.length > 0 && !payoutFilters.status.includes(p.status)) return false;
      if (payoutFilters.source.length > 0 && !payoutFilters.source.includes(p.source)) return false;
      return true;
    });
  }, [activeTab, payoutFilters, payouts]);

  const filteredRequests = useMemo(() => {
    return driverRequests.filter((r) => {
      if (requestFilters.status.length > 0 && !requestFilters.status.includes(r.status)) return false;
      return true;
    });
  }, [driverRequests, requestFilters]);

  const payoutActiveFilterCount =
    [payoutFilters.status.length > 0, payoutFilters.source.length > 0].filter(Boolean).length;
  const requestActiveFilterCount = requestFilters.status.length > 0 ? 1 : 0;

  const showRequestsTab = activeTab === 'requests';

  /* Cancel handler - calls the new service, surfaces 422 errors from
     the backend (e.g. "Only pending requests can be cancelled"). */
  const handleCancelRequest = useCallback(
    async (request: PayoutRequest) => {
      try {
        await cancelDriverPayoutRequest(request.id);
        setCancellingRequest(null);
        bumpDataVersion();
        setToast({ tone: 'success', message: 'Payout request cancelled.' });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to cancel payout request';
        setToast({ tone: 'error', message });
      }
    },
    [bumpDataVersion],
  );

  /* ---- Bulk selection: derived rows + actions ---- */
  // Intersect the held ids with the *currently visible* rows so a filtered-out
  // selection silently drops out of the count rather than acting on hidden rows.
  const selectedPayouts = useMemo(
    () => filteredPayouts.filter((p) => selectedPayoutIds.has(p.id)),
    [filteredPayouts, selectedPayoutIds],
  );
  const selectedRequests = useMemo(
    () => filteredRequests.filter((r) => selectedRequestIds.has(r.id)),
    [filteredRequests, selectedRequestIds],
  );
  const cancellableRequestCount = useMemo(
    () => selectedRequests.filter((r) => r.status === 'Pending').length,
    [selectedRequests],
  );

  const handleExportPayouts = useCallback(() => {
    const headers = ['Payout', 'Period start', 'Period end', 'Source', 'Deliveries', 'Amount', 'Status'];
    const rows = selectedPayouts.map((p) => [
      `PO-${p.id}`,
      formatDate(p.period_start),
      formatDate(p.period_end),
      formatSource(p.source),
      p.deliveries_count,
      centsToMajor(p.amount_cents).toFixed(2),
      p.status,
    ]);
    downloadCsv(headers, rows, `my-payouts-${selectedPayouts.length}-selected.csv`);
  }, [selectedPayouts]);

  const handleExportRequests = useCallback(() => {
    const headers = ['Request ID', 'Requested', 'Amount', 'Method', 'Status', 'Decided', 'Reason'];
    const rows = selectedRequests.map((r) => [
      `PR-${r.id}`,
      formatDate(r.requested_at),
      centsToMajor(r.amount_cents).toFixed(2),
      payoutMethodLabel(r.method),
      r.status,
      r.decided_at ? formatDate(r.decided_at) : '',
      r.reason ?? '',
    ]);
    downloadCsv(headers, rows, `my-payout-requests-${selectedRequests.length}-selected.csv`);
  }, [selectedRequests]);

  /* Bulk-cancel: only acts on the pending rows (the backend rejects the rest)
     and surfaces a per-batch summary so partial failures aren't silent. */
  const handleBulkCancelRequests = useCallback(async () => {
    const cancellable = selectedRequests.filter((r) => r.status === 'Pending');
    if (cancellable.length === 0) return;
    setIsBulkCancelling(true);
    try {
      const results = await Promise.allSettled(
        cancellable.map((r) => cancelDriverPayoutRequest(r.id)),
      );
      const ok = results.filter((res) => res.status === 'fulfilled').length;
      const failed = results.length - ok;
      clearRequestSelection();
      bumpDataVersion();
      if (failed === 0) {
        setToast({ tone: 'success', message: `${ok} payout request${ok !== 1 ? 's' : ''} cancelled.` });
      } else if (ok === 0) {
        setToast({ tone: 'error', message: `Couldn't cancel ${failed} request${failed !== 1 ? 's' : ''}. Please try again.` });
      } else {
        setToast({ tone: 'success', message: `${ok} cancelled, ${failed} couldn't be cancelled.` });
      }
    } finally {
      setIsBulkCancelling(false);
    }
  }, [selectedRequests, clearRequestSelection, bumpDataVersion]);

  return (
    <div className="dashboard-page min-h-screen">
      {/* Section switch - Earnings ↔ Delivery history (moved here from Settings). */}
      <div className="mb-4 inline-flex items-center gap-0.5 rounded-lg border border-gray-200 bg-gray-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
        {(['earnings', 'ledger', 'history'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setSection(key)}
            className={`rounded-md px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
              section === key
                ? 'bg-white text-[#2548AB] shadow-sm dark:bg-slate-900 dark:text-cyan-300'
                : 'text-gray-500 hover:text-gray-700 dark:text-slate-400'
            }`}
          >
            {key === 'earnings' ? 'Earnings' : key === 'ledger' ? 'Ledger' : 'Delivery history'}
          </button>
        ))}
      </div>

      {section === 'history' ? (
        <DeliveryHistoryTab />
      ) : section === 'ledger' ? (
        <EarningsLedger />
      ) : (
      <>
      <StatsCards statValues={statValues} currencyCode={currencyCode} />

      <EarningsBreakdownCard summary={summary} />

      <EarningsToolbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabCounts={tabCounts}
        onRequestPayout={() => setRequestModalOpen(true)}
      />

      {/* Tables */}
      {isInitialLoading ? (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          <InlineLoader message="Loading payouts…" className="py-12" />
        </div>
      ) : !showRequestsTab && filteredPayouts.length === 0 && payoutActiveFilterCount === 0 && !payoutFilters.dateFrom && !payoutFilters.dateTo ? (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          <EmptyState
            message="No payouts yet."
            hint="Paid payouts appear here once a payout request is settled."
            className="py-12"
          />
        </div>
      ) : showRequestsTab && filteredRequests.length === 0 && requestActiveFilterCount === 0 && !requestFilters.dateFrom && !requestFilters.dateTo ? (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          <EmptyState
            message="No payout requests yet."
            hint="Request a payout to withdraw your available balance."
            className="py-12"
          />
        </div>
      ) : !showRequestsTab ? (
        <>
          <EarningsBulkActionsBar
            count={selectedPayouts.length}
            noun="payout"
            onExport={handleExportPayouts}
            onClearSelection={clearPayoutSelection}
          />
          <PayoutsTable
            rows={filteredPayouts}
            filters={payoutFilters}
            onFiltersChange={setPayoutFilters}
            showFilters={showPayoutFilters}
            onToggleFilters={() => setShowPayoutFilters((v) => !v)}
            activeFilterCount={payoutActiveFilterCount}
            onViewDetails={(row) => setDetailsPayout(row)}
            selectedIds={Array.from(selectedPayoutIds)}
            onSelectionChange={(rows) => setSelectedPayoutIds(new Set(rows.map((r) => r.id)))}
            onGridReady={(api) => { payoutTableApiRef.current = api; }}
          />
        </>
      ) : (
        <>
          <EarningsBulkActionsBar
            count={selectedRequests.length}
            noun="request"
            onExport={handleExportRequests}
            onCancel={handleBulkCancelRequests}
            cancellableCount={cancellableRequestCount}
            isCancelling={isBulkCancelling}
            onClearSelection={clearRequestSelection}
          />
          <RequestsTable
            rows={filteredRequests}
            filters={requestFilters}
            onFiltersChange={setRequestFilters}
            showFilters={showRequestFilters}
            onToggleFilters={() => setShowRequestFilters((v) => !v)}
            activeFilterCount={requestActiveFilterCount}
            onCancelRequest={(row) => setCancellingRequest(row)}
            selectedIds={Array.from(selectedRequestIds)}
            onSelectionChange={(rows) => setSelectedRequestIds(new Set(rows.map((r) => r.id)))}
            onGridReady={(api) => { requestTableApiRef.current = api; }}
          />
        </>
      )}

      {/* Modals - inlined here so all wiring against the new service stays
          in-scope. The previous standalone modal files still target the
          retired mock store and intentionally aren't imported. */}
      <RequestPayoutInline
        open={requestModalOpen}
        availableBalance={summary?.pending_payout ?? 0}
        currencyCode={currencyCode}
        onClose={() => setRequestModalOpen(false)}
        onSuccess={(message) => {
          setActiveTab('requests');
          bumpDataVersion();
          setToast({ tone: 'success', message: message || 'Payout request submitted.' });
        }}
        onError={(message) => setToast({ tone: 'error', message })}
      />
      <PayoutDetailsInline payout={detailsPayout} onClose={() => setDetailsPayout(null)} />
      <CancelPayoutInline
        request={cancellingRequest}
        onClose={() => setCancellingRequest(null)}
        onConfirm={handleCancelRequest}
      />

      <EarningsToast toast={toast} />
      </>
      )}
    </div>
  );
};

export default DriverEarningsView;
