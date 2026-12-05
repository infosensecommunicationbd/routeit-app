import React, { useState } from 'react';
import RequiredMark from '../../../../../components/common/RequiredMark';
import { resolveImageUrl } from '../../../../../services/inventory';
import { CatalogPickerPanel } from '../../components/CatalogPickerModal';
import { ProductFormDialog } from '../../../inventory/dialogs/ProductFormDialog';
import { inputClass, labelClass, dashedAccentButtonClass, WEIGHT_UNIT_TO_KG } from '../constants';
import { formatMoney, currencySymbol } from '../../../../../utils/money';
import { pluralize } from '../../../../../utils/pluralize';
import { InfoHint } from './InfoHint';
import { OrderReferenceField } from './OrderReferenceField';
import { PackageDetailsCard } from './PackageDetailsCard';
import CatalogItemRow from '../../../../../components/common/orderWizard/CatalogItemRow';
import type { useAdvancedCreateOrder } from '../hooks/useAdvancedCreateOrder';

type WizardGroups = ReturnType<typeof useAdvancedCreateOrder>;

// Items step — the Order ID strip (merchant only), the catalog picker +
// added item rows (catalog vs custom), package details, and running totals.
export const ItemsStep: React.FC<{
  modeGates: WizardGroups['modeGates'];
  reference: WizardGroups['reference'];
  items: WizardGroups['items'];
  /** Unused directly (fee/coupon/order-total render on the Options and
   *  Review steps) but kept in the contract so call sites stay stable. */
  fee: WizardGroups['fee'];
  coupon: WizardGroups['coupon'];
  /** Carries `repricedItems` — draft lines whose price the prefill refreshed
   *  from the catalog on open. Empty for a fresh create. */
  edit: WizardGroups['edit'];
}> = ({ modeGates, reference, items, edit }) => {
  const { isCustomerMode, isEditMode, currency } = modeGates;
  const { repricedItems } = edit;
  const fmt = (n: number) => formatMoney(n, currency);
  const {
    orderItems, itemsSubtotal,
    addOrderItem, handleCatalogPick, removeOrderItem, updateOrderItem,
    handleOrderItemImageFile,
    measurementMode, weightUnit,
  } = items;
  // Merchants add products through the SAME dialog as Inventory → Add
  // product, so anything created mid-order lands in the catalog and shows
  // up in the picker (refreshKey bump reloads it). Customers can't create
  // merchant products, so customer mode keeps the free-text custom row.
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [catalogRefreshKey, setCatalogRefreshKey] = useState(0);
  const addItemAction = isCustomerMode
    ? { label: 'Add a custom item', onClick: addOrderItem }
    : { label: 'Add a product', onClick: () => setShowAddProduct(true) };
  return (
    <div className="space-y-4">
      {!isCustomerMode && (
      <OrderReferenceField reference={reference} isEditMode={isEditMode} />
      )}

      <div className="rounded-2xl border border-gray-300 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/60">
        {/* Header row (title + "Add a custom item") is separated from
            the catalog picker below by a divider and extra spacing so
            the button and the panel's "All categories" filter read as
            clearly distinct click targets (no perceived overlap). */}
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-gray-100 pb-4 dark:border-slate-700">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-300">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
            </div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-[15px] font-bold text-gray-900 dark:text-slate-100">Order items<RequiredMark /></h3>
              <InfoHint text="Name, quantity, and price. Totals update automatically." />
            </div>
          </div>
          <button type="button" onClick={addItemAction.onClick} className={dashedAccentButtonClass}>
            <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            {addItemAction.label}
          </button>
        </div>
        <CatalogPickerPanel
          onPick={handleCatalogPick}
          emptyAction={addItemAction}
          refreshKey={catalogRefreshKey}
          className="h-[300px] overflow-hidden rounded-xl border border-gray-200 dark:border-slate-700"
        />
        {showAddProduct && (
          <ProductFormDialog
            mode="create"
            onClose={() => setShowAddProduct(false)}
            onSaved={(created) => {
              setShowAddProduct(false);
              setCatalogRefreshKey(k => k + 1);
              // Drop the new product straight into Added items — the
              // merchant made it for THIS order. First active variant;
              // additional variants stay a picker click away. Out-of-stock
              // products are never auto-added (same rule as the picker's
              // disabled Add button): a product created with no opening
              // stock shows in the list as out of stock instead.
              const variant = created?.variants.find(v => v.is_active) ?? created?.variants[0];
              if (created && variant && !variant.is_out_of_stock) {
                handleCatalogPick({ product: created, variant });
              }
            }}
          />
        )}

        {/* A draft holds the prices from the day it was saved. When the catalog
            has moved since, those lines are refreshed on open — but silently
            changing a total the merchant already reviewed would be worse than
            the stale price, so the change is stated plainly. Lines the merchant
            priced by hand are never touched and never appear here. */}
        {repricedItems.length > 0 && (
          <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 dark:border-amber-500/40 dark:bg-amber-500/10">
            <p className="text-[12px] font-semibold text-amber-800 dark:text-amber-200">
              Catalog {repricedItems.length === 1 ? 'price has' : 'prices have'} changed since this draft was saved
            </p>
            <ul className="mt-1 space-y-0.5">
              {repricedItems.map((r) => (
                <li key={`${r.name}-${r.from}-${r.to}`} className="text-[11px] text-amber-700 dark:text-amber-300">
                  {r.name}: <span className="line-through">{fmt(r.from)}</span> → <span className="font-semibold">{fmt(r.to)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-[10px] text-amber-600 dark:text-amber-400">
              Updated below. Saving keeps the new prices; edit a line to set your own.
            </p>
          </div>
        )}

        {orderItems.length > 0 && (
          <div className="mt-3 space-y-2">
            <label className={`${labelClass} mb-0 block`}>Added items ({orderItems.length})</label>
            {orderItems.map((item, idx) => {
              // Catalog picks render as a read-only product line
              // (image, name, price) with just a quantity
              // stepper; custom items keep the editable form.
              const isCatalogItem = !!(item.product_id || item.product_variant_id);
              if (isCatalogItem) {
                return (
                  <CatalogItemRow
                    key={idx}
                    name={item.name}
                    sku={item.sku}
                    price={item.price}
                    quantity={item.quantity}
                    image={item.image}
                    onHandQuantity={item.on_hand_quantity}
                    currency={currency}
                    onQuantityChange={(q) => updateOrderItem(idx, 'quantity', q)}
                    onRemove={() => removeOrderItem(idx)}
                  />
                );
              }
              // Custom items mirror the catalog row's layout
              // (thumbnail, quantity stepper, line subtotal) so
              // the two never look like different widgets — the
              // only difference is the name/price/description
              // stay editable since there's no catalog record
              // to read them from. The thumbnail doubles as the
              // image picker (data URL via handleOrderItemImageFile).
              // Fields stack in three fixed lines: name + price,
              // then weight/size, then the description.
              return (
                <div key={idx} className="flex items-start gap-3 rounded-xl border border-gray-100 bg-gray-50/60 p-2.5 transition-colors hover:border-gray-200 dark:border-slate-700 dark:bg-slate-900/40 dark:hover:border-slate-600">
                  <label className="group relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-500 dark:bg-slate-800 dark:hover:bg-slate-700" title="Add product image">
                    {item.image ? (
                      <img src={resolveImageUrl(item.image) ?? item.image} alt={item.name || 'Item image'} className="h-full w-full object-cover" />
                    ) : (
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      aria-label="Add product image"
                      onChange={(e) => {
                        handleOrderItemImageFile(idx, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {/* Line 1 — name + unit price side by side. */}
                    <div className="flex items-center gap-1.5">
                      <div className="relative min-w-0 flex-1">
                        <input type="text" value={item.name} onChange={(e) => updateOrderItem(idx, 'name', e.target.value)} placeholder="Item name" className={`${inputClass} pr-6`} />
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[12px] font-semibold text-destructive">*</span>
                      </div>
                      <span className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">{currencySymbol(currency)}</span>
                      <input type="number" min={0} step="0.01" value={item.price || ''} onChange={(e) => updateOrderItem(idx, 'price', Math.max(0, parseFloat(e.target.value) || 0))} placeholder="0.00" className={`${inputClass} w-24 px-2`} aria-label="Unit price" />
                      <span className="text-[11px] text-gray-500 dark:text-slate-400">each</span>
                    </div>
                    {/* Line 2 — optional weight + size so a custom line feeds
                        the package auto-totals just like a catalog item does.
                        Weight is entered in the package's chosen unit but
                        stored as kg (no unit id) so it sums straight into
                        `itemsWeightKg`; dimensions are entered + stored in
                        cm so they sum into the bounding box. Shown per the
                        package measurement mode to avoid noise. */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {measurementMode !== 'dimensions' && (
                        <div className="relative">
                          <input
                            type="number" min={0} step="0.01"
                            value={item.weight != null ? String(Math.round((item.weight / WEIGHT_UNIT_TO_KG[weightUnit]) * 100) / 100) : ''}
                            onChange={(e) => {
                              const n = parseFloat(e.target.value);
                              updateOrderItem(idx, 'weight', Number.isFinite(n) && n > 0 ? n * WEIGHT_UNIT_TO_KG[weightUnit] : null);
                            }}
                            placeholder="Weight"
                            aria-label="Item weight"
                            className={`${inputClass} w-24 pr-8`}
                          />
                          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 dark:text-slate-500">{weightUnit}</span>
                        </div>
                      )}
                      {measurementMode !== 'weight' && (['length', 'width', 'height'] as const).map((dim, i) => (
                        <input
                          key={dim}
                          type="number" min={0} step="0.1"
                          value={item[dim] != null ? String(item[dim]) : ''}
                          onChange={(e) => {
                            const n = parseFloat(e.target.value);
                            updateOrderItem(idx, dim, Number.isFinite(n) && n > 0 ? n : null);
                          }}
                          placeholder={`${['L', 'W', 'H'][i]} cm`}
                          aria-label={`${dim} in centimeters`}
                          className={`${inputClass} w-16`}
                        />
                      ))}
                    </div>
                    {/* Line 3 — description sits last so the required
                        name/price line stays the visual anchor. */}
                    <input type="text" value={item.description} onChange={(e) => updateOrderItem(idx, 'description', e.target.value)} placeholder="Description (optional)" className={inputClass} />
                  </div>
                  <div className="mt-0.5 flex shrink-0 items-center rounded-lg border border-gray-200 dark:border-slate-600">
                    <button type="button" onClick={() => updateOrderItem(idx, 'quantity', Math.max(1, item.quantity - 1))} className="flex h-8 w-8 items-center justify-center text-gray-500 hover:text-gray-800 dark:text-slate-400 dark:hover:text-slate-100">
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" /></svg>
                    </button>
                    <input type="number" min={1} value={item.quantity} onChange={(e) => updateOrderItem(idx, 'quantity', Math.max(1, parseInt(e.target.value, 10) || 1))} className="w-10 border-x border-gray-200 bg-transparent py-1.5 text-center text-[13px] font-semibold text-gray-900 focus:outline-none dark:border-slate-600 dark:text-slate-100" aria-label="Quantity" />
                    <button type="button" onClick={() => updateOrderItem(idx, 'quantity', item.quantity + 1)} className="flex h-8 w-8 items-center justify-center text-gray-500 hover:text-gray-800 dark:text-slate-400 dark:hover:text-slate-100">
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                    </button>
                  </div>
                  <p className="mt-2 w-20 shrink-0 text-right text-[13px] font-bold text-gray-900 dark:text-slate-100">{fmt(item.quantity * item.price)}</p>
                  <button type="button" onClick={() => removeOrderItem(idx)} aria-label="Remove item" className="mt-0.5 shrink-0 rounded p-1 text-gray-400 transition-all hover:bg-red-50 hover:text-red-500">
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {orderItems.some(i => i.name.trim()) && (
          <div className="mt-3 space-y-1.5 border-t border-gray-100 pt-3 dark:border-slate-700">
            {/* This panel is ITEMS-ONLY by design: one line, the item
                count + items amount. No delivery fee, no coupon — those
                (and the full order total) render on the Options/Review
                steps. It sits directly under the Added items list so the
                running total reads as that list's footer, rather than
                trailing the package card it has nothing to do with. */}
            {/* pr-11 (44px) parks the total's figure on the same right edge as
                the line amounts above it. An item row ends with the card's
                p-2.5 (10px) + the ✕ remove button (22px) + the gap-3 (12px)
                before its amount — the total row has no ✕, so without this
                offset it would sit 44px further right than every line. */}
            <div className="flex items-center justify-between pr-11">
              <span className="text-[11px] font-semibold text-gray-700 dark:text-slate-300">{pluralize(orderItems.filter(i => i.name.trim()).length, 'item')} total</span>
              <span className="text-[15px] font-bold text-gray-900 dark:text-slate-100">{fmt(itemsSubtotal)}</span>
            </div>
          </div>
        )}

        {/* Package details — sizing block (mode toggle +
            dimensioned inputs) sits above the package-type
            picker. The handling chips moved out into the unified Tags
            row below: merchants now toggle "Fragile",
            "Keep upright", etc. as plain chips, but the
            backend still receives them as structured
            `handling` codes (Fragile / Keep upright /
            Temp sensitive / Do not stack). */}
        <PackageDetailsCard items={items} />
      </div>

    </div>
  );
};

export default ItemsStep;
