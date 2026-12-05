import React, { useEffect, useRef, useState } from 'react';
import BulkBar from '../../../../../components/common/BulkBar';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import type { ApiProduct, ApiProductCategory } from '../../../../../services/inventory';

interface Props {
  selectedProducts: ApiProduct[];
  trashView: boolean;
  categories: ApiProductCategory[];
  isBusy: boolean;
  onSetActive: (products: ApiProduct[], active: boolean) => Promise<boolean>;
  onChangeCategory: (products: ApiProduct[], categoryId: number | null) => Promise<boolean>;
  onAdjustPrice: (products: ApiProduct[], mode: 'percent' | 'fixed', value: number) => Promise<boolean>;
  onArchive: (products: ApiProduct[]) => Promise<boolean>;
  onRestore: (products: ApiProduct[]) => Promise<boolean>;
  onClearSelection: () => void;
}

/** Bulk actions that route through the shared confirm before firing —
 *  archive, restore, and both directions of the active toggle. */
type PendingBulkAction =
  | { kind: 'archive' }
  | { kind: 'restore' }
  | { kind: 'set-active'; active: boolean }
  | { kind: 'adjust-price'; mode: 'percent' | 'fixed'; value: number };

/**
 * Bulk actions for checked inventory rows: set active/inactive, change
 * category, archive — or restore in the trash view. Every status-changing
 * action confirms via the shared ConfirmDialog first (only "Change category"
 * fires directly). Each handler resolves `true` on full success, after which
 * the dialog closes and the selection clears.
 */
export const InventoryBulkBar: React.FC<Props> = ({
  selectedProducts,
  trashView,
  categories,
  isBusy,
  onSetActive,
  onChangeCategory,
  onAdjustPrice,
  onArchive,
  onRestore,
  onClearSelection,
}) => {
  const [pendingBulk, setPendingBulk] = useState<PendingBulkAction | null>(null);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const categoryMenuRef = useRef<HTMLDivElement>(null);
  const [priceMenuOpen, setPriceMenuOpen] = useState(false);
  const priceMenuRef = useRef<HTMLDivElement>(null);
  const [priceMode, setPriceMode] = useState<'percent' | 'fixed'>('percent');
  const [priceValue, setPriceValue] = useState('');

  useEffect(() => {
    if (!categoryMenuOpen && !priceMenuOpen) return;
    const handler = (e: MouseEvent) => {
      if (categoryMenuRef.current && !categoryMenuRef.current.contains(e.target as Node)) {
        setCategoryMenuOpen(false);
      }
      if (priceMenuRef.current && !priceMenuRef.current.contains(e.target as Node)) {
        setPriceMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [categoryMenuOpen, priceMenuOpen]);

  const count = selectedProducts.length;

  const finish = (ok: boolean) => { if (ok) onClearSelection(); };

  const handleChangeCategory = async (categoryId: number | null) => {
    const ok = await onChangeCategory(selectedProducts, categoryId);
    setCategoryMenuOpen(false);
    finish(ok);
  };

  // Copy + runner for whichever bulk action is queued behind the confirm.
  // Archive + set-inactive are the destructive directions (danger); restore
  // + set-active use primary. On success the dialog closes and the selection
  // clears; on partial failure it stays open so the merchant can retry.
  const plural = count !== 1 ? 's' : '';
  const bulkCopy = (() => {
    if (!pendingBulk) return null;
    switch (pendingBulk.kind) {
      case 'archive':
        return {
          title: `Archive ${count} product${plural}?`,
          message: 'Archived products move to the trash and stop showing in the catalog. You can restore them anytime.',
          confirmLabel: 'Archive',
          variant: 'danger' as const,
          run: () => onArchive(selectedProducts),
        };
      case 'restore':
        return {
          title: `Restore ${count} product${plural}?`,
          message: 'The selected products move out of the trash and back to your catalog.',
          confirmLabel: 'Restore',
          variant: 'primary' as const,
          run: () => onRestore(selectedProducts),
        };
      case 'set-active':
        return pendingBulk.active
          ? {
              title: `Set ${count} product${plural} active?`,
              message: 'The selected products show in the catalog again and customers can order them.',
              confirmLabel: 'Set active',
              variant: 'primary' as const,
              run: () => onSetActive(selectedProducts, true),
            }
          : {
              title: `Set ${count} product${plural} inactive?`,
              message: "Customers can't order inactive products — they stay hidden from the catalog until set active again.",
              confirmLabel: 'Set inactive',
              variant: 'danger' as const,
              run: () => onSetActive(selectedProducts, false),
            };
      case 'adjust-price': {
        const change = pendingBulk.mode === 'percent'
          ? `${pendingBulk.value > 0 ? '+' : ''}${pendingBulk.value}%`
          : `${pendingBulk.value > 0 ? '+' : ''}${pendingBulk.value} per unit`;
        return {
          title: `Adjust prices on ${count} product${plural}?`,
          message: `Every variant price of the selected products changes by ${change}. Prices never go below zero.`,
          confirmLabel: 'Adjust prices',
          variant: 'primary' as const,
          run: () => onAdjustPrice(selectedProducts, pendingBulk.mode, pendingBulk.value),
        };
      }
    }
  })();

  return (
    <>
      <BulkBar
        count={count}
        noun="product"
        busy={isBusy}
        onClear={onClearSelection}
        actions={trashView ? [
          { label: 'Restore', onClick: () => setPendingBulk({ kind: 'restore' }) },
        ] : [
          { label: 'Set active', onClick: () => setPendingBulk({ kind: 'set-active', active: true }) },
          { label: 'Set inactive', onClick: () => setPendingBulk({ kind: 'set-active', active: false }) },
          { label: 'Archive', variant: 'danger', onClick: () => setPendingBulk({ kind: 'archive' }) },
        ]}
      >
        {!trashView && (
          <div className="relative" ref={categoryMenuRef}>
            <button
              onClick={() => setCategoryMenuOpen((v) => !v)}
              disabled={isBusy}
              className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
            >
              Change category
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
            </button>
            {categoryMenuOpen && (
              <div className="absolute top-full left-0 mt-1 w-48 max-h-64 overflow-y-auto bg-white rounded-lg shadow-2xl border border-gray-100 z-50">
                <button
                  onClick={() => void handleChangeCategory(null)}
                  disabled={isBusy}
                  className="w-full px-3 py-2 text-[11px] text-left text-gray-500 italic hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  Uncategorized
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => void handleChangeCategory(cat.id)}
                    disabled={isBusy}
                    className="w-full px-3 py-2 text-[11px] text-left text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {!trashView && (
          <div className="relative" ref={priceMenuRef}>
            <button
              onClick={() => setPriceMenuOpen((v) => !v)}
              disabled={isBusy}
              className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
            >
              Adjust price
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
            </button>
            {priceMenuOpen && (
              <div className="absolute top-full left-0 mt-1 w-56 bg-white rounded-lg shadow-2xl border border-gray-100 z-50 p-3">
                <label className="block text-[11px] font-medium text-gray-500">Change prices by</label>
                <div className="mt-1.5 flex gap-1.5">
                  <select
                    value={priceMode}
                    onChange={(e) => setPriceMode(e.target.value as 'percent' | 'fixed')}
                    className="rounded-md border border-gray-300 px-1.5 py-1.5 text-[12px] text-gray-700"
                  >
                    <option value="percent">Percent %</option>
                    <option value="fixed">Fixed amount</option>
                  </select>
                  <input
                    type="number"
                    step="any"
                    value={priceValue}
                    onChange={(e) => setPriceValue(e.target.value)}
                    placeholder={priceMode === 'percent' ? 'e.g. 10 or -5' : 'e.g. 2.50 or -1'}
                    className="w-full min-w-0 rounded-md border border-gray-300 px-2 py-1.5 text-[12px] text-gray-800"
                  />
                </div>
                <button
                  disabled={isBusy || priceValue.trim() === '' || !Number.isFinite(Number(priceValue)) || Number(priceValue) === 0}
                  onClick={() => {
                    setPriceMenuOpen(false);
                    setPendingBulk({ kind: 'adjust-price', mode: priceMode, value: Number(priceValue) });
                  }}
                  className="mt-2.5 w-full rounded-md bg-[#2548AB] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#1e3d8f] disabled:opacity-50"
                >
                  Review change
                </button>
                <p className="mt-1.5 text-[10px] leading-snug text-gray-400">Applies to every variant of the selected products. Negative values lower prices.</p>
              </div>
            )}
          </div>
        )}
      </BulkBar>

      <ConfirmDialog
        open={pendingBulk !== null}
        variant={bulkCopy?.variant}
        title={bulkCopy?.title ?? ''}
        message={bulkCopy?.message}
        confirmLabel={bulkCopy?.confirmLabel}
        isBusy={isBusy}
        onConfirm={() => {
          if (!bulkCopy) return;
          void bulkCopy.run().then((ok) => {
            if (ok) { setPendingBulk(null); onClearSelection(); }
          });
        }}
        onCancel={() => setPendingBulk(null)}
      />
    </>
  );
};
