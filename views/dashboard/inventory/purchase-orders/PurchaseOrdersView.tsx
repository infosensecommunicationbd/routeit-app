import React, { useCallback, useEffect, useMemo, useState } from 'react';
import InventoryPageHeader from '../main/components/InventoryPageHeader';
import RequiredMark from '../../../../components/common/RequiredMark';
import { canDo, usePermissionsVersion } from '../../layout/permissions';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import { formatMoney } from '../../../../utils/money';
import {
  cancelPurchaseOrder,
  createPurchaseOrder,
  fetchPurchaseOrder,
  fetchPurchaseOrders,
  fetchSuppliers,
  markPurchaseOrderOrdered,
  receivePurchaseOrder,
  type ApiPurchaseOrder,
  type ApiSupplier,
  type PurchaseOrderStatus,
} from '../../../../services/purchasing';
import { fetchProducts, type ApiProduct } from '../../../../services/inventory';
import { useActiveBranch } from '../../../../components/common/ActiveBranchProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import EmptyState from '../../../../components/common/EmptyState';
import InlineLoader from '../../../../components/common/InlineLoader';
import TablePagination from '../../../../components/common/TablePagination';

const inputCls = 'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm';
const labelCls = 'block text-[11px] font-medium uppercase tracking-wider text-gray-500';

const STATUS_META: Record<PurchaseOrderStatus, { label: string; cls: string }> = {
  draft: { label: 'Draft', cls: 'bg-gray-100 text-gray-600' },
  ordered: { label: 'Ordered', cls: 'bg-blue-50 text-blue-700' },
  partially_received: { label: 'Partially received', cls: 'bg-amber-50 text-amber-700' },
  received: { label: 'Received', cls: 'bg-emerald-50 text-emerald-700' },
  cancelled: { label: 'Cancelled', cls: 'bg-rose-50 text-rose-700' },
};

interface DraftItemRow {
  variantId: number | '';
  quantity: number;
  unitCost: string;
}

/**
 * Purchase orders (Phase 3). A PO is raised against a supplier for one
 * branch; receiving against it is what actually adds stock — each
 * receipt journals a `received` movement linked back to the PO, so the
 * stock history can answer "where did this come from?".
 */
const PurchaseOrdersView: React.FC = () => {
  const { locations } = useActiveBranch();
  const { currency } = useMerchantBrand();
  usePermissionsVersion();
  const canManage = canDo('manageInventory');
  const canAdjust = canDo('adjustStock');

  const [orders, setOrders] = useState<ApiPurchaseOrder[]>([]);
  const [pagination, setPagination] = useState<{ current_page: number; last_page: number; per_page: number; total: number } | null>(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [statusFilter, setStatusFilter] = useState<PurchaseOrderStatus | ''>('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [suppliers, setSuppliers] = useState<ApiSupplier[]>([]);
  const [products, setProducts] = useState<ApiProduct[]>([]);

  // Create form
  const [createOpen, setCreateOpen] = useState(false);
  const [cSupplierId, setCSupplierId] = useState<number | ''>('');
  const [cLocationId, setCLocationId] = useState<number | ''>('');
  const [cExpectedAt, setCExpectedAt] = useState('');
  const [cNotes, setCNotes] = useState('');
  const [cItems, setCItems] = useState<DraftItemRow[]>([{ variantId: '', quantity: 1, unitCost: '' }]);
  const [creating, setCreating] = useState(false);

  // Detail / receiving
  const [detail, setDetail] = useState<ApiPurchaseOrder | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [receiveQty, setReceiveQty] = useState<Record<number, string>>({});
  const [acting, setActing] = useState(false);
  const [pendingCancel, setPendingCancel] = useState(false);

  const load = useCallback(() => {
    setIsLoading(true);
    setError(null);
    fetchPurchaseOrders({ status: statusFilter || undefined, page, per_page: perPage })
      .then((result) => {
        setOrders(result.purchase_orders);
        setPagination(result.pagination);
      })
      .catch((err: unknown) => {
        setOrders([]);
        setPagination(null);
        setError(err instanceof Error ? err.message : 'Failed to load purchase orders');
      })
      .finally(() => setIsLoading(false));
  }, [statusFilter, page, perPage]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    fetchSuppliers().then(({ suppliers }) => setSuppliers(suppliers.filter((s) => s.is_active))).catch(() => setSuppliers([]));
    fetchProducts({ per_page: 100 }).then(({ products }) => setProducts(products)).catch(() => setProducts([]));
  }, []);

  const variantOptions = useMemo(() => {
    const out: Array<{ id: number; label: string; cost: number | null }> = [];
    for (const p of products) {
      for (const v of p.variants) {
        out.push({
          id: v.id,
          label: `${p.name}${v.name ? ` · ${v.name}` : ''} (${v.sku})`,
          cost: v.cost,
        });
      }
    }
    return out.sort((a, b) => a.label.localeCompare(b.label));
  }, [products]);

  const openDetail = async (poId: number) => {
    setDetailLoading(true);
    setError(null);
    try {
      const { purchase_order } = await fetchPurchaseOrder(poId);
      setDetail(purchase_order);
      const initial: Record<number, string> = {};
      for (const item of purchase_order.items ?? []) {
        initial[item.id] = item.quantity_remaining > 0 ? String(item.quantity_remaining) : '';
      }
      setReceiveQty(initial);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load purchase order');
    } finally {
      setDetailLoading(false);
    }
  };

  const refreshDetail = async (po: ApiPurchaseOrder) => {
    setDetail(po);
    const initial: Record<number, string> = {};
    for (const item of po.items ?? []) {
      initial[item.id] = item.quantity_remaining > 0 ? String(item.quantity_remaining) : '';
    }
    setReceiveQty(initial);
    load();
  };

  const handleCreate = async () => {
    if (cSupplierId === '') { setError('Pick a supplier'); return; }
    const items = cItems
      .filter((r) => r.variantId !== '' && r.quantity > 0)
      .map((r) => ({
        product_variant_id: Number(r.variantId),
        quantity: r.quantity,
        unit_cost: r.unitCost.trim() === '' ? null : Number(r.unitCost),
      }));
    if (items.length === 0) { setError('Add at least one product line'); return; }
    setCreating(true);
    setError(null);
    try {
      const { purchase_order } = await createPurchaseOrder({
        supplier_id: Number(cSupplierId),
        location_id: cLocationId === '' ? null : Number(cLocationId),
        expected_at: cExpectedAt || null,
        notes: cNotes.trim() === '' ? null : cNotes.trim(),
        items,
      });
      setFeedback(`Purchase order ${purchase_order.reference} created as a draft.`);
      setCreateOpen(false);
      setCItems([{ variantId: '', quantity: 1, unitCost: '' }]);
      setCNotes('');
      setCExpectedAt('');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create purchase order');
    } finally {
      setCreating(false);
    }
  };

  const handleMarkOrdered = async () => {
    if (!detail) return;
    setActing(true);
    try {
      const { purchase_order } = await markPurchaseOrderOrdered(detail.id);
      setFeedback(`${purchase_order.reference} marked as ordered.`);
      await refreshDetail(purchase_order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update purchase order');
    } finally {
      setActing(false);
    }
  };

  const handleReceive = async () => {
    if (!detail) return;
    const items = (detail.items ?? [])
      .map((item) => ({ item_id: item.id, quantity: Number(receiveQty[item.id] ?? '') }))
      .filter((r) => Number.isFinite(r.quantity) && r.quantity > 0);
    if (items.length === 0) { setError('Enter a quantity to receive on at least one line'); return; }
    setActing(true);
    setError(null);
    try {
      const { purchase_order } = await receivePurchaseOrder(detail.id, items);
      setFeedback(`Goods received against ${purchase_order.reference} — stock updated.`);
      await refreshDetail(purchase_order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to receive goods');
    } finally {
      setActing(false);
    }
  };

  const handleCancel = async () => {
    if (!detail) return;
    setActing(true);
    try {
      const { purchase_order } = await cancelPurchaseOrder(detail.id);
      setFeedback(`${purchase_order.reference} cancelled.`);
      setPendingCancel(false);
      await refreshDetail(purchase_order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel purchase order');
      setPendingCancel(false);
    } finally {
      setActing(false);
    }
  };

  const canReceive = canAdjust && detail !== null && ['draft', 'ordered', 'partially_received'].includes(detail.status);
  const formatDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

  return (
    <div className="dashboard-page min-h-screen">
      <InventoryPageHeader
        title="Purchase orders"
        description="Order stock from suppliers. Receiving a delivery is what adds it to your shelves."
      >
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value as PurchaseOrderStatus | ''); setPage(1); }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {Object.entries(STATUS_META).map(([value, meta]) => (
            <option key={value} value={value}>{meta.label}</option>
          ))}
        </select>
        {canManage && (
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3.5 py-1.5 text-[11px] font-medium text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          New purchase order
        </button>
        )}
      </InventoryPageHeader>

      {error && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button className="underline" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}
      {feedback && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{feedback}</span>
          <button className="underline" onClick={() => setFeedback(null)}>Dismiss</button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        {isLoading ? (
          <div className="flex justify-center py-14"><InlineLoader /></div>
        ) : orders.length === 0 ? (
          <EmptyState
            message="No purchase orders match."
            hint={statusFilter ? undefined : "Click 'New purchase order' to order stock from a supplier."}
          />
        ) : (
          <ul className="divide-y divide-gray-50">
            {orders.map((po) => {
              const meta = STATUS_META[po.status];
              return (
                <li key={po.id}>
                  <button
                    type="button"
                    onClick={() => void openDetail(po.id)}
                    className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left transition hover:bg-gray-50"
                  >
                    <span className="font-mono text-sm font-semibold text-gray-900">{po.reference}</span>
                    <span className="min-w-[160px] flex-1 text-sm text-gray-700" data-no-sentence-case="true">
                      {po.supplier?.name ?? '—'}
                      {po.location ? <span className="text-gray-400"> · {po.location.name}</span> : null}
                    </span>
                    <span className="text-xs text-gray-500">
                      {po.items_count} line{po.items_count === 1 ? '' : 's'}
                      {po.total_ordered !== null ? ` · ${po.total_received ?? 0}/${po.total_ordered} received` : ''}
                    </span>
                    <span className="text-xs text-gray-400">{formatDate(po.created_at)}</span>
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${meta.cls}`}>{meta.label}</span>
                  </button>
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
          pageSizeLabel="Orders per page"
          loading={isLoading}
          onPageChange={setPage}
          onPageSizeChange={(n) => { setPerPage(n); setPage(1); }}
        />
      )}

      {/* Create dialog */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-base font-semibold text-gray-900">New purchase order</h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Supplier<RequiredMark /></label>
                <select className={inputCls} value={cSupplierId} onChange={(e) => setCSupplierId(e.target.value === '' ? '' : Number(e.target.value))}>
                  <option value="">Select supplier…</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                {suppliers.length === 0 && (
                  <p className="mt-1 text-[11px] text-amber-600">No active suppliers yet — add one on the Suppliers page first.</p>
                )}
              </div>
              <div>
                <label className={labelCls}>Deliver to branch</label>
                <select className={inputCls} value={cLocationId} onChange={(e) => setCLocationId(e.target.value === '' ? '' : Number(e.target.value))}>
                  <option value="">Default branch</option>
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Expected date</label>
                <input className={inputCls} type="date" value={cExpectedAt} onChange={(e) => setCExpectedAt(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Notes</label>
                <input className={inputCls} value={cNotes} onChange={(e) => setCNotes(e.target.value)} placeholder="Optional" />
              </div>
            </div>

            <div className="mt-4">
              <span className={labelCls}>Items</span>
              <div className="mt-1 space-y-2">
                {cItems.map((row, idx) => (
                  <div key={idx} className="flex flex-wrap items-end gap-2">
                    <div className="min-w-[220px] flex-1">
                      <select
                        className={inputCls}
                        value={row.variantId}
                        onChange={(e) => {
                          const id = e.target.value === '' ? '' : Number(e.target.value);
                          const opt = variantOptions.find((o) => o.id === id);
                          setCItems((rows) => rows.map((r, i) => (i === idx
                            ? { ...r, variantId: id, unitCost: r.unitCost === '' && opt?.cost != null ? String(opt.cost) : r.unitCost }
                            : r)));
                        }}
                      >
                        <option value="">Select product…</option>
                        {variantOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                    </div>
                    <div className="w-24">
                      <input
                        className={inputCls}
                        type="number"
                        min={1}
                        value={row.quantity}
                        onChange={(e) => setCItems((rows) => rows.map((r, i) => (i === idx ? { ...r, quantity: Number(e.target.value) } : r)))}
                        aria-label="Quantity"
                      />
                    </div>
                    <div className="w-28">
                      <input
                        className={inputCls}
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.unitCost}
                        onChange={(e) => setCItems((rows) => rows.map((r, i) => (i === idx ? { ...r, unitCost: e.target.value } : r)))}
                        placeholder="Unit cost"
                        aria-label="Unit cost"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={cItems.length === 1}
                      onClick={() => setCItems((rows) => rows.filter((_, i) => i !== idx))}
                      className="rounded-lg px-2 py-2 text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setCItems((rows) => [...rows, { variantId: '', quantity: 1, unitCost: '' }])}
                className="mt-2 rounded-lg px-3 py-1.5 text-sm font-medium text-[#2548AB] hover:bg-blue-50"
              >
                + Add line
              </button>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={creating}
                onClick={() => void handleCreate()}
                className="rounded-lg bg-[#2548AB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1e3d8f] disabled:opacity-50"
              >
                {creating ? 'Creating…' : 'Create draft order'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail dialog */}
      {(detailLoading || detail) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
            {detailLoading || !detail ? (
              <div className="flex justify-center py-14"><InlineLoader /></div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-mono text-base font-semibold text-gray-900">{detail.reference}</h2>
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_META[detail.status].cls}`}>
                    {STATUS_META[detail.status].label}
                  </span>
                  <span className="text-xs text-gray-500">
                    {detail.supplier?.name ?? '—'}{detail.location ? ` · ${detail.location.name}` : ' · default branch'}
                    {detail.expected_at ? ` · expected ${formatDate(detail.expected_at)}` : ''}
                  </span>
                </div>
                {detail.notes && <p className="mt-1 text-xs text-gray-500">{detail.notes}</p>}

                <div className="mt-4 overflow-hidden rounded-xl border border-gray-100">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 text-left text-[11px] uppercase tracking-wider text-gray-500">
                        <th className="px-3 py-2 font-medium">Product</th>
                        <th className="px-3 py-2 font-medium">Ordered</th>
                        <th className="px-3 py-2 font-medium">Received</th>
                        <th className="px-3 py-2 font-medium">Unit cost</th>
                        {canReceive && <th className="px-3 py-2 font-medium">Receive now</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {(detail.items ?? []).map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-2">
                            <span className="font-medium text-gray-900" data-no-sentence-case="true">
                              {item.product_name ?? 'Product'}{item.variant_name ? ` · ${item.variant_name}` : ''}
                            </span>
                            <span className="block font-mono text-[11px] text-gray-400">{item.sku ?? ''}</span>
                          </td>
                          <td className="px-3 py-2 text-gray-700">{item.quantity_ordered}</td>
                          <td className="px-3 py-2 text-gray-700">{item.quantity_received}</td>
                          <td className="px-3 py-2 text-gray-700">{item.unit_cost !== null ? formatMoney(item.unit_cost, currency) : '—'}</td>
                          {canReceive && (
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                max={item.quantity_remaining}
                                value={receiveQty[item.id] ?? ''}
                                disabled={item.quantity_remaining === 0}
                                onChange={(e) => setReceiveQty((q) => ({ ...q, [item.id]: e.target.value }))}
                                className="w-24 rounded-lg border border-gray-300 px-2 py-1.5 text-sm disabled:bg-gray-50"
                                aria-label={`Receive quantity for ${item.sku ?? 'item'}`}
                              />
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {detail.total_cost !== null && (
                  <p className="mt-2 text-right text-xs text-gray-500">
                    Order total at cost: {formatMoney(detail.total_cost, currency)}
                  </p>
                )}

                <div className="mt-5 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDetail(null)}
                    className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
                  >
                    Close
                  </button>
                  {canManage && detail.status === 'draft' && (
                    <button
                      type="button"
                      disabled={acting}
                      onClick={() => void handleMarkOrdered()}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                    >
                      Mark as ordered
                    </button>
                  )}
                  {canManage && (detail.status === 'draft' || detail.status === 'ordered') && (
                    <button
                      type="button"
                      disabled={acting}
                      onClick={() => setPendingCancel(true)}
                      className="rounded-lg border border-rose-200 bg-white px-4 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                    >
                      Cancel order
                    </button>
                  )}
                  {canReceive && (
                    <button
                      type="button"
                      disabled={acting}
                      onClick={() => void handleReceive()}
                      className="rounded-lg bg-[#2548AB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1e3d8f] disabled:opacity-50"
                    >
                      {acting ? 'Working…' : 'Receive goods'}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pendingCancel}
        title="Cancel purchase order"
        message={detail ? `Cancel ${detail.reference}? Nothing has been received against it, so no stock changes. This cannot be undone.` : undefined}
        confirmLabel="Cancel order"
        variant="danger"
        isBusy={acting}
        onConfirm={() => void handleCancel()}
        onCancel={() => setPendingCancel(false)}
      />
    </div>
  );
};

export default PurchaseOrdersView;
