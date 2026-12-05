import React, { useMemo, useState } from 'react';
import {
  transferStock,
  type ApiProduct,
  type ApiProductVariant,
} from '../../../../services/inventory';
import { useActiveBranch } from '../../../../components/common/ActiveBranchProvider';
import RequiredMark from '../../../../components/common/RequiredMark';

interface Props {
  product: ApiProduct;
  initialVariant: ApiProductVariant;
  onClose: () => void;
  onSaved: () => void;
  /**
   * Same contract as StockAdjustDialog: callers with no specific
   * variant in mind (the product list's row actions) set this so the
   * merchant must pick the variant explicitly instead of the dialog
   * quietly acting on `variants[0]`.
   */
  requireExplicitVariantChoice?: boolean;
}

/**
 * Move on-hand stock for one variant from one branch to another. The
 * tenant-wide total is unchanged — this just rebalances where the stock
 * physically sits. Quantity is capped at the source branch's on-hand.
 */
export const StockTransferDialog: React.FC<Props> = ({ product, initialVariant, onClose, onSaved, requireExplicitVariantChoice = false }) => {
  const { locations, activeLocationId } = useActiveBranch();

  const allVariants = product.variants;
  const mustPickVariant = requireExplicitVariantChoice && allVariants.length > 1;
  const [variantId, setVariantId] = useState<number | null>(mustPickVariant ? null : initialVariant.id);
  const selectedVariant = variantId == null
    ? undefined
    : (allVariants.find((v) => v.id === variantId) ?? allVariants[0]);

  const branchQty = (v: ApiProductVariant | undefined, locId: number | null): number => {
    if (!v || locId == null) return 0;
    return v.stock_by_location?.find((s) => s.location_id === locId)?.on_hand_quantity ?? 0;
  };

  // Seed from = active branch (or first); to = a different branch.
  const [fromId, setFromId] = useState<number | null>(
    activeLocationId ?? locations[0]?.id ?? null,
  );
  const [toId, setToId] = useState<number | null>(
    locations.find((l) => l.id !== (activeLocationId ?? locations[0]?.id))?.id ?? null,
  );
  const [quantity, setQuantity] = useState<string>('1');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sourceOnHand = useMemo(() => branchQty(selectedVariant, fromId), [selectedVariant, fromId]);
  const qty = Number(quantity);

  const branchName = (id: number | null) => locations.find((l) => l.id === id)?.name ?? '—';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedVariant) { setError('No variant selected'); return; }
    if (fromId == null || toId == null) { setError('Pick both branches'); return; }
    if (fromId === toId) { setError('Source and destination must be different'); return; }
    if (!Number.isInteger(qty) || qty <= 0) { setError('Quantity must be a whole number above zero'); return; }
    if (qty > sourceOnHand) { setError(`Only ${sourceOnHand} in stock at ${branchName(fromId)}`); return; }

    setIsSubmitting(true);
    try {
      await transferStock(selectedVariant.id, {
        from_location_id: fromId,
        to_location_id: toId,
        quantity: qty,
        notes: note.trim() || null,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transfer failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectCls = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Transfer stock</h2>
            <p className="text-xs text-slate-500" data-no-sentence-case="true">{product.name}</p>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>
          )}

          {allVariants.length > 1 && (
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-500">Variant<RequiredMark /></label>
              <select
                value={variantId ?? ''}
                onChange={(e) => setVariantId(e.target.value === '' ? null : Number(e.target.value))}
                className={selectCls}
              >
                {mustPickVariant && <option value="">Select a variant…</option>}
                {allVariants.map((v) => (
                  <option key={v.id} value={v.id}>{v.name || v.sku}{!v.is_active ? ' · inactive' : ''}</option>
                ))}
              </select>
              {mustPickVariant && variantId == null && (
                <p className="mt-1 text-xs text-slate-400">This product has {allVariants.length} variants — pick the one you're moving so the right stock changes.</p>
              )}
            </div>
          )}

          {selectedVariant && (
            <p className="text-sm text-slate-600">
              Moving{' '}
              <span className="font-semibold text-slate-900" data-no-sentence-case="true">{selectedVariant.name || selectedVariant.sku}</span>
              {selectedVariant.name && <span className="font-mono text-xs text-slate-500"> ({selectedVariant.sku})</span>}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-500">From</label>
              <select value={fromId ?? ''} onChange={(e) => setFromId(e.target.value ? Number(e.target.value) : null)} className={selectCls}>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>{loc.name} ({branchQty(selectedVariant, loc.id)})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-500">To</label>
              <select value={toId ?? ''} onChange={(e) => setToId(e.target.value ? Number(e.target.value) : null)} className={selectCls}>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id} disabled={loc.id === fromId}>{loc.name} ({branchQty(selectedVariant, loc.id)})</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-500">Quantity<RequiredMark /></label>
            <input
              type="number"
              min="1"
              max={sourceOnHand || undefined}
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-semibold"
              required
              autoFocus
            />
            <p className="mt-1 text-xs text-slate-500">{sourceOnHand} available at {branchName(fromId)}.</p>
          </div>

          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-500">Note (optional)</label>
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} className={selectCls} placeholder="e.g. Restocking downtown" />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || locations.length < 2 || !selectedVariant}
              className="rounded-lg bg-[#2548AB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1e3d8f] disabled:opacity-50"
            >
              {isSubmitting ? 'Transferring…' : 'Transfer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
