import React from 'react';
import { resolveImageUrl } from '../../../services/inventory';
import { formatMoney } from '../../../utils/money';

interface CatalogItemRowProps {
  /** Display name (product + optional variant suffix). */
  name: string;
  /** Catalog SKU — rendered mono before the unit price when present. */
  sku?: string | null;
  /** Per-unit price (client-side preview; the backend re-derives the
   *  authoritative price from the variant). */
  price: number;
  quantity: number;
  /** Product/variant image URL. Passed through `resolveImageUrl` so a
   *  storage-relative path resolves to a full URL (the missing resolve step
   *  was why the customer thumbnail rendered broken). */
  image?: string | null;
  /** On-hand stock. When set, the stepper can't go above it (orders can't
   *  oversell — the API refuses), and a line already over it shows a blocking
   *  warning. Undefined on surfaces without stock data. */
  onHandQuantity?: number | null;
  /** ISO 4217 currency for price formatting. */
  currency: string;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
}

/**
 * Read-only catalog line used by both create-order wizards (merchant Items step
 * + customer Delivery-order items step). One shared component keeps the two
 * pixel-identical: thumbnail, name + SKU · unit price, a quantity stepper, the
 * line total, and an ✕ remove button — plus an over-stock warning when a
 * quantity exceeds the on-hand count.
 */
export const CatalogItemRow: React.FC<CatalogItemRowProps> = ({
  name,
  sku,
  price,
  quantity,
  image,
  onHandQuantity,
  currency,
  onQuantityChange,
  onRemove,
}) => {
  const fmt = (n: number) => formatMoney(n, currency);
  const thumb = resolveImageUrl(image ?? undefined) ?? image ?? undefined;
  const hasStock = typeof onHandQuantity === 'number';
  const overStock = hasStock && quantity > onHandQuantity;
  const atMax = hasStock && quantity >= onHandQuantity;
  // Clamp to [1, stock]; with no stock data only the floor applies.
  const clamp = (q: number) => Math.max(1, hasStock ? Math.min(q, Math.max(1, onHandQuantity)) : q);
  return (
    <div className={`rounded-xl border bg-gray-50/60 p-2.5 dark:bg-slate-900/40 ${overStock ? 'border-red-300 dark:border-red-500/50' : 'border-gray-100 dark:border-slate-700'}`}>
      <div className="flex items-center gap-3">
        {thumb ? (
          <img src={thumb} alt={name} className="h-11 w-11 shrink-0 rounded-lg object-cover" />
        ) : (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-slate-800">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-gray-900 dark:text-slate-100">{name}</p>
          <p className="truncate text-[11px] text-gray-500 dark:text-slate-400">
            {sku && <span className="font-mono">{sku}</span>}{sku && ' · '}{fmt(price)} each
          </p>
        </div>
        <div className="flex shrink-0 items-center rounded-lg border border-gray-200 dark:border-slate-600">
          <button type="button" onClick={() => onQuantityChange(Math.max(1, quantity - 1))} className="flex h-8 w-8 items-center justify-center text-gray-500 hover:text-gray-800 dark:text-slate-400 dark:hover:text-slate-100" aria-label="Decrease quantity">
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" /></svg>
          </button>
          <input type="number" min={1} value={quantity} max={hasStock ? Math.max(1, onHandQuantity) : undefined} onChange={(e) => onQuantityChange(clamp(parseInt(e.target.value, 10) || 1))} className="w-10 border-x border-gray-200 bg-transparent py-1.5 text-center text-[13px] font-semibold text-gray-900 focus:outline-none dark:border-slate-600 dark:text-slate-100" aria-label="Quantity" />
          <button type="button" onClick={() => onQuantityChange(clamp(quantity + 1))} disabled={atMax} title={atMax ? (onHandQuantity > 0 ? `Only ${onHandQuantity} in stock` : 'Out of stock') : undefined} className="flex h-8 w-8 items-center justify-center text-gray-500 hover:text-gray-800 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:text-slate-100" aria-label="Increase quantity">
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          </button>
        </div>
        <p className="w-20 shrink-0 text-right text-[13px] font-bold text-gray-900 dark:text-slate-100">{fmt(quantity * price)}</p>
        <button type="button" onClick={onRemove} aria-label={`Remove ${name}`} className="shrink-0 rounded p-1 text-gray-400 transition-all hover:bg-red-50 hover:text-red-500">
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      {overStock && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[12px] font-medium text-red-600 dark:text-red-400" role="alert">
          <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4a2 2 0 00-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" /></svg>
          {onHandQuantity > 0
            ? `Only ${onHandQuantity} in stock — reduce the quantity to continue.`
            : 'Out of stock — remove this item to continue.'}
        </p>
      )}
    </div>
  );
};

export default CatalogItemRow;
