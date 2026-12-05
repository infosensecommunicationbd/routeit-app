import React from 'react';
import { Link } from 'react-router-dom';
import type { ColDef } from '../../../../components/common/DataTable';
import type { MerchantPayoutRequest } from '../../../../services/driverPayouts';
import { money, dateLabel, timeLabel, destinationLabel, StatusBadge } from './helpers';

interface PayoutColumnsParams {
  /** When `'only'`, the table is showing the trash list — render the inline
   *  "Archived on …" subtitle beneath the status badge. */
  trashView: 'active' | 'only';
}

export function getPayoutColumns({ trashView }: PayoutColumnsParams): ColDef<MerchantPayoutRequest>[] {
  return [
    {
      field: 'driver_name', headerName: 'Driver', flex: 1.6, minWidth: 150,
      valueGetter: (p: any) => p.data?.driver_name || '',
      comparator: (a: string, b: string) => String(a ?? '').localeCompare(String(b ?? ''), undefined, { sensitivity: 'base' }),
      cellRenderer: (p: any) => {
        const r = p.data as MerchantPayoutRequest;
        if (!r) return null;
        // Match the Drivers/Orders tables — the name links to the driver's
        // detail page. stopPropagation so the click opens the profile instead
        // of toggling row selection. Fall back to plain text if the row somehow
        // arrives without a driver id.
        if (!r.driver_id) {
          return <span className="text-[12px] font-semibold text-gray-900 dark:text-white">{r.driver_name}</span>;
        }
        return (
          <Link
            to={`/dashboard/drivers/${r.driver_id}`}
            onClick={(e) => e.stopPropagation()}
            className="text-[12px] font-semibold text-gray-900 transition-colors hover:text-[#2548AB] hover:underline dark:text-white dark:hover:text-cyan-300"
            data-no-sentence-case="true"
          >
            {r.driver_name}
          </Link>
        );
      },
    },
    {
      field: 'amount_cents', headerName: 'Amount', flex: 1, minWidth: 110,
      valueGetter: (p: any) => p.data?.amount_cents ?? 0,
      comparator: (a: number, b: number) => a - b,
      cellRenderer: (p: any) => {
        const r = p.data as MerchantPayoutRequest;
        if (!r) return null;
        return <span className="text-[12px] font-bold tabular-nums text-gray-900 dark:text-white">{money(r.amount_cents, r.currency)}</span>;
      },
    },
    {
      field: 'destination', headerName: 'Destination', flex: 1.6, minWidth: 150,
      valueGetter: (p: any) => (p.data ? destinationLabel(p.data as MerchantPayoutRequest) : ''),
      cellRenderer: (p: any) => {
        const r = p.data as MerchantPayoutRequest;
        if (!r) return null;
        // Warn ONLY on an explicit false — older payloads omit the flag and
        // wallet payouts have no saved destination to verify. Review lives on
        // Drivers → detail → Earnings → Payout methods.
        const unverified = r.destination?.is_verified === false && r.destination.type !== 'wallet';
        return (
          <span className="inline-flex items-center gap-1.5 text-[12px] text-gray-600 dark:text-slate-300">
            {destinationLabel(r)}
            {unverified && (
              <span
                className="rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-400"
                title="This payout destination has not been verified — review it on the driver's detail page (Earnings → Payout methods)."
              >
                Not verified
              </span>
            )}
          </span>
        );
      },
    },
    {
      field: 'requested_at', headerName: 'Requested', flex: 1.3, minWidth: 140, sort: 'desc',
      valueGetter: (p: any) => {
        const iso = p.data?.requested_at;
        const t = iso ? new Date(iso).getTime() : 0;
        return Number.isNaN(t) ? 0 : t;
      },
      comparator: (a: number, b: number) => a - b,
      cellRenderer: (p: any) => {
        const r = p.data as MerchantPayoutRequest;
        if (!r) return null;
        return (
          <div>
            <p className="text-[12px] font-medium text-gray-700 dark:text-slate-200">{dateLabel(r.requested_at)}</p>
            <p className="mt-0.5 text-[11px] text-gray-500 dark:text-slate-400">{timeLabel(r.requested_at)}</p>
          </div>
        );
      },
    },
    {
      field: 'status', headerName: 'Status', flex: 1.2, minWidth: 120, filter: false,
      cellRenderer: (p: any) => {
        const r = p.data as MerchantPayoutRequest;
        if (!r) return null;
        return (
          <div>
            <StatusBadge status={r.status} />
            {trashView === 'only' && r.deleted_at && (
              <p className="mt-1 text-[11px] text-gray-500 dark:text-slate-400">
                Archived on {dateLabel(r.deleted_at)}
              </p>
            )}
            {trashView === 'active' && r.status === 'Rejected' && r.reason && (
              <p className="mt-1 max-w-[200px] truncate text-[10px] text-rose-500" title={r.reason}>{r.reason}</p>
            )}
          </div>
        );
      },
    },
    {
      field: 'method', headerName: 'Method', flex: 1, minWidth: 100, hide: true,
      valueFormatter: (p: any) => (p.value ? String(p.value).charAt(0).toUpperCase() + String(p.value).slice(1) : '-'),
      cellClass: 'text-[12px] text-gray-600',
    },
    {
      field: 'decided_by_name', headerName: 'Decided by', flex: 1.2, minWidth: 130, hide: true,
      cellRenderer: (p: any) => <span className="text-[12px] text-gray-600 dark:text-slate-300">{p.value || '-'}</span>,
    },
    {
      field: 'decided_at', headerName: 'Decided at', flex: 1.2, minWidth: 130, hide: true,
      valueGetter: (p: any) => {
        const iso = p.data?.decided_at;
        const t = iso ? new Date(iso).getTime() : 0;
        return Number.isNaN(t) ? 0 : t;
      },
      comparator: (a: number, b: number) => a - b,
      cellRenderer: (p: any) => {
        const r = p.data as MerchantPayoutRequest;
        if (!r) return null;
        return <span className="text-[12px] text-gray-500 dark:text-slate-400">{dateLabel(r.decided_at)}</span>;
      },
    },
    {
      field: 'reason', headerName: 'Reason', flex: 1.6, minWidth: 150, hide: true, sortable: false,
      cellRenderer: (p: any) => {
        const r = p.data as MerchantPayoutRequest;
        if (!r?.reason) return <span className="text-[12px] text-gray-300">-</span>;
        return <span className="text-[12px] text-gray-600 dark:text-slate-300" title={r.reason}>{r.reason}</span>;
      },
    },
  ];
}
