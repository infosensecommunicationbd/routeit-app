import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Delivery } from '../../../../data/mockDashboardData';
import { fetchDriverOrders, type DriverOrder } from '../../../../services/driverApp';
import { ORDER_STATUS_LABELS, isTerminalStatus, orderStatusLabel } from '../../../../services/orderStatus';
import { formatMerchantDateTime, getMerchantTimezone } from '../../../../utils/date';
import { downloadCsv } from '../../../../utils/exportCsv';
import EmptyState from '../../../../components/common/EmptyState';
import InlineLoader from '../../../../components/common/InlineLoader';
import ReportIssueDialog from '../deliveries/pane/components/ReportIssueDialog';
import ReportIssueNotice from '../deliveries/pane/components/ReportIssueNotice';
import OrderHistoryRow from './components/OrderHistoryRow';

/*
 * Order history — the record of every FINISHED run: delivered, failed and
 * cancelled orders, with what each one paid.
 *
 * Deliberately disjoint from Deliveries: that board is the working surface
 * and shows only what's still in motion (live map, status actions, proof of
 * delivery). Nothing appears on both pages, so neither ever reads as a copy
 * of the other. Live runs are counted here only to point the driver back at
 * the board.
 *
 * Read-only by design — a finished order can't be advanced, only looked up
 * (reconciling a week's pay, explaining a failed run). Each row expands into
 * the full delivery detail (proof of delivery, tip, the customer's review,
 * why a run ended) and still lets the driver rate the customer or report a
 * problem — the two things that legitimately happen after a run is over.
 */

type OrderBucket = 'all' | 'delivered' | 'failed' | 'cancelled';

const BUCKET_LABELS: Record<OrderBucket, string> = {
  all: 'All',
  delivered: ORDER_STATUS_LABELS.delivered,
  failed: ORDER_STATUS_LABELS.failed,
  cancelled: ORDER_STATUS_LABELS.cancelled,
};

/** Most recent first — a driver looking up history scans from the top. */
const byNewest = (a: DriverOrder, b: DriverOrder) =>
  new Date(b.delivered_at ?? b.created_at ?? 0).getTime() -
  new Date(a.delivered_at ?? a.created_at ?? 0).getTime();

const DriverOrdersView: React.FC = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<DriverOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bucket, setBucket] = useState<OrderBucket>('all');
  const [query, setQuery] = useState('');
  /** Backend id of the row expanded into its detail panel (one at a time). */
  const [expandedId, setExpandedId] = useState<number | null>(null);
  /** Finished run the driver is reporting a problem for (opens the dialog). */
  const [reportIssueDelivery, setReportIssueDelivery] = useState<Delivery | null>(null);
  /** Brief success banner after a report — auto-clears; the driver app has no
   *  global toast, so the same inline notice the Deliveries board uses. */
  const [reportIssueNotice, setReportIssueNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!reportIssueNotice) return;
    const t = setTimeout(() => setReportIssueNotice(null), 4000);
    return () => clearTimeout(t);
  }, [reportIssueNotice]);

  const tz = useMemo(() => getMerchantTimezone(), []);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    try {
      // 'all' — the terminal rows are the page, the live ones only feed the
      // "N live deliveries" pointer back to the Deliveries board.
      setOrders(await fetchDriverOrders('all'));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    // Same 20s cadence as the Deliveries board so a run finished there (or by
    // the merchant) lands in the history without a manual refresh.
    const iv = setInterval(() => void load({ silent: true }), 20_000);
    return () => clearInterval(iv);
  }, [load]);

  /** The record itself — finished orders only. */
  const terminalOrders = useMemo(() => orders.filter((o) => isTerminalStatus(o.status)), [orders]);
  /** Runs still in motion — shown only as a pointer to the Deliveries board. */
  const activeCount = orders.length - terminalOrders.length;

  const counts = useMemo(() => ({
    all: terminalOrders.length,
    delivered: terminalOrders.filter((o) => o.status === 'delivered').length,
    failed: terminalOrders.filter((o) => o.status === 'failed').length,
    cancelled: terminalOrders.filter((o) => o.status === 'cancelled').length,
  }), [terminalOrders]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return terminalOrders
      .filter((o) => (bucket === 'all' ? true : o.status === bucket))
      .filter((o) => {
        if (!needle) return true;
        return (
          o.order_number?.toLowerCase().includes(needle) ||
          o.customer?.name?.toLowerCase().includes(needle) ||
          o.customer?.address?.toLowerCase().includes(needle) ||
          o.stops?.some((s) => s.address?.toLowerCase().includes(needle))
        );
      })
      .sort(byNewest);
  }, [terminalOrders, bucket, query]);

  /*
   * Export what's on screen — the merchant's Orders table and the driver's own
   * Earnings tables both offer this, and a driver reconciling a week's pay
   * against their own records is exactly who needs it. Exports the FILTERED
   * rows, so the bucket + search the driver picked is what lands in the file.
   */
  const handleExport = useCallback(() => {
    const headers = ['Order', 'Status', 'Customer', 'Dropoff', 'Stops', 'Fee', 'Currency', 'Placed', 'Delivered'];
    const rows = visible.map((o) => [
      o.order_number ?? `#${o.id}`,
      orderStatusLabel(o.status),
      o.customer?.name ?? '',
      o.stops?.[0]?.address ?? o.customer?.address ?? '',
      o.is_multi_stop ? (o.stops?.length ?? 1) : 1,
      // Raw amount, not the formatted string — a spreadsheet has to be able to
      // sum the column. The currency travels in its own field.
      (o.delivery_fee ?? 0).toFixed(2),
      o.currency ?? '',
      o.created_at ? formatMerchantDateTime(o.created_at, tz) : '',
      o.delivered_at ? formatMerchantDateTime(o.delivered_at, tz) : '',
    ]);
    downloadCsv(headers, rows, `order-history-${bucket}-${rows.length}.csv`);
  }, [visible, bucket, tz]);

  return (
    <div className="space-y-4">
      {/* Live runs live on the Deliveries board — this page is the record.
          The pointer keeps the two surfaces discoverable without either one
          duplicating the other. */}
      {activeCount > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[#2548AB]/20 bg-[#2548AB]/5 px-4 py-2.5">
          <span className="text-[12px] font-medium text-[#2548AB]">
            {activeCount === 1 ? '1 live delivery is' : `${activeCount} live deliveries are`} in progress on the Deliveries board.
          </span>
          <button
            type="button"
            onClick={() => navigate('/driver/dashboard/deliveries')}
            className="shrink-0 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
          >
            Open Deliveries
          </button>
        </div>
      )}

      {/* Buckets */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto flex flex-wrap items-center gap-1.5 rounded-lg border border-gray-200 bg-white p-1 shadow-sm">
          {(Object.keys(BUCKET_LABELS) as OrderBucket[]).map((key) => {
            const selected = bucket === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setBucket(key)}
                className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  selected ? 'bg-[#2548AB] text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {BUCKET_LABELS[key]}
                <span className={`ml-1.5 tabular-nums ${selected ? 'text-white/80' : 'text-gray-400'}`}>
                  {counts[key]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
          </svg>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search order, customer, or address…"
            className="w-72 rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-3 text-[12px] text-gray-900 placeholder:text-gray-400 shadow-sm focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
          />
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={visible.length === 0}
          title={visible.length === 0 ? 'Nothing to export' : `Export ${visible.length} orders as CSV`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-[12px] font-semibold text-gray-700 shadow-sm transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Export
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3">
          <span className="text-[12px] font-medium text-rose-700">{error}</span>
          <button type="button" onClick={() => void load()} className="text-[11px] font-semibold text-rose-700 underline hover:text-rose-900">
            Retry
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-10">
            <InlineLoader message="Loading your order history…" />
          </div>
        ) : visible.length === 0 ? (
          <div className="p-6">
            <EmptyState
              message={query.trim() ? 'No matching orders' : 'No delivery history yet'}
              hint={
                query.trim()
                  ? 'Try a different order number, customer, or address.'
                  : 'Delivered, failed, and cancelled orders will be listed here once you finish runs.'
              }
            />
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {visible.map((order) => (
              <OrderHistoryRow
                key={order.id}
                order={order}
                tz={tz}
                expanded={expandedId === order.id}
                onToggle={() => setExpandedId((cur) => (cur === order.id ? null : order.id))}
                onReportIssue={setReportIssueDelivery}
              />
            ))}
          </ul>
        )}
      </div>

      {/* Report-a-problem dialog — the same one the Deliveries board opens,
          filing a support ticket with the order number attached. A finished
          run is exactly when a driver disputes a failed attempt or a missing
          tip, so it stays reachable here. */}
      {reportIssueDelivery && (
        <ReportIssueDialog
          delivery={reportIssueDelivery}
          onClose={() => setReportIssueDelivery(null)}
          onReported={() => {
            setReportIssueDelivery(null);
            setReportIssueNotice('Issue reported - support team notified');
          }}
        />
      )}
      {reportIssueNotice && <ReportIssueNotice notice={reportIssueNotice} />}
    </div>
  );
};

export default DriverOrdersView;
