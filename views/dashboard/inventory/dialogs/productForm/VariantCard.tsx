import React from 'react';
import {
  resolveImageUrl,
  type ApiProduct,
  type ApiProductAttribute,
  type ApiProductVariant,
  type ApiUnit,
} from '../../../../../services/inventory';
import { type ApiTenantLocation } from '../../../../../services/settings';
import RequiredMark from '../../../../../components/common/RequiredMark';
import { blockNonNumericKeys } from '../../../../../components/common/NumberInput';
import { type VariantRow } from './variantRow';
import { AttributePicker } from './AttributePicker';

interface VariantCardProps {
  v: VariantRow;
  advanced: boolean;
  hasVariants: boolean;
  product?: ApiProduct;
  activeLocation: ApiTenantLocation | null;
  /** Every active branch. With two or more, the stock readout becomes a
   *  per-branch breakdown instead of one number whose branch is ambiguous. */
  branches: ApiTenantLocation[];
  onRequestAdjustStock?: (variant: ApiProductVariant) => void;
  visibleVariants: VariantRow[];
  weightUnits: ApiUnit[];
  lengthUnits: ApiUnit[];
  /** The tenant's active attributes. Empty hides the section entirely. */
  attributes: ApiProductAttribute[];
  updateVariant: (key: string, patch: Partial<VariantRow>) => void;
  removeVariant: (key: string) => void;
  /** Clones this row's data into a new variant directly beneath it. */
  duplicateVariant: (key: string) => void;
  toggleAdvanced: (key: string) => void;
  /** Opens the camera/image barcode scanner for this row. Omitted where
   *  scanning isn't wired; the button hides when absent. */
  onScanBarcode?: (key: string) => void;
  /** Fills this row's SKU with the next value in the tenant's sequence.
   *  Omitted until the server seed loads; the "Auto" button hides when
   *  absent. */
  onGenerateSku?: (key: string) => void;
  /** Uploads an optional variant-specific image (multi-variant mode). */
  onUploadImage?: (key: string, file: File) => void;
  /** Key of the row whose image is currently uploading (null = none). */
  uploadingImageKey?: string | null;
}

const labelCls = 'block text-xs font-medium text-slate-600';
const inputCls = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500';
const eyebrowCls = 'text-[10px] font-semibold uppercase tracking-widest text-slate-400';

/** One editable variant row card, split into labeled groups in the order
 *  merchants fill them in: pricing & stock first (price/cost in one column,
 *  quantity/low-stock alert in the other — cost sits under the price it
 *  relates to, the alert under the quantity it watches), then the package
 *  dimensions (weight/L/W/H — the order wizard's auto-calculation reads
 *  these), then SKU & tracking (SKU/barcode). */
export const VariantCard: React.FC<VariantCardProps> = ({
  v,
  advanced,
  hasVariants,
  product,
  activeLocation,
  branches,
  onRequestAdjustStock,
  visibleVariants,
  weightUnits,
  lengthUnits,
  attributes,
  updateVariant,
  removeVariant,
  duplicateVariant,
  toggleAdvanced,
  onScanBarcode,
  onGenerateSku,
  onUploadImage,
  uploadingImageKey,
}) => {
  // Does this variant already carry package data? Drives the collapsed
  // toggle's wording (Show vs "+ Add") so it never asks for something that
  // is already on file.
  const hasDimensions = [v.weight, v.length, v.width, v.height]
    .some(field => String(field ?? '').trim() !== '');
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      {/* Multi-variant header: name + per-row active/remove controls */}
      {hasVariants && (
        <div className="mb-4 flex items-end justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="min-w-0 flex-1">
            <label className={labelCls}>Variant name<RequiredMark /></label>
            <input
              type="text"
              required
              value={v.name}
              onChange={e => updateVariant(v.key, { name: e.target.value })}
              placeholder="e.g. Large"
              className={inputCls}
            />
          </div>
          <div className="flex shrink-0 items-center gap-3 pb-2 text-xs">
            <label className="flex items-center gap-1.5 text-slate-600">
              <input
                type="checkbox"
                checked={v.isActive}
                onChange={e => updateVariant(v.key, { isActive: e.target.checked })}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Active
            </label>
            {/* Sizes/colours of the same product share almost every field,
                so copying a filled-in row beats retyping weight, dimensions
                and price for each one. */}
            <button
              type="button"
              onClick={() => duplicateVariant(v.key)}
              title="Copy this variant's details into a new one"
              className="text-blue-600 hover:underline"
            >
              Duplicate
            </button>
            {visibleVariants.length > 1 && (
              <button
                type="button"
                onClick={() => removeVariant(v.key)}
                className="text-rose-600 hover:underline"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      )}

      {/* 1 — pricing & stock */}
      <p className={eyebrowCls}>Pricing &amp; stock</p>
      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Money column: what it sells for, then what it costs you. */}
        <div className="space-y-3">
          <div>
            <label className={labelCls}>Price<RequiredMark /></label>
            <input
              type="number"
              onKeyDown={blockNonNumericKeys}
              min="0"
              step="0.01"
              value={v.price}
              onChange={e => updateVariant(v.key, { price: e.target.value })}
              placeholder="0.00"
              className={inputCls}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Cost</label>
            <input
              type="number"
              onKeyDown={blockNonNumericKeys}
              min="0"
              step="0.01"
              value={v.cost}
              onChange={e => updateVariant(v.key, { cost: e.target.value })}
              placeholder="0.00"
              className={inputCls}
            />
          </div>
        </div>
        {/* Stock column: how many you have, then when to warn about it. */}
        <div className="space-y-3">
        {!v.id ? (
          // Opening stock. Working inside one branch, that is a single figure
          // and its destination is unambiguous. Working across all of them, it
          // used to be a single figure too — which quietly landed the whole lot
          // in the default branch and left the merchant to transfer it out
          // again. With more than one branch they get a line each.
          activeLocation || branches.length < 2 ? (
            <div>
              <label className={labelCls}>Quantity</label>
              <input
                type="number"
                onKeyDown={blockNonNumericKeys}
                min="0"
                value={v.openingStock}
                onChange={e => updateVariant(v.key, { openingStock: e.target.value })}
                placeholder="0"
                className={inputCls}
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Added to {activeLocation ? activeLocation.name : 'the default branch'}.
              </p>
            </div>
          ) : (
            <div>
              <label className={labelCls}>Opening stock by branch</label>
              <div className="mt-1 space-y-1.5">
                {branches.map(branch => (
                  <div key={branch.id} className="flex items-center gap-2">
                    <span className="flex-1 min-w-0 truncate text-[12px] text-slate-600" title={branch.name}>
                      {branch.name}
                    </span>
                    <input
                      type="number"
                      onKeyDown={blockNonNumericKeys}
                      min="0"
                      value={v.openingStockByLocation?.[branch.id] ?? ''}
                      onChange={e =>
                        updateVariant(v.key, {
                          openingStockByLocation: {
                            ...(v.openingStockByLocation ?? {}),
                            [branch.id]: e.target.value,
                          },
                        })
                      }
                      placeholder="0"
                      aria-label={`Opening stock at ${branch.name}`}
                      className={`${inputCls} w-24 shrink-0`}
                    />
                  </div>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                Leave a branch blank to start it at zero. Switch to a single branch above to enter one figure instead.
              </p>
            </div>
          )
        ) : (
          // Existing variant — show the current on-hand
          // as a read-only readout with a shortcut to
          // the Adjust Stock dialog. Direct edits are
          // intentionally blocked so every stock change
          // journals through the audit log.
          <div>
            {(() => {
              const apiV = product?.variants.find(pv => pv.id === v.id);
              const adjustButton = apiV && onRequestAdjustStock ? (
                <button
                  type="button"
                  onClick={() => onRequestAdjustStock(apiV)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Adjust →
                </button>
              ) : null;

              // Multi-branch tenants get the full per-branch breakdown rather
              // than one unlabelled number. A single figure here was ambiguous
              // the moment a second branch existed — it silently meant either
              // "the branch you happen to have selected in the topbar" or "every
              // branch added together", with nothing on screen saying which.
              const branchRows = branches.length > 1 && apiV
                ? branches.map((b) => ({
                    id: b.id,
                    name: b.name,
                    // No stock row for a branch means none has ever been moved
                    // there, which is zero on hand — not unknown.
                    qty: apiV.stock_by_location?.find(s => s.location_id === b.id)?.on_hand_quantity ?? 0,
                  }))
                : null;

              if (!branchRows) {
                return (
                  <>
                    <label className={labelCls}>In stock</label>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="rounded-lg bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 ring-1 ring-inset ring-slate-200">
                        {!apiV
                          ? '-'
                          : activeLocation
                            ? (apiV.stock_by_location?.find(s => s.location_id === activeLocation.id)?.on_hand_quantity ?? 0)
                            : apiV.on_hand_quantity}
                      </span>
                      {adjustButton}
                    </div>
                  </>
                );
              }

              const total = branchRows.reduce((sum, r) => sum + r.qty, 0);
              return (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <label className={labelCls}>In stock by branch</label>
                    <span className="text-[11px] font-medium text-slate-500">{total} total</span>
                  </div>
                  <div className="mt-1 divide-y divide-slate-200 overflow-hidden rounded-lg ring-1 ring-inset ring-slate-200">
                    {branchRows.map((row) => (
                      <div
                        key={row.id}
                        className={`flex items-center justify-between gap-3 px-3 py-2 ${
                          // The branch the topbar is currently scoped to is the
                          // one Adjust will target, so it's marked.
                          activeLocation?.id === row.id ? 'bg-[#2548AB]/5' : 'bg-slate-50'
                        }`}
                      >
                        <span className="truncate text-xs font-medium text-slate-700">
                          {row.name}
                          {activeLocation?.id === row.id && (
                            <span className="ml-1.5 text-[10px] font-semibold text-[#2548AB]">Active</span>
                          )}
                        </span>
                        <span className="shrink-0 text-sm font-semibold text-slate-900">{row.qty}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    {adjustButton}
                    <span className="text-[11px] text-slate-500">
                      {activeLocation
                        ? `Adjusts ${activeLocation.name}`
                        : 'Pick a branch in the top bar to adjust one'}
                    </span>
                  </div>
                </>
              );
            })()}
          </div>
        )}
          <div>
            <label className={labelCls}>Low-stock alert</label>
            <input
              type="number"
              onKeyDown={blockNonNumericKeys}
              min="0"
              value={v.lowStockThreshold}
              onChange={e => updateVariant(v.key, { lowStockThreshold: e.target.value })}
              placeholder="0"
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* 2 — package dimensions. Default OPEN — the order wizard's
          package weight/size auto-calculation reads these, so they must
          be visible without hunting for a toggle. */}
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className={eyebrowCls}>Weight &amp; dimensions</p>
        <button
          type="button"
          onClick={() => toggleAdvanced(v.key)}
          className="text-[11px] font-medium text-blue-600 hover:underline"
        >
          {/* Once this variant carries weight/dimension values the collapsed
              link must offer to SHOW them — inviting the merchant to "add"
              what they already filled in reads as if the data was lost. */}
          {advanced ? 'Hide' : hasDimensions ? 'Show' : '+ Add (optional)'}
        </button>
      </div>
      {advanced && (
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-6">
          <div className="sm:col-span-2">
            <label className={labelCls}>Weight</label>
            <div className="mt-1 flex gap-1">
              <input
                type="number"
                onKeyDown={blockNonNumericKeys}
                min="0"
                step="0.0001"
                value={v.weight}
                onChange={e => updateVariant(v.key, { weight: e.target.value })}
                placeholder="0"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <select
                value={v.weightUnitId ?? ''}
                onChange={e => updateVariant(v.key, { weightUnitId: e.target.value ? Number(e.target.value) : null })}
                className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">unit</option>
                {weightUnits.map(u => <option key={u.id} value={u.id}>{u.code}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>Length</label>
            <input
              type="number"
              onKeyDown={blockNonNumericKeys}
              min="0"
              step="0.0001"
              value={v.length}
              onChange={e => updateVariant(v.key, { length: e.target.value })}
              placeholder="0"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Width</label>
            <input
              type="number"
              onKeyDown={blockNonNumericKeys}
              min="0"
              step="0.0001"
              value={v.width}
              onChange={e => updateVariant(v.key, { width: e.target.value })}
              placeholder="0"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Height</label>
            <input
              type="number"
              onKeyDown={blockNonNumericKeys}
              min="0"
              step="0.0001"
              value={v.height}
              onChange={e => updateVariant(v.key, { height: e.target.value })}
              placeholder="0"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}><span data-no-sentence-case="true">L × W × H unit</span></label>
            <select
              value={v.lengthUnitId ?? ''}
              onChange={e => updateVariant(v.key, { lengthUnitId: e.target.value ? Number(e.target.value) : null })}
              className={inputCls}
            >
              <option value="">unit</option>
              {lengthUnits.map(u => <option key={u.id} value={u.id}>{u.code}</option>)}
            </select>
          </div>
        </div>
      )}

      {/* 3 — SKU & tracking */}
      <p className={`mt-4 ${eyebrowCls}`}>SKU &amp; tracking</p>
      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>SKU<RequiredMark /></label>
          <div className="mt-1 flex items-stretch gap-1">
            <input
              type="text"
              value={v.sku}
              onChange={e => updateVariant(v.key, { sku: e.target.value })}
              className="w-full min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              required
            />
            {onGenerateSku && (
              <button
                type="button"
                onClick={() => onGenerateSku(v.key)}
                title="Generate the next SKU from your prefix"
                className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L22 12l-6.714 2.143L13 21l-2.286-6.857L4 12l6.714-2.143L13 3z" />
                </svg>
                Auto
              </button>
            )}
          </div>
        </div>
        <div>
          <label className={labelCls}>Barcode</label>
          <div className="mt-1 flex items-stretch gap-1">
            <input
              type="text"
              value={v.barcode}
              onChange={e => updateVariant(v.key, { barcode: e.target.value })}
              placeholder="Type or scan"
              className="w-full min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            {onScanBarcode && (
              <button
                type="button"
                onClick={() => onScanBarcode(v.key)}
                title="Scan a barcode with your camera"
                className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 7V5a1 1 0 011-1h2m10 0h2a1 1 0 011 1v2m0 10v2a1 1 0 01-1 1h-2M7 20H5a1 1 0 01-1-1v-2m3-5h10" />
                </svg>
                Scan
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4 — attributes on THIS variant. Only in multi-variant mode: a
          simple product owns one unnamed variant, so anything describing it
          belongs on the product itself rather than duplicated here. */}
      {hasVariants && attributes.length > 0 && (
        <>
          <p className={`mt-4 ${eyebrowCls}`}>Attributes</p>
          <div className="mt-2">
            <AttributePicker
              compact
              attributes={attributes}
              selectedIds={v.attributeValueIds}
              onChange={ids => updateVariant(v.key, { attributeValueIds: ids })}
            />
          </div>
        </>
      )}

      {/* Optional variant-specific image (multi-variant mode only —
          simple products use the product-level gallery). */}
      {hasVariants && onUploadImage && (
        <div className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs">
          {v.imageUrl && (
            <img
              src={resolveImageUrl(v.imageUrl) ?? v.imageUrl}
              alt={v.name || 'Variant'}
              className="h-7 w-7 rounded-md border border-slate-200 object-cover"
            />
          )}
          <label className="cursor-pointer text-blue-600 hover:underline">
            {uploadingImageKey === v.key ? 'Uploading…' : v.imageUrl ? 'Replace image' : '+ Add image (optional)'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0];
                if (file) onUploadImage(v.key, file);
                e.target.value = '';
              }}
            />
          </label>
          {v.imageUrl && uploadingImageKey !== v.key && (
            <button
              type="button"
              onClick={() => updateVariant(v.key, { imageUrl: '' })}
              className="text-rose-600 hover:underline"
            >
              Remove
            </button>
          )}
        </div>
      )}
    </div>
  );
};
