import React, { useEffect, useState } from 'react';
import {
  adjustStock,
  fetchVariantMovements,
  type ApiProduct,
  type ApiProductVariant,
  type ApiStockMovement,
  type InventoryPagination,
} from '../../../../services/inventory';
import { buildReversalPayload, canReverseMovement } from './reversal';
import { useActiveBranch } from '../../../../components/common/ActiveBranchProvider';
import InlineLoader from '../../../../components/common/InlineLoader';
import { canDo, usePermissionsVersion } from '../../layout/permissions';
import EmptyState from '../../../../components/common/EmptyState';
import { formatMerchantDateTime, parseServerDate } from '../../../../utils/date';

interface Props {
  product: ApiProduct;
  initialVariant: ApiProductVariant;
  onClose: () => void;
  /**
   * Callers with no specific variant in mind (the product list's row
   * actions) set this so the merchant picks the variant explicitly
   * instead of the drawer opening on `variants[0]`'s history.
   */
  requireExplicitVariantChoice?: boolean;
  /** Fired after a movement is reversed, so the caller can refresh
   *  its stock figures (the list behind the drawer is now stale). */
  onReversed?: () => void;
}

const TYPE_LABELS: Record<ApiStockMovement['type'], { label: string; tone: 'emerald' | 'amber' | 'rose' | 'slate' | 'blue' }> = {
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

export const StockMovementsDrawer: React.FC<Props> = ({ product, initialVariant, onClose, requireExplicitVariantChoice = false, onReversed }) => {
  const { activeLocationId } = useActiveBranch();
  usePermissionsVersion();
  const canAdjust = canDo('adjustStock');
  const branchQty = (v: ApiProductVariant) =>
    activeLocationId == null
      ? v.on_hand_quantity
      : (v.stock_by_location?.find(s => s.location_id === activeLocationId)?.on_hand_quantity ?? 0);
  const mustPickVariant = requireExplicitVariantChoice && product.variants.length > 1;
  const [variantId, setVariantId] = useState<number | null>(mustPickVariant ? null : initialVariant.id);
  const [movements, setMovements] = useState<ApiStockMovement[]>([]);
  const [pagination, setPagination] = useState<InventoryPagination | null>(null);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Movement reversal (undo) state.
  const [confirmingReverseId, setConfirmingReverseId] = useState<number | null>(null);
  const [reversingId, setReversingId] = useState<number | null>(null);
  const [reverseError, setReverseError] = useState<string | null>(null);
  const [reversedNote, setReversedNote] = useState<string | null>(null);

  const variant = variantId == null
    ? undefined
    : (product.variants.find(v => v.id === variantId) ?? initialVariant);

  const handleReverse = async (m: ApiStockMovement) => {
    if (variantId == null) return;
    setReversingId(m.id);
    setReverseError(null);
    try {
      await adjustStock(variantId, buildReversalPayload(m));
      setConfirmingReverseId(null);
      setReversedNote(`Movement #${m.id} reversed — a counter-movement was added to the history.`);
      setReloadKey(k => k + 1);
      onReversed?.();
    } catch (err) {
      setReverseError(err instanceof Error ? err.message : 'Could not reverse that movement');
    } finally {
      setReversingId(null);
    }
  };

  useEffect(() => {
    if (variantId == null) {
      setMovements([]);
      setPagination(null);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    fetchVariantMovements(variantId, { page, per_page: 25 })
      .then(({ movements, pagination }) => {
        if (cancelled) return;
        setMovements(movements);
        setPagination(pagination);
      })
      .catch(err => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load movements');
      })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [variantId, page, reloadKey]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
      <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Stock history</h2>
            <p className="text-xs text-slate-500" data-no-sentence-case="true">{product.name}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {product.variants.length > 1 && (
          <div className="border-b border-slate-200 px-6 py-3">
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-500">Variant</label>
            <select
              value={variantId ?? ''}
              onChange={e => { setVariantId(e.target.value === '' ? null : Number(e.target.value)); setPage(1); }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {mustPickVariant && <option value="">Select a variant…</option>}
              {product.variants.map(v => (
                <option key={v.id} value={v.id}>
                  {v.name || v.sku} (in stock: {branchQty(v)})
                </option>
              ))}
            </select>
          </div>
        )}

        {variant ? (
          <div className="border-b border-slate-200 bg-slate-50 px-6 py-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">SKU</span>
              <span className="font-mono text-slate-800">{variant.sku}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-slate-500">Currently in stock</span>
              <span className="font-semibold text-slate-900">{branchQty(variant)}</span>
            </div>
          </div>
        ) : (
          <div className="border-b border-slate-200 bg-slate-50 px-6 py-3 text-sm text-slate-500">
            Pick a variant above to see its stock history.
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>
          )}
          {reverseError && (
            <div className="mt-2 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              <span>{reverseError}</span>
              <button className="underline" onClick={() => setReverseError(null)}>Dismiss</button>
            </div>
          )}
          {reversedNote && (
            <div className="mt-2 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              <span>{reversedNote}</span>
              <button className="underline" onClick={() => setReversedNote(null)}>Dismiss</button>
            </div>
          )}
          {isLoading && <InlineLoader />}
          {!isLoading && movements.length === 0 && (
            <EmptyState message="No movements yet for this variant." />
          )}
          {!isLoading && movements.length > 0 && (
            <ul className="space-y-2">
              {movements.map(m => {
                const cfg = TYPE_LABELS[m.type];
                const dateStr = formatMerchantDateTime(parseServerDate(m.created_at));
                return (
                  <li key={m.id} className="rounded-lg border border-slate-200 bg-white p-3">
                    <div className="flex items-center justify-between">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${TONE_CLASSES[cfg.tone]}`}>
                        {cfg.label}
                      </span>
                      <span className={`text-sm font-semibold ${m.quantity_delta > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {m.quantity_delta > 0 ? '+' : ''}{m.quantity_delta}
                      </span>
                    </div>
                    <div className="mt-1 flex justify-between text-xs text-slate-500">
                      <span>{dateStr}{m.location_name ? ` · ${m.location_name}` : ''}</span>
                      <span>Balance after: <span className="font-medium text-slate-700">{m.balance_after}</span></span>
                    </div>
                    {(m.reason || m.actor) && (
                      <div className="mt-2 text-xs text-slate-600">
                        {m.actor && <span>{m.actor.name}</span>}
                        {m.actor && m.reason && <span> · </span>}
                        {m.reason && <span data-no-sentence-case="true">{m.reason}</span>}
                      </div>
                    )}
                    {m.notes && (
                      <p className="mt-1 text-xs text-slate-500" data-no-sentence-case="true">{m.notes}</p>
                    )}
                    {canAdjust && canReverseMovement(m) && (
                      confirmingReverseId === m.id ? (
                        <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                          <p className="text-xs text-amber-800">
                            Reverse this movement? A counter-movement of{' '}
                            <span className="font-semibold">{-m.quantity_delta > 0 ? `+${-m.quantity_delta}` : -m.quantity_delta}</span>{' '}
                            will be added{m.location_name ? ` at ${m.location_name}` : ''}. The original entry stays — the pair tells the story.
                          </p>
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              disabled={reversingId === m.id}
                              onClick={() => void handleReverse(m)}
                              className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              {reversingId === m.id ? 'Reversing…' : 'Confirm reverse'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingReverseId(null)}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              Keep it
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => { setConfirmingReverseId(m.id); setReverseError(null); setReversedNote(null); }}
                          className="mt-2 text-xs font-medium text-slate-500 underline decoration-dotted underline-offset-2 hover:text-slate-700"
                          title="Journal the opposite movement to undo this one"
                        >
                          Reverse this movement
                        </button>
                      )
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {pagination && pagination.last_page > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 text-xs">
            <span className="text-slate-500">
              Page {pagination.current_page} of {pagination.last_page} · {pagination.total} movements
            </span>
            <div className="flex gap-2">
              <button
                disabled={pagination.current_page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="rounded-md border border-slate-300 px-2 py-1 disabled:opacity-50"
              >
                Prev
              </button>
              <button
                disabled={pagination.current_page >= pagination.last_page}
                onClick={() => setPage(p => p + 1)}
                className="rounded-md border border-slate-300 px-2 py-1 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
