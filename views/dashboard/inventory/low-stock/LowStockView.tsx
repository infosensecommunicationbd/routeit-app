import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import InventoryPageHeader from '../main/components/InventoryPageHeader';
import { canDo, usePermissionsVersion } from '../../layout/permissions';
import {
  buildReorderUpdatePayload,
  createPurchaseOrder,
  fetchLowStockReport,
  fetchSuppliers,
  groupLowStockBySupplier,
  type ApiLowStockItem,
  type ApiSupplier,
} from '../../../../services/purchasing';
import { fetchProduct, updateProduct } from '../../../../services/inventory';
import { useActiveBranch } from '../../../../components/common/ActiveBranchProvider';
import EmptyState from '../../../../components/common/EmptyState';
import InlineLoader from '../../../../components/common/InlineLoader';

interface RowEdit {
  supplier_id: number | '';
  reorder_point: string;
  reorder_quantity: string;
}

/**
 * Low stock & reorder (Phase 3). Every variant at or below its alert
 * level (its reorder point when set, else its low-stock threshold),
 * grouped by preferred supplier, with a one-click draft purchase order
 * per supplier at the suggested quantities. The reorder fields
 * themselves are editable inline — saving sends the product's full
 * variant rows back, because the API treats a product update as a
 * complete round-trip.
 */
const LowStockView: React.FC = () => {
  const navigate = useNavigate();
  const { activeLocationId, activeLocation } = useActiveBranch();
  usePermissionsVersion();
  const canManage = canDo('manageInventory');

  const [items, setItems] = useState<ApiLowStockItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [suppliers, setSuppliers] = useState<ApiSupplier[]>([]);

  const [edits, setEdits] = useState<Record<number, RowEdit>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [poBusySupplier, setPoBusySupplier] = useState<number | null>(null);

  const load = useCallback(() => {
    setIsLoading(true);
    setError(null);
    fetchLowStockReport(activeLocationId)
      .then((report) => {
        setItems(report.items);
        const initial: Record<number, RowEdit> = {};
        for (const item of report.items) {
          initial[item.variant_id] = {
            supplier_id: item.supplier?.id ?? '',
            reorder_point: item.reorder_point !== null ? String(item.reorder_point) : '',
            reorder_quantity: item.reorder_quantity !== null ? String(item.reorder_quantity) : '',
          };
        }
        setEdits(initial);
      })
      .catch((err: unknown) => {
        setItems([]);
        setError(err instanceof Error ? err.message : 'Failed to load the low-stock report');
      })
      .finally(() => setIsLoading(false));
  }, [activeLocationId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    fetchSuppliers().then(({ suppliers }) => setSuppliers(suppliers.filter((s) => s.is_active))).catch(() => setSuppliers([]));
  }, []);

  const groups = useMemo(() => groupLowStockBySupplier(items), [items]);

  const handleSaveRow = async (item: ApiLowStockItem) => {
    const edit = edits[item.variant_id];
    if (!edit) return;
    setSavingId(item.variant_id);
    setError(null);
    try {
      const { product } = await fetchProduct(item.product_id);
      const payload = buildReorderUpdatePayload(product, item.variant_id, {
        supplier_id: edit.supplier_id === '' ? null : Number(edit.supplier_id),
        reorder_point: edit.reorder_point.trim() === '' ? null : Number(edit.reorder_point),
        reorder_quantity: edit.reorder_quantity.trim() === '' ? null : Number(edit.reorder_quantity),
      });
      await updateProduct(item.product_id, payload);
      setFeedback(`Reorder settings saved for ${item.sku}.`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save reorder settings');
    } finally {
      setSavingId(null);
    }
  };

  const handleCreatePo = async (supplier: { id: number; name: string }, groupItems: ApiLowStockItem[]) => {
    setPoBusySupplier(supplier.id);
    setError(null);
    try {
      const { purchase_order } = await createPurchaseOrder({
        supplier_id: supplier.id,
        location_id: activeLocationId,
        items: groupItems.map((i) => ({
          product_variant_id: i.variant_id,
          quantity: i.suggested_quantity,
          unit_cost: i.cost,
        })),
      });
      setFeedback(`Draft ${purchase_order.reference} created for ${supplier.name} with ${groupItems.length} line${groupItems.length === 1 ? '' : 's'}.`);
      navigate('/dashboard/inventory/purchase-orders');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create purchase order');
    } finally {
      setPoBusySupplier(null);
    }
  };

  const setEdit = (variantId: number, patch: Partial<RowEdit>) =>
    setEdits((prev) => ({ ...prev, [variantId]: { ...prev[variantId], ...patch } }));

  return (
    <div className="dashboard-page min-h-screen">
      <InventoryPageHeader
        title="Low stock and reorder"
        description={(
          <>
            Products at or below their alert level
            {activeLocation ? <> at <span className="font-medium text-gray-700">{activeLocation.name}</span></> : ' across all branches'}.
            {' '}<span>Set a reorder point and quantity per product, then raise a draft order per supplier.</span>
          </>
        )}
      />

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

      {isLoading ? (
        <div className="flex justify-center rounded-xl border border-gray-100 bg-white py-14 shadow-sm"><InlineLoader /></div>
      ) : items.length === 0 ? (
        <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
          <EmptyState
            message="Nothing is running low."
            hint="Products appear here when their stock reaches the reorder point (or low-stock threshold) you set for them."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <section key={group.supplier?.id ?? 'none'} className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
              <header className="flex flex-wrap items-center gap-3 border-b border-gray-50 px-4 py-3">
                <h2 className="flex-1 text-sm font-semibold text-gray-900" data-no-sentence-case="true">
                  {group.supplier ? group.supplier.name : 'No preferred supplier'}
                </h2>
                <span className="text-xs text-gray-500">{group.items.length} product{group.items.length === 1 ? '' : 's'} low</span>
                {canManage && group.supplier && (
                  <button
                    type="button"
                    disabled={poBusySupplier === group.supplier.id}
                    onClick={() => void handleCreatePo(group.supplier!, group.items)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[11px] font-medium text-white shadow-sm transition-all hover:bg-[#1e3d8f] disabled:opacity-50"
                  >
                    {poBusySupplier === group.supplier.id ? 'Creating…' : 'Create draft order'}
                  </button>
                )}
              </header>
              <ul className="divide-y divide-gray-50">
                {group.items.map((item) => {
                  const edit = edits[item.variant_id];
                  return (
                    <li key={item.variant_id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                      <div className="min-w-[200px] flex-1">
                        <p className="text-sm font-medium text-gray-900" data-no-sentence-case="true">
                          {item.product_name}
                          {item.variant_name ? <span className="text-gray-500"> · {item.variant_name}</span> : null}
                        </p>
                        <p className="font-mono text-[11px] text-gray-400">{item.sku}</p>
                      </div>
                      <div className="text-right">
                        <p className={`text-sm font-semibold ${item.on_hand === 0 ? 'text-rose-700' : 'text-amber-700'}`}>
                          {item.on_hand} on hand
                        </p>
                        <p className="text-[11px] text-gray-400">alert at {item.alert_level} · order {item.suggested_quantity}</p>
                      </div>
                      <div className="flex flex-wrap items-end gap-2">
                        <div>
                          <label className="block text-[10px] font-medium uppercase tracking-wider text-gray-400">Supplier</label>
                          <select
                            disabled={!canManage}
                            value={edit?.supplier_id ?? ''}
                            onChange={(e) => setEdit(item.variant_id, { supplier_id: e.target.value === '' ? '' : Number(e.target.value) })}
                            className="mt-0.5 rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
                          >
                            <option value="">None</option>
                            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium uppercase tracking-wider text-gray-400">Reorder at</label>
                          <input
                            disabled={!canManage}
                            type="number"
                            min={0}
                            value={edit?.reorder_point ?? ''}
                            onChange={(e) => setEdit(item.variant_id, { reorder_point: e.target.value })}
                            placeholder={String(item.low_stock_threshold)}
                            className="mt-0.5 w-20 rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium uppercase tracking-wider text-gray-400">Order qty</label>
                          <input
                            disabled={!canManage}
                            type="number"
                            min={0}
                            value={edit?.reorder_quantity ?? ''}
                            onChange={(e) => setEdit(item.variant_id, { reorder_quantity: e.target.value })}
                            placeholder={String(item.suggested_quantity)}
                            className="mt-0.5 w-20 rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
                          />
                        </div>
                        {canManage && (
                        <button
                          type="button"
                          disabled={savingId === item.variant_id}
                          onClick={() => void handleSaveRow(item)}
                          className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                        >
                          {savingId === item.variant_id ? 'Saving…' : 'Save'}
                        </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};

export default LowStockView;
