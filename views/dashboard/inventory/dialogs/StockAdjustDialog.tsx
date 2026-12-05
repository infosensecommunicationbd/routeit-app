import React, { useState } from 'react';
import {
  ADJUST_REASON_OPTIONS,
  adjustReasonOption,
  adjustStock,
  setVariantLocationThreshold,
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
   * When the caller has no specific variant in mind (the product list's
   * row actions — they historically passed `variants[0]` and the dialog
   * quietly acted on it), require the merchant to pick the variant
   * explicitly before anything can be submitted. Callers that DO name a
   * variant (scan mode's per-variant buttons) leave this off and the
   * variant arrives preselected as before.
   */
  requireExplicitVariantChoice?: boolean;
}

/**
 * Simple "set the new on-hand" dialog.
 *
 * The merchant mostly wants to fix the number, so we compute the
 * signed delta from (new - current) — but they now also pick WHY from
 * a short reason list (count correction, stock received, customer
 * return, damaged, shrinkage). The pick maps to the journal's movement
 * type + reason, so the History panel's audit trail can tell breakage
 * from a count fix instead of everything reading as a generic
 * "Adjusted" with only a free-text note.
 *
 * Branch handling: stock is per-branch, so an adjustment always needs a
 * concrete branch. The dashboard defaults to the all-branches view, so
 * rather than dead-end the merchant ("pick a branch elsewhere"), the
 * dialog carries its OWN branch picker (shown only when there are 2+
 * branches) pre-selected to the active branch → the default branch →
 * the first branch. The form is therefore always immediately usable.
 *
 * If we ever need to distinguish movement types again (POS, supplier
 * receipts, customer returns) those flows can call
 * `adjustStock(..., { type: 'received' | 'sold' | ... })` from their
 * own surfaces — the API still accepts the full set.
 */
export const StockAdjustDialog: React.FC<Props> = ({ product, initialVariant, onClose, onSaved, requireExplicitVariantChoice = false }) => {
  const { activeLocationId, activeLocation, locations } = useActiveBranch();

  // On-hand and threshold are scoped to a branch. `locId == null` means
  // the tenant-wide aggregate / default-branch fallback (single-branch or
  // no-branch tenants) — that path is unchanged.
  const qtyAt = (v: ApiProductVariant | undefined, locId: number | null): number => {
    if (!v) return 0;
    if (locId == null) return v.on_hand_quantity;
    return v.stock_by_location?.find((s) => s.location_id === locId)?.on_hand_quantity ?? 0;
  };
  const thresholdAt = (v: ApiProductVariant | undefined, locId: number | null): number | null => {
    if (!v || locId == null) return null;
    return v.stock_by_location?.find((s) => s.location_id === locId)?.low_stock_threshold ?? null;
  };

  // The branch this adjustment targets. Pre-select something concrete so
  // the form is never a dead end: active branch → default branch → first.
  const defaultLocationId =
    activeLocationId ?? locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null;
  const [locationId, setLocationId] = useState<number | null>(defaultLocationId);
  const selectedLocation = locations.find((l) => l.id === locationId) ?? null;

  const allVariants = product.variants;
  // Multi-variant + no caller-named variant → start with NOTHING picked.
  // Defaulting to variants[0] here is how stock got adjusted on the
  // wrong variant: the row action's target was invisible to the
  // merchant. Single-variant products keep the old one-click flow.
  const mustPickVariant = requireExplicitVariantChoice && allVariants.length > 1;
  const [variantId, setVariantId] = useState<number | null>(mustPickVariant ? null : initialVariant.id);
  const selectedVariant = variantId == null
    ? undefined
    : (allVariants.find(v => v.id === variantId) ?? allVariants[0]);

  // Pre-fill with the current on-hand so the merchant can type the delta
  // against a real starting number. Re-derived when they switch variant
  // or branch below. Empty until a variant is picked in must-pick mode.
  const [newQuantity, setNewQuantity] = useState<string>(
    mustPickVariant ? '' : String(qtyAt(selectedVariant, defaultLocationId)),
  );
  // Per-branch low-stock alert. '' = inherit the variant's global level.
  const [threshold, setThreshold] = useState<string>(() => {
    const t = thresholdAt(selectedVariant, defaultLocationId);
    return t == null ? '' : String(t);
  });
  const [reasonKey, setReasonKey] = useState('count-correction');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const currentQty = qtyAt(selectedVariant, locationId);
  // Threshold editing only makes sense scoped to one branch.
  const canEditThreshold = locationId != null;
  const storedThreshold = thresholdAt(selectedVariant, locationId);

  // Re-seed the quantity + threshold inputs for a (variant, branch) pair so
  // the merchant never applies a number meant for a different scope.
  const reseedInputs = (v: ApiProductVariant | undefined, locId: number | null) => {
    setNewQuantity(v ? String(qtyAt(v, locId)) : '');
    const t = thresholdAt(v, locId);
    setThreshold(t == null ? '' : String(t));
  };

  const handleVariantChange = (id: number | null) => {
    setVariantId(id);
    reseedInputs(id == null ? undefined : allVariants.find(av => av.id === id), locationId);
  };

  const handleBranchChange = (id: number | null) => {
    setLocationId(id);
    reseedInputs(selectedVariant, id);
  };

  const targetQty = Number(newQuantity);
  const delta = selectedVariant ? targetQty - currentQty : 0;

  // Normalize the threshold input to either a non-negative int or null
  // (inherit). Detect whether it differs from what's stored.
  const parsedThreshold: number | null = threshold.trim() === '' ? null : Math.max(0, Math.trunc(Number(threshold)));
  const thresholdChanged = canEditThreshold
    && Number.isFinite(parsedThreshold ?? 0)
    && parsedThreshold !== storedThreshold;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedVariant) { setError('No variant selected'); return; }
    if (!Number.isFinite(targetQty) || targetQty < 0 || !Number.isInteger(targetQty)) {
      setError('Quantity must be a whole number, zero or greater');
      return;
    }
    if (delta === 0 && !thresholdChanged) {
      setError('Nothing changed');
      return;
    }

    setIsSubmitting(true);
    try {
      if (delta !== 0) {
        const reasonOption = adjustReasonOption(reasonKey);
        await adjustStock(selectedVariant.id, {
          delta,
          type: reasonOption.type,
          reason: reasonOption.reason,
          notes: note.trim() || null,
          location_id: locationId,
        });
      }
      if (thresholdChanged && locationId != null) {
        await setVariantLocationThreshold(selectedVariant.id, {
          location_id: locationId,
          low_stock_threshold: parsedThreshold,
        });
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Adjustment failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Update stock</h2>
            <p className="text-xs text-slate-500">
              <span data-no-sentence-case="true">{product.name}</span>
              <span className="text-slate-400"> · {selectedLocation ? selectedLocation.name : 'Default branch'}</span>
            </p>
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

          {/* Branch banner — an adjustment always lands on ONE branch,
              and picking the wrong one is the easiest silent mistake in
              a multi-branch shop. Say it in big type, and warn when the
              dialog's branch isn't the one the dashboard is showing. */}
          <div className={`rounded-lg border px-3 py-2.5 ${locationId != null && activeLocationId != null && locationId !== activeLocationId ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-slate-50'}`}>
            <p className="text-sm text-slate-700">
              Adjusting stock at{' '}
              <span className="font-semibold text-slate-900">{selectedLocation ? selectedLocation.name : 'the default branch'}</span>
              {selectedVariant && (
                <>
                  {' '}for <span className="font-semibold text-slate-900" data-no-sentence-case="true">{selectedVariant.name || selectedVariant.sku}</span>
                  {selectedVariant.name && <span className="font-mono text-xs text-slate-500"> ({selectedVariant.sku})</span>}
                </>
              )}
            </p>
            {locationId != null && activeLocationId != null && locationId !== activeLocationId && (
              <p className="mt-0.5 text-xs text-amber-700">
                Heads up: the dashboard is currently showing {activeLocation?.name ?? 'another branch'}. The numbers below follow the branch picked here.
              </p>
            )}
          </div>

          {locations.length > 1 && (
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-500">Branch<RequiredMark /></label>
              <select
                value={locationId ?? ''}
                onChange={e => handleBranchChange(e.target.value === '' ? null : Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {locations.map(l => (
                  <option key={l.id} value={l.id}>{l.name}{l.is_default ? ' · default' : ''}</option>
                ))}
              </select>
            </div>
          )}

          {allVariants.length > 1 && (
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-500">Variant<RequiredMark /></label>
              <select
                value={variantId ?? ''}
                onChange={e => handleVariantChange(e.target.value === '' ? null : Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {mustPickVariant && <option value="">Select a variant…</option>}
                {allVariants.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.name || v.sku} (in stock: {qtyAt(v, locationId)}){!v.is_active ? ' · inactive' : ''}
                  </option>
                ))}
              </select>
              {mustPickVariant && variantId == null && (
                <p className="mt-1 text-xs text-slate-400">This product has {allVariants.length} variants — pick the one you're adjusting so the right stock changes.</p>
              )}
            </div>
          )}

          {selectedVariant && (
            <div className="rounded-lg bg-slate-50 p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">SKU</span>
                <span className="font-mono text-slate-800">{selectedVariant.sku}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-slate-500">Currently in stock{selectedLocation ? ` at ${selectedLocation.name}` : ''}</span>
                <span className="font-semibold text-slate-900">{currentQty}</span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-500">New quantity<RequiredMark /></label>
            <input
              type="number"
              min="0"
              step="1"
              value={newQuantity}
              onChange={e => setNewQuantity(e.target.value)}
              disabled={!selectedVariant}
              placeholder={mustPickVariant && !selectedVariant ? 'Pick a variant first' : undefined}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-semibold disabled:bg-slate-50"
              required
              autoFocus={!mustPickVariant}
            />
            {selectedVariant && Number.isFinite(targetQty) && delta !== 0 && (
              <p className={`mt-1 text-xs ${delta > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                {delta > 0 ? `Adding ${delta}` : `Removing ${Math.abs(delta)}`}
                {' '}({currentQty} → {targetQty})
              </p>
            )}
          </div>

          {canEditThreshold && (
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-500">
                Low-stock alert at {selectedLocation?.name ?? 'this branch'}
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={threshold}
                onChange={e => setThreshold(e.target.value)}
                placeholder={`Inherit (${selectedVariant?.low_stock_threshold ?? 0})`}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-slate-400">Leave blank to inherit the variant's level ({selectedVariant?.low_stock_threshold ?? 0}).</p>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-500">Reason</label>
            <select
              value={reasonKey}
              onChange={e => setReasonKey(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {ADJUST_REASON_OPTIONS.map(o => (
                <option key={o.key} value={o.key}>{o.label}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-400">Saved to the stock history with this change, so it can be audited later.</p>
          </div>

          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-500">Note (optional)</label>
            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              rows={2}
              placeholder="e.g. Restock from supplier, breakage, count correction…"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !selectedVariant || (delta === 0 && !thresholdChanged)}
              className="rounded-lg bg-[#2548AB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1e3d8f] disabled:opacity-50"
            >
              {isSubmitting ? 'Saving…' : 'Update stock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
