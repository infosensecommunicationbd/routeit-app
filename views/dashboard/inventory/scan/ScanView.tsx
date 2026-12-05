import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchProduct,
  fetchProducts,
  formatPriceRange,
  resolveImageUrl,
  type ApiProduct,
  type ApiProductVariant,
} from '../../../../services/inventory';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import { useActiveBranch } from '../../../../components/common/ActiveBranchProvider';
import InventoryTabs from '../main/components/InventoryTabs';
import { canDo, usePermissionsVersion } from '../../layout/permissions';
import { StockAdjustDialog } from '../dialogs/StockAdjustDialog';
import { StockTransferDialog } from '../dialogs/StockTransferDialog';
import { StockMovementsDrawer } from '../dialogs/StockMovementsDrawer';
import { BarcodeScannerModal } from '../dialogs/productForm/BarcodeScannerModal';
import { rankScanResults, type ScanMatch } from './scanMatch';

interface RecentScan {
  code: string;
  productId: number;
  productName: string;
  at: string;
}

/**
 * Scan mode — the warehouse-floor way into inventory.
 *
 * One big input, always focused: a USB/Bluetooth scanner gun types the
 * code and hits Enter, the camera button covers phones, and typing a
 * SKU or name works too. A scan resolves to a product card with every
 * variant's per-branch stock and the three stock actions (adjust,
 * transfer, history) right on the variant row — no trip back through
 * the product list. Exact barcode/SKU matches are picked out by
 * rankScanResults and the matched variant row is highlighted, because
 * the merchant is physically holding that item.
 */
const ScanView: React.FC = () => {
  const { currency } = useMerchantBrand();
  const { locations } = useActiveBranch();
  usePermissionsVersion();
  const canAdjust = canDo('adjustStock');
  const inputRef = useRef<HTMLInputElement>(null);

  const [code, setCode] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchedCode, setSearchedCode] = useState<string | null>(null);
  const [matches, setMatches] = useState<ScanMatch[]>([]);
  const [selected, setSelected] = useState<ScanMatch | null>(null);
  const [recents, setRecents] = useState<RecentScan[]>([]);
  const [scannerOpen, setScannerOpen] = useState(false);

  const [adjust, setAdjust] = useState<{ product: ApiProduct; variant: ApiProductVariant } | null>(null);
  const [transfer, setTransfer] = useState<{ product: ApiProduct; variant: ApiProductVariant } | null>(null);
  const [history, setHistory] = useState<{ product: ApiProduct; variant: ApiProductVariant } | null>(null);

  const focusInput = useCallback(() => {
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  useEffect(() => { focusInput(); }, [focusInput]);

  const runSearch = useCallback(async (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    setSearching(true);
    setError(null);
    try {
      const { products } = await fetchProducts({ search: q, per_page: 10 });
      const ranked = rankScanResults(products, q);
      setMatches(ranked);
      setSearchedCode(q);
      const top = ranked[0];
      setSelected(top && (top.exact || ranked.length === 1) ? top : null);
      if (top) {
        setRecents((prev) => [
          { code: q, productId: top.product.id, productName: top.product.name, at: new Date().toLocaleTimeString() },
          ...prev.filter((r) => r.code !== q),
        ].slice(0, 8));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
      setMatches([]);
      setSelected(null);
    } finally {
      setSearching(false);
      focusInput();
    }
  }, [focusInput]);

  // After a stock action, re-read the open product so the card's
  // figures are the truth, and swap the fresh copy into the match list.
  const refreshSelected = useCallback(async () => {
    if (!selected) return;
    try {
      const { product } = await fetchProduct(selected.product.id);
      const refreshed: ScanMatch = { ...selected, product };
      setSelected(refreshed);
      setMatches((prev) => prev.map((m) => (m.product.id === product.id ? { ...m, product } : m)));
    } catch {
      /* the card keeps its last-known figures; the next scan refreshes */
    }
  }, [selected]);

  const closeDialog = (setter: (v: null) => void) => () => { setter(null); focusInput(); };
  const savedDialog = (setter: (v: null) => void) => () => { setter(null); void refreshSelected(); focusInput(); };

  const branchName = (id: number) => locations.find((l) => l.id === id)?.name ?? `Branch ${id}`;

  const renderVariantRow = (product: ApiProduct, v: ApiProductVariant) => {
    const isMatch = selected?.variant?.id === v.id;
    return (
      <div
        key={v.id}
        className={`rounded-xl border p-3 ${isMatch ? 'border-[#2548AB] bg-blue-50/50 ring-1 ring-[#2548AB]' : 'border-gray-200 bg-white'}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-gray-900" data-no-sentence-case="true">{v.name || 'Default variant'}</span>
          <span className="font-mono text-xs text-gray-500">{v.sku}</span>
          {v.barcode && <span className="font-mono text-xs text-gray-400">{v.barcode}</span>}
          {isMatch && <span className="rounded-full bg-[#2548AB] px-2 py-0.5 text-[11px] font-semibold text-white">Scanned</span>}
          {v.is_out_of_stock
            ? <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">Out of stock</span>
            : v.is_low_stock
              ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">Low stock</span>
              : null}
          {!v.is_active && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-500">Inactive</span>}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-semibold text-gray-900">{v.on_hand_quantity} total</span>
          {(v.stock_by_location ?? []).map((s) => (
            <span key={s.location_id} className="rounded-md bg-gray-100 px-1.5 py-0.5 text-gray-600">
              {branchName(s.location_id)}: <span className="font-medium text-gray-900">{s.on_hand_quantity}</span>
            </span>
          ))}
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          {canAdjust && (
          <button
            type="button"
            onClick={() => setAdjust({ product, variant: v })}
            className="rounded-lg bg-[#2548AB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1e3d8f]"
          >
            Adjust stock
          </button>
          )}
          {canAdjust && locations.length > 1 && (
            <button
              type="button"
              onClick={() => setTransfer({ product, variant: v })}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              Transfer
            </button>
          )}
          <button
            type="button"
            onClick={() => setHistory({ product, variant: v })}
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
          >
            History
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="dashboard-page min-h-screen">
      <InventoryTabs />

      <div className="mx-auto max-w-3xl">
        <h1 className="text-xl font-bold text-gray-900">Scan mode</h1>
        <p className="mt-0.5 text-sm text-gray-500">
          Scan a barcode, or type a SKU or product name — then fix the stock right here.
        </p>

        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => { e.preventDefault(); void runSearch(code); }}
        >
          <input
            ref={inputRef}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Barcode, SKU or product name…"
            className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-4 py-3 text-base font-medium shadow-sm focus:border-[#2548AB] focus:outline-none focus:ring-1 focus:ring-[#2548AB]"
            aria-label="Barcode, SKU or product name"
          />
          <button
            type="submit"
            disabled={searching || !code.trim()}
            className="rounded-xl bg-[#2548AB] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1e3d8f] disabled:opacity-50"
          >
            {searching ? 'Searching…' : 'Find'}
          </button>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            Camera
          </button>
        </form>

        {recents.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-gray-400">Recent:</span>
            {recents.map((r) => (
              <button
                key={r.code}
                type="button"
                onClick={() => { setCode(r.code); void runSearch(r.code); }}
                className="rounded-full bg-white px-2.5 py-1 font-medium text-gray-600 ring-1 ring-gray-200 transition hover:text-[#2548AB] hover:ring-[#2548AB]"
                data-no-sentence-case="true"
              >
                {r.productName} <span className="font-normal text-gray-400">· {r.at}</span>
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
        )}

        {!searching && searchedCode && matches.length === 0 && !error && (
          <div className="mt-6 rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-10 text-center">
            <p className="text-sm font-medium text-gray-700">No product matches "{searchedCode}"</p>
            <p className="mt-1 text-xs text-gray-400">Check the code, or add the product first from the Products tab.</p>
          </div>
        )}

        {selected && (
          <div className="mt-5 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              {selected.product.image_url ? (
                <img
                  src={resolveImageUrl(selected.product.image_url) ?? selected.product.image_url}
                  alt={selected.product.name}
                  className="h-12 w-12 rounded-lg object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-gray-100 text-gray-400">
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                </div>
              )}
              <div className="min-w-0" data-no-sentence-case="true">
                <p className="truncate text-base font-semibold text-gray-900">{selected.product.name}</p>
                <p className="text-xs text-gray-500">
                  {selected.product.total_on_hand} in stock · {formatPriceRange(selected.product.price_min, selected.product.price_max, currency)}
                  {selected.product.category?.name ? ` · ${selected.product.category.name}` : ''}
                </p>
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {selected.product.variants.map((v) => renderVariantRow(selected.product, v))}
            </div>
          </div>
        )}

        {matches.length > 1 && (
          <div className="mt-4">
            <p className="text-xs font-medium uppercase tracking-wider text-gray-400">
              {selected ? 'Other matches' : 'Matches — pick one'}
            </p>
            <div className="mt-1.5 divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white">
              {matches
                .filter((m) => !selected || m.product.id !== selected.product.id)
                .map((m) => (
                  <button
                    key={m.product.id}
                    type="button"
                    onClick={() => setSelected(m)}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-gray-50"
                  >
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-gray-800" data-no-sentence-case="true">{m.product.name}</span>
                    {m.exact && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">Exact {m.variant ? 'match' : 'name'}</span>}
                    <span className="text-xs text-gray-400">{m.product.total_on_hand} in stock</span>
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => { setScannerOpen(false); focusInput(); }}
        onDetected={(detected) => { setScannerOpen(false); setCode(detected); void runSearch(detected); }}
      />

      {adjust && (
        <StockAdjustDialog
          product={adjust.product}
          initialVariant={adjust.variant}
          onClose={closeDialog(setAdjust)}
          onSaved={savedDialog(setAdjust)}
        />
      )}
      {transfer && (
        <StockTransferDialog
          product={transfer.product}
          initialVariant={transfer.variant}
          onClose={closeDialog(setTransfer)}
          onSaved={savedDialog(setTransfer)}
        />
      )}
      {history && (
        <StockMovementsDrawer
          product={history.product}
          initialVariant={history.variant}
          onReversed={() => { void refreshSelected(); }}
          onClose={closeDialog(setHistory)}
        />
      )}
    </div>
  );
};

export default ScanView;
