import React, { useCallback, useEffect, useMemo, useState } from 'react';
import DataTable, { type ColDef } from '../../components/common/DataTable';
import { formatCentsAsCurrency } from '../../utils/money';
import { DateRangePicker } from '../dashboard/orders/components/DateRangePicker';
import {
  FILTER_STYLES,
  FilterButton,
  MultiSelectDropdown,
  ClearAllButton,
} from '../../components/common/FilterDropdown';
import ProfileAvatar from '../../components/common/ProfileAvatar';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import RejectPayoutModal from '../../components/common/RejectPayoutModal';
import { PayoutStatusBadge as StatusBadge, PAYOUT_STATUS_STYLES } from '../../components/common/PayoutStatusBadge';
import {
  fetchPlatformPayoutRequests,
  approvePlatformPayoutRequest,
  rejectPlatformPayoutRequest,
  confirmPlatformPayoutPaid,
  type MerchantPayoutRequest,
  type MerchantPayoutStats,
  type MerchantPayoutStatus,
} from '../../services/driverPayouts';
import { destinationLabel, dateLabel } from '../dashboard/driver-payouts/components/helpers';

/* ------------------------------------------------------------------ */
/* Filters                                                              */
/* ------------------------------------------------------------------ */

interface FilterState {
  status: string[];
  driver: string[];
  dateFrom: string;
  dateTo: string;
}

const EMPTY_FILTERS: FilterState = { status: [], driver: [], dateFrom: '', dateTo: '' };

// Status filter options — dot colours come from the single source of truth
// (PAYOUT_STATUS_STYLES) so the dropdown always matches the badge.
const STATUS_OPTIONS: Array<{ value: string; label: string; dotColor: string }> = (
  ['Pending', 'Processing', 'Paid', 'Rejected', 'Cancelled'] as MerchantPayoutStatus[]
).map((s) => ({ value: s, label: s, dotColor: PAYOUT_STATUS_STYLES[s].dot }));

const AdvancedFilters: React.FC<{
  filters: FilterState;
  onChange: (f: FilterState) => void;
  onClear: () => void;
  driverOptions: Array<{ value: string; label: string }>;
}> = ({ filters, onChange, onClear, driverOptions }) => {
  const activeCount = [filters.status.length > 0, filters.driver.length > 0].filter(Boolean).length;

  return (
    <div className={`${FILTER_STYLES.panel} dark:from-slate-800 dark:to-slate-800 dark:border-slate-700`}>
      {activeCount > 0 && (
        <div className="flex justify-end mb-2.5">
          <ClearAllButton count={activeCount} onClear={onClear} />
        </div>
      )}
      <div className={`${FILTER_STYLES.grid} grid-cols-2 sm:grid-cols-3`}>
        <MultiSelectDropdown
          label="Status"
          selected={filters.status}
          options={STATUS_OPTIONS}
          onChange={(v) => onChange({ ...filters, status: v })}
          placeholder="All statuses"
          allLabel="All statuses"
        />
        <MultiSelectDropdown
          label="Driver"
          selected={filters.driver}
          options={driverOptions}
          onChange={(v) => onChange({ ...filters, driver: v })}
          placeholder="All drivers"
          allLabel="All drivers"
          searchable
        />
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Main view                                                            */
/* ------------------------------------------------------------------ */

const EMPTY_STATS: MerchantPayoutStats = { pending: 0, processing: 0, paid_count: 0, rejected: 0, paid_cents: 0 };

const AdminPayoutsView: React.FC = () => {
  const [rows, setRows] = useState<MerchantPayoutRequest[]>([]);
  const [apiStats, setApiStats] = useState<MerchantPayoutStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<MerchantPayoutRequest | null>(null);
  // Money-state changes (approve / confirm paid) never run off a single click —
  // the row action stashes the intent here and the shared ConfirmDialog fires
  // the original service call on confirm. Reject keeps its own modal.
  const [pendingAction, setPendingAction] = useState<
    | { kind: 'approve'; row: MerchantPayoutRequest }
    | { kind: 'confirm-paid'; row: MerchantPayoutRequest }
    | null
  >(null);
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);
  const [dataVersion, setDataVersion] = useState(0);

  const flash = useCallback((tone: 'success' | 'error', message: string) => {
    setToast({ tone, message });
    setTimeout(() => setToast(null), 4000);
  }, []);

  // Load payout requests from the cross-tenant platform endpoint. Status (a
  // single value) + dates go to the server; driver selection is always applied
  // client-side so the driver dropdown options (derived from the loaded rows)
  // don't collapse when one driver is picked.
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPlatformPayoutRequests({
        status: filters.status.length === 1 ? filters.status[0] : undefined,
        date_from: filters.dateFrom || undefined,
        date_to: filters.dateTo || undefined,
        per_page: 100,
      });
      setRows(res.data);
      setApiStats(res.meta.stats ?? EMPTY_STATS);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load payout requests.');
    } finally {
      setLoading(false);
    }
  }, [filters, dataVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { void load(); }, [load]);

  // Driver filter options, derived from the loaded (cross-tenant) rows — there
  // is no single-tenant roster to pull from here. Distinct by driver id, first
  // name wins.
  const driverOptions = useMemo(() => {
    const seen = new Map<string, string>();
    rows.forEach((r) => {
      const id = String(r.driver_id);
      if (!seen.has(id)) seen.set(id, r.driver_name || `ID ${r.driver_id}`);
    });
    return Array.from(seen.entries()).map(([value, label]) => ({ value, label }));
  }, [rows]);

  // Client-side filter: status multi-select (server only handles a single
  // value) and driver (always client-side).
  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (filters.status.length > 1 && !filters.status.includes(r.status)) return false;
      if (filters.driver.length > 0 && !filters.driver.includes(String(r.driver_id))) return false;
      return true;
    });
  }, [rows, filters]);

  const activeFilterCount =
    [filters.status.length > 0, filters.driver.length > 0].filter(Boolean).length;

  const runAction = useCallback(
    async (id: number, fn: () => Promise<MerchantPayoutRequest>, successMsg: string) => {
      setBusyId(id);
      try {
        await fn();
        flash('success', successMsg);
        setDataVersion((v) => v + 1);
      } catch (err) {
        flash('error', err instanceof Error ? err.message : 'Action failed.');
      } finally {
        setBusyId(null);
      }
    },
    [flash],
  );

  const handleReject = useCallback(
    async (reason: string) => {
      if (!rejectTarget || !reason) return;
      const id = rejectTarget.id;
      setBusyId(id);
      try {
        await rejectPlatformPayoutRequest(id, reason);
        setRejectTarget(null);
        flash('success', 'Payout request rejected.');
        setDataVersion((v) => v + 1);
      } catch (err) {
        flash('error', err instanceof Error ? err.message : 'Could not reject request.');
      } finally {
        setBusyId(null);
      }
    },
    [rejectTarget, flash],
  );

  // Copy for the shared ConfirmDialog, derived from the pending row action.
  const pendingCopy = (() => {
    if (!pendingAction) return null;
    const { row } = pendingAction;
    const who = `${row.driver_name || `Driver #${row.driver_id}`} · ${formatCentsAsCurrency(row.amount_cents, row.currency)}`;
    switch (pendingAction.kind) {
      case 'approve':
        return {
          title: 'Approve this payout?',
          message: `${who}. The request moves to processing so the payment can be sent.`,
          confirmLabel: 'Approve payout',
        };
      case 'confirm-paid':
        return {
          title: 'Confirm this payout as paid?',
          message: `${who}. This is final — the driver is told the money was sent.`,
          confirmLabel: 'Confirm paid',
        };
    }
  })();

  const runPendingAction = () => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    switch (action.kind) {
      case 'approve':
        void runAction(action.row.id, () => approvePlatformPayoutRequest(action.row.id), 'Request approved.');
        break;
      case 'confirm-paid':
        void runAction(action.row.id, () => confirmPlatformPayoutPaid(action.row.id), 'Payout marked paid.');
        break;
    }
  };

  const columns: ColDef<MerchantPayoutRequest>[] = [
    {
      field: 'id',
      headerName: 'Request ID',
      flex: 1,
      minWidth: 120,
      cellRenderer: ({ data }) => (
        <span className="font-mono text-[13px] font-semibold text-gray-900">PR-{data.id}</span>
      ),
    },
    {
      headerName: 'Driver',
      flex: 1.6,
      minWidth: 180,
      valueGetter: ({ data }) => data.driver_name || `ID ${data.driver_id}`,
      cellRenderer: ({ data }) => {
        const name = data.driver_name || `Driver #${data.driver_id}`;
        return (
          <div className="flex items-center gap-2.5">
            <ProfileAvatar name={name} size="sm" />
            <div>
              <p className="text-[13px] font-semibold text-gray-900 leading-tight dark:text-white">{name}</p>
              <p className="text-[11px] text-gray-500 leading-tight mt-0.5 dark:text-slate-400">ID {data.driver_id}</p>
            </div>
          </div>
        );
      },
    },
    {
      headerName: 'Merchant',
      flex: 1.3,
      minWidth: 150,
      valueGetter: ({ data }) => data.tenant_name || '',
      cellRenderer: ({ data }) => (
        <span className="text-[13px] font-medium text-gray-900 dark:text-slate-200">
          {data.tenant_name || '—'}
        </span>
      ),
    },
    {
      field: 'amount_cents',
      headerName: 'Amount',
      flex: 1,
      minWidth: 110,
      cellRenderer: ({ data }) => (
        <span className="text-[13px] font-bold text-gray-900 tabular-nums">
          {formatCentsAsCurrency(data.amount_cents, data.currency)}
        </span>
      ),
    },
    {
      headerName: 'Destination',
      flex: 1.4,
      minWidth: 170,
      valueGetter: ({ data }) => destinationLabel(data),
      cellRenderer: ({ data }) => {
        const d = data.destination;
        if (!d) {
          return <span className="text-[13px] text-gray-500">{destinationLabel(data)}</span>;
        }
        return (
          <div>
            <p className="text-[13px] font-medium text-gray-900 leading-tight">
              {d.label || (d.type === 'bank' ? 'Bank' : d.type === 'paypal' ? 'PayPal' : 'Other')}
            </p>
            {d.masked && (
              <p className="text-[11px] text-gray-500 leading-tight mt-0.5">{d.masked}</p>
            )}
          </div>
        );
      },
    },
    {
      field: 'requested_at',
      headerName: 'Requested',
      flex: 1.1,
      minWidth: 130,
      valueGetter: ({ data }) => {
        const d = new Date(data.requested_at);
        return Number.isNaN(d.getTime()) ? 0 : d.getTime();
      },
      comparator: (a: number, b: number) => a - b,
      cellRenderer: ({ data }) => (
        <span className="text-[13px] text-gray-700 dark:text-slate-300">{dateLabel(data.requested_at)}</span>
      ),
    },
    {
      field: 'status',
      headerName: 'Status',
      flex: 1.3,
      minWidth: 140,
      cellRenderer: ({ data }) => (
        <div>
          <StatusBadge status={data.status} />
          {data.status === 'Rejected' && data.reason && (
            <p className="mt-0.5 max-w-[180px] truncate text-[10px] leading-tight text-rose-500" title={data.reason}>
              {data.reason}
            </p>
          )}
          {data.decided_by_name && (
            <p className="mt-0.5 text-[10px] text-gray-400 leading-tight">
              By {data.decided_by_name}
            </p>
          )}
        </div>
      ),
      filter: false,
    },
  ];

  return (
    <div>
      {/* Header */}
      <div className="mb-5">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Payout requests</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Review and process driver payout requests across all merchants.
        </p>
      </div>

      {/* Stats cards. Cross-tenant + mixed currencies, so 'Paid' is a COUNT —
          a money aggregate across tenants would blend currencies. */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        {[
          {
            label: 'Paid',
            value: String(apiStats.paid ?? 0),
            icon: (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ),
            iconCls: 'bg-emerald-50 text-emerald-500 dark:bg-emerald-500/10 dark:text-emerald-400',
          },
          {
            label: 'Pending',
            value: String(apiStats.pending),
            icon: (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ),
            iconCls: 'bg-amber-50 text-amber-500 dark:bg-amber-500/10 dark:text-amber-400',
          },
          {
            label: 'Processing',
            value: String(apiStats.processing),
            icon: (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            ),
            iconCls: 'bg-blue-50 text-blue-500 dark:bg-blue-500/10 dark:text-blue-400',
          },
          {
            label: 'Rejected',
            value: String(apiStats.rejected ?? 0),
            icon: (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ),
            iconCls: 'bg-rose-50 text-rose-500 dark:bg-rose-500/10 dark:text-rose-400',
          },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 dark:bg-slate-800 dark:border-slate-700">
            <p className="text-xs font-medium text-gray-500 tracking-wider mb-4 dark:text-slate-400">{stat.label}</p>
            <div className="flex items-center gap-4">
              <div className={`w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 ${stat.iconCls}`}>
                <div className="scale-150">{stat.icon}</div>
              </div>
              <p className="text-xl font-bold text-gray-900 leading-none truncate tabular-nums dark:text-white">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">{error}</div>
      ) : (
        <DataTable<MerchantPayoutRequest>
          rows={filteredRows}
          columns={columns}
          rowIdField="id"
          density="comfortable"
          pagination
          paginationPageSize={10}
          paginationPageSizeOptions={[10, 25, 50, 100]}
          enableCsvExport
          csvFileName="payout-requests"
          searchPlaceholder="Search…"
          showColumnToggle
          noRowsMessage={loading ? 'Loading payout requests…' : 'No payout requests found.'}
          filterPanel={
            showFilters ? (
              <AdvancedFilters
                filters={filters}
                onChange={setFilters}
                onClear={() => setFilters(EMPTY_FILTERS)}
                driverOptions={driverOptions}
              />
            ) : undefined
          }
          toolbarStart={
            <FilterButton
              showFilters={showFilters}
              onToggle={() => setShowFilters((v) => !v)}
              activeCount={activeFilterCount}
            />
          }
          toolbarCenter={
            <DateRangePicker
              dateFrom={filters.dateFrom}
              dateTo={filters.dateTo}
              onApply={(from, to) => setFilters((prev) => ({ ...prev, dateFrom: from, dateTo: to }))}
            />
          }
          actions={[
            {
              label: 'Approve',
              icon: (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              ),
              variant: 'success',
              onClick: (row) => setPendingAction({ kind: 'approve', row }),
              hidden: (row) => row.status !== 'Pending',
              disabled: (row) => busyId === row.id,
            },
            {
              label: 'Reject',
              icon: (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ),
              variant: 'danger',
              onClick: (row) => setRejectTarget(row),
              hidden: (row) => row.status !== 'Pending',
              disabled: (row) => busyId === row.id,
            },
            {
              label: 'Confirm paid',
              icon: (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              ),
              variant: 'success',
              onClick: (row) => setPendingAction({ kind: 'confirm-paid', row }),
              hidden: (row) => row.status !== 'Processing',
              disabled: (row) => busyId === row.id,
            },
          ]}
        />
      )}

      <ConfirmDialog
        open={pendingAction !== null}
        title={pendingCopy?.title ?? ''}
        message={pendingCopy?.message}
        confirmLabel={pendingCopy?.confirmLabel}
        variant="primary"
        onConfirm={runPendingAction}
        onCancel={() => setPendingAction(null)}
      />

      <RejectPayoutModal
        open={!!rejectTarget}
        subtitle={
          rejectTarget
            ? `${rejectTarget.driver_name} · ${formatCentsAsCurrency(rejectTarget.amount_cents, rejectTarget.currency)}.`
            : ''
        }
        busy={busyId === rejectTarget?.id}
        onClose={() => setRejectTarget(null)}
        onConfirm={handleReject}
      />

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl px-4 py-3 text-[12px] font-medium shadow-lg border ${
            toast.tone === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30'
              : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30'
          }`}
        >
          {toast.tone === 'success' ? (
            <svg className="h-4 w-4 text-emerald-600" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg className="h-4 w-4 text-rose-600" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M5.062 19h13.876c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
};

export default AdminPayoutsView;
