import React, { useEffect, useRef, useState } from 'react';
import InventoryPageHeader from './main/components/InventoryPageHeader';
import {
  fetchMovements,
  type ApiGlobalStockMovement,
  type InventoryPagination,
  type StockMovementType,
} from '../../../services/inventory';
import EmptyState from '../../../components/common/EmptyState';
import InlineLoader from '../../../components/common/InlineLoader';
import TablePagination from '../../../components/common/TablePagination';

const TYPE_LABELS: Record<StockMovementType, { label: string; tone: 'emerald' | 'amber' | 'rose' | 'slate' | 'blue' }> = {
  received: { label: 'Received', tone: 'emerald' },
  sold: { label: 'Sold', tone: 'rose' },
  adjusted: { label: 'Adjusted', tone: 'slate' },
  returned: { label: 'Returned', tone: 'blue' },
  transferred: { label: 'Transferred', tone: 'amber' },
};

const TONE_CLASSES: Record<'emerald' | 'amber' | 'rose' | 'slate' | 'blue', string> = {
  emerald: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  rose: 'bg-rose-50 text-rose-700',
  slate: 'bg-slate-100 text-slate-700',
  blue: 'bg-blue-50 text-blue-700',
};

/**
 * Tenant-wide stock history — every movement across every product, for
 * end-of-day reconciliation ("what moved today, and why"). The
 * per-variant drawer stays the drill-down from a product row; this is
 * the ledger view over the same append-only log (API Phase 2).
 */
const StockHistoryView: React.FC = () => {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [type, setType] = useState<StockMovementType | ''>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);

  const [movements, setMovements] = useState<ApiGlobalStockMovement[]>([]);
  const [pagination, setPagination] = useState<InventoryPagination | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (debounceRef.current) clearTimeout(debounceRef.current); }, []);
  const handleSearchChange = (value: string) => {
    setSearch(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => { setDebouncedSearch(value.trim()); setPage(1); }, 300);
  };

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    fetchMovements({
      search: debouncedSearch || undefined,
      type: type || undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      page,
      per_page: perPage,
    })
      .then((result) => {
        if (cancelled) return;
        setMovements(result.movements);
        setPagination(result.pagination);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setMovements([]);
        setPagination(null);
        setError(err instanceof Error ? err.message : 'Failed to load stock history');
      })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [debouncedSearch, type, dateFrom, dateTo, page, perPage]);

  const formatTime = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '';

  return (
    <div className="dashboard-page min-h-screen">
      <InventoryPageHeader
        title="Stock history"
        description="Every stock movement across all products, newest first."
      />

      {/* Filters */}
      <div className="mb-3 flex flex-wrap items-end gap-2 rounded-xl border border-gray-100 bg-white p-3 shadow-sm">
        <div className="min-w-[200px] flex-1">
          <label className="block text-[11px] font-medium uppercase tracking-wider text-gray-500">Search</label>
          <input
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Product name or SKU…"
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium uppercase tracking-wider text-gray-500">Type</label>
          <select
            value={type}
            onChange={(e) => { setType(e.target.value as StockMovementType | ''); setPage(1); }}
            className="mt-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">All types</option>
            {Object.entries(TYPE_LABELS).map(([value, { label }]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium uppercase tracking-wider text-gray-500">From</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
            className="mt-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium uppercase tracking-wider text-gray-500">To</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
            className="mt-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
        </div>
        {(debouncedSearch || type || dateFrom || dateTo) && (
          <button
            type="button"
            onClick={() => { setSearch(''); setDebouncedSearch(''); setType(''); setDateFrom(''); setDateTo(''); setPage(1); }}
            className="rounded-lg px-3 py-2 text-sm font-medium text-[#2548AB] hover:bg-blue-50"
          >
            Clear
          </button>
        )}
      </div>

      {error && (
        <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        {isLoading ? (
          <div className="flex justify-center py-14"><InlineLoader /></div>
        ) : movements.length === 0 ? (
          <EmptyState message="No movements match these filters." />
        ) : (
          <ul className="divide-y divide-gray-50">
            {movements.map((m) => {
              const meta = TYPE_LABELS[m.type];
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                  <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${TONE_CLASSES[meta.tone]}`}>
                    {meta.label}
                  </span>
                  <div className="min-w-[180px] flex-1">
                    <p className="truncate text-sm font-medium text-gray-900" data-no-sentence-case="true">
                      {m.variant?.product_name ?? 'Unknown product'}
                      {m.variant?.name ? <span className="text-gray-500"> · {m.variant.name}</span> : null}
                    </p>
                    <p className="font-mono text-[11px] text-gray-400">{m.variant?.sku ?? ''}</p>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-semibold ${m.quantity_delta > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}
                    </p>
                    <p className="text-[11px] text-gray-400">balance {m.balance_after}</p>
                  </div>
                  <div className="w-44 text-right">
                    <p className="truncate text-xs text-gray-600" data-no-sentence-case="true">{m.reason ?? m.notes ?? ''}</p>
                    <p className="text-[11px] text-gray-400">
                      {m.location_name ?? '—'} · {m.actor?.name ?? 'System'} · {formatTime(m.created_at)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {pagination && (
        <TablePagination
          className="mt-2 rounded-xl border border-gray-100 bg-white shadow-sm"
          currentPage={pagination.current_page}
          totalPages={pagination.last_page}
          pageSize={perPage}
          totalRows={pagination.total}
          pageSizeLabel="Movements per page"
          loading={isLoading}
          onPageChange={setPage}
          onPageSizeChange={(n) => { setPerPage(n); setPage(1); }}
        />
      )}
    </div>
  );
};

export default StockHistoryView;
