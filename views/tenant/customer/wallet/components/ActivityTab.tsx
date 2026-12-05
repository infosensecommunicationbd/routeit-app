import React, { useMemo } from 'react';
import DataTable, { type ColDef } from '../../../../../components/common/DataTable';
import EmptyState from '../../../../../components/common/EmptyState';
import InlineLoader from '../../../../../components/common/InlineLoader';
import type { WalletTransaction, WalletTransactionType } from '../../../../../services/wallet';
import { formatMoney } from '../../../../../utils/money';
import { ACTIVITY_FILTERS, STATUS_BADGES, TYPE_CONFIG } from '../constants';
import { formatDate, formatRelative } from '../helpers';

interface ActivityTabProps {
  transactions: WalletTransaction[];
  currency: string;
  activityFilter: 'all' | WalletTransactionType;
  setActivityFilter: (filter: 'all' | WalletTransactionType) => void;
  activitySearch: string;
  setActivitySearch: (value: string) => void;
  isLoading: boolean;
}

const ActivityTab: React.FC<ActivityTabProps> = ({
  transactions,
  currency,
  activityFilter,
  setActivityFilter,
  activitySearch,
  setActivitySearch,
  isLoading,
}) => {
  const transactionColumns = useMemo<ColDef<WalletTransaction>[]>(() => [
    {
      field: 'date',
      headerName: 'Date',
      width: 140,
      sort: 'desc',
      sortable: true,
      cellRenderer: ({ data }) => (
        <div className="flex flex-col">
          <span className="text-[12px] font-semibold text-gray-900">{formatDate(data.date)}</span>
          <span className="text-[11px] text-gray-400">{formatRelative(data.date)}</span>
        </div>
      ),
      comparator: (a, b) => new Date(a || 0).getTime() - new Date(b || 0).getTime(),
    },
    {
      field: 'type',
      headerName: 'Type',
      width: 160,
      sortable: true,
      cellRenderer: ({ data }) => {
        const cfg = TYPE_CONFIG[data.type];
        return (
          <div className="flex items-center gap-2">
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${cfg.iconBg} ${cfg.iconColor}`}>
              {cfg.icon}
            </span>
            <span className="rounded-full border border-gray-200 bg-white px-2 py-[2px] text-[11px] font-semibold text-gray-700">
              {cfg.label}
            </span>
          </div>
        );
      },
    },
    {
      field: 'description',
      headerName: 'Description',
      flex: 2,
      minWidth: 220,
      sortable: true,
      cellRenderer: ({ data }) => (
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-gray-900">{data.description}</p>
          <p className="mt-0.5 truncate text-[11px] text-gray-400">
            {data.orderNumber ? <span className="font-mono">{data.orderNumber}</span> : null}
            {data.orderNumber && data.method ? <span> &middot; </span> : null}
            {data.method ?? (data.orderNumber ? null : '-')}
          </p>
        </div>
      ),
    },
    {
      field: 'amount',
      headerName: 'Amount',
      width: 140,
      sortable: true,
      cellRenderer: ({ data }) => {
        const isCredit = data.amount > 0;
        return (
          <span className={`text-[13px] font-bold tabular-nums ${isCredit ? 'text-emerald-600' : 'text-gray-900'}`}>
            {isCredit ? '+' : ''}
            {formatMoney(data.amount, currency)}
          </span>
        );
      },
      comparator: (a, b) => (Number(a) || 0) - (Number(b) || 0),
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 140,
      sortable: true,
      cellRenderer: ({ data }) => {
        const cfg = STATUS_BADGES[data.status];
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-[2px] text-[11px] font-semibold ${cfg.bg} ${cfg.text}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
            {cfg.label}
          </span>
        );
      },
    },
  ], [currency]);

  const showLoader = isLoading;
  const showEmpty = !showLoader && transactions.length === 0;

  return (
    <div>
      {/* Filters + search */}
      <div className="border-b border-gray-100 px-5 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-gray-200 bg-white p-1 shadow-sm">
            {ACTIVITY_FILTERS.map((f) => {
              const isActive = activityFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setActivityFilter(f.key)}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-all duration-200 ${
                    isActive ? 'bg-[#2548AB] text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
          <div className="relative ml-auto w-full sm:w-64">
            <svg className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z" />
            </svg>
            <input
              type="search"
              value={activitySearch}
              onChange={(e) => setActivitySearch(e.target.value)}
              placeholder="Search…"
              className="w-full rounded-lg border border-gray-200 bg-white py-1.5 pl-8 pr-3 text-[12px] text-gray-900 placeholder:text-gray-400 outline-none transition focus:border-[#2548AB]/40 focus:ring-2 focus:ring-[#2548AB]/20"
            />
          </div>
        </div>
      </div>

      {/* Body: loader / empty / DataTable */}
      {showLoader && (
        <div className="px-5 py-10">
          <InlineLoader message="Loading transactions…" />
        </div>
      )}
      {showEmpty && (
        <div className="px-5 py-10">
          <EmptyState
            message={activitySearch || activityFilter !== 'all' ? 'No transactions match' : 'No transactions yet'}
            hint={activitySearch || activityFilter !== 'all' ? 'Try a different filter or search term.' : 'Top up your wallet or place an order to see activity here.'}
          />
        </div>
      )}
      {!showLoader && !showEmpty && (
        <DataTable<WalletTransaction>
          rows={transactions}
          columns={transactionColumns}
          rowIdField="id"
          density="comfortable"
          pagination
          paginationPageSize={10}
          paginationPageSizeOptions={[10, 25, 50, 100]}
          showSearch={false}
          showColumnToggle={false}
          showZoomControl={false}
          className="border-0 shadow-none"
          noRowsMessage="No transactions"
        />
      )}
    </div>
  );
};

export default ActivityTab;
