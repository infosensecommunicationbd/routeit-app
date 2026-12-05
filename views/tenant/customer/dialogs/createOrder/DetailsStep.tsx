import React, { useCallback, useState } from 'react';
import RequiredMark from '../../../../../components/common/RequiredMark';
import { InfoHint } from '../../../../../components/common/InfoHint';
import { CompactSectionHeader } from '../../../../../components/common/CompactSectionHeader';
import SharedPackageDetailsCard from '../../../../../components/common/orderWizard/PackageDetailsCard';
import CatalogItemRow from '../../../../../components/common/orderWizard/CatalogItemRow';
import { WEIGHT_UNIT_OPTIONS } from '../../../../dashboard/orders/advancedCreate/constants';
import { CatalogPickerPanel, type CatalogPick } from '../../../../dashboard/orders/components/CatalogPickerModal';
import {
  fetchCustomerCatalogProducts,
  fetchCustomerCatalogCategories,
  type ProductsListParams,
} from '../../../../../services/inventory';
import { useMerchantBrand } from '../../../../../services/merchantBrand';
import { formatMoney } from '../../../../../utils/money';
import type { CustomerOrderItemDraft } from './publicTypes';
import { INPUT_CLASS, LABEL_CLASS, SECTION_CARD_CLASS } from './constants';
import type { ServiceConfig } from './types';

interface DetailsStepProps {
  currentService: ServiceConfig;
  items: CustomerOrderItemDraft[];
  description: string;
  setDescription: (v: string) => void;
  updateItem: (index: number, field: keyof CustomerOrderItemDraft, value: string | number) => void;
  /** Add a line from the merchant catalog — the only way to add items now. */
  onCatalogPick: (pick: CatalogPick) => void;
  removeItem: (index: number) => void;
  /** Branch the order ships from. The catalog is read for this store, so the
   *  stock each product shows — and the limit a picked line is held to — is
   *  that store's. Null (a merchant with no branch records, or the list not
   *  loaded yet) reads the default store. */
  branchId: number | null;
  // Package details — parity with the merchant wizard's package-details card.
  measurementMode: 'weight' | 'dimensions' | 'both';
  setMeasurementMode: (m: 'weight' | 'dimensions' | 'both') => void;
  packageWeightInput: string;
  setPackageWeightInput: (v: string) => void;
  weightUnit: string;
  onWeightUnitChange: (u: string) => void;
  packageLengthCm: string;
  setPackageLengthCm: (v: string) => void;
  packageWidthCm: string;
  setPackageWidthCm: (v: string) => void;
  packageHeightCm: string;
  setPackageHeightCm: (v: string) => void;
  packageType: string;
  setPackageType: (v: string) => void;
  // Item-driven package auto-fill (parity with the merchant wizard). The
  // package weight/dimensions auto-fill from the picked catalog items unless
  // the customer edits them by hand — which flips the matching manual flag so
  // the auto-fill stands down and a "Reset to auto" link appears.
  itemsWeightKg: number;
  itemsDimensionsCm: { length: number; width: number; height: number } | null;
  weightManuallyEdited: boolean;
  setWeightManuallyEdited: (v: boolean) => void;
  dimensionsManuallyEdited: boolean;
  setDimensionsManuallyEdited: (v: boolean) => void;
}

const packageIcon = (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
  </svg>
);

const documentIcon = (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);

/**
 * Items step content shown under the service picker. For list-mode services
 * (food / grocery / package) the customer picks products from the MERCHANT'S
 * CATALOG — there's no free-text custom item entry; the customer is billed for
 * the picked products plus delivery, and the backend re-derives each line's
 * authoritative price from its catalog variant. Document / courier services
 * keep a single free-text description (the customer ships their own goods).
 * Both branches are followed by the shared package-details card.
 */
const DetailsStep: React.FC<DetailsStepProps> = ({
  currentService,
  items,
  description,
  setDescription,
  updateItem,
  onCatalogPick,
  removeItem,
  branchId,
  measurementMode,
  setMeasurementMode,
  packageWeightInput,
  setPackageWeightInput,
  weightUnit,
  onWeightUnitChange,
  packageLengthCm,
  setPackageLengthCm,
  packageWidthCm,
  setPackageWidthCm,
  packageHeightCm,
  setPackageHeightCm,
  packageType,
  setPackageType,
  itemsWeightKg,
  itemsDimensionsCm,
  weightManuallyEdited,
  setWeightManuallyEdited,
  dimensionsManuallyEdited,
  setDimensionsManuallyEdited,
}) => {
  const { currency } = useMerchantBrand();

  // The shared quantity field clamps what is typed into it to [1, stock] before
  // it reports a value, so a number above the stock (or 0) used to snap back
  // with no explanation. The raw typed value is only visible in the change
  // event, caught here on its way down; the note is shown while the line still
  // holds the clamped quantity it explains.
  const [quantityNotes, setQuantityNotes] = useState<Record<number, { text: string; quantity: number }>>({});
  const noteQuantityClamp = (idx: number, e: React.ChangeEvent<HTMLElement>) => {
    const input = e.target as HTMLInputElement;
    if (input.type !== 'number') return;
    const raw = Number.parseInt(input.value, 10);
    const stock = items[idx]?.on_hand_quantity;
    let note: { text: string; quantity: number } | null = null;
    if (Number.isFinite(raw) && typeof stock === 'number' && raw > Math.max(1, stock)) {
      note = { text: stock > 0 ? `Only ${stock} in stock.` : 'Out of stock.', quantity: Math.max(1, stock) };
    } else if (Number.isFinite(raw) && raw < 1) {
      note = { text: 'The minimum quantity is 1.', quantity: 1 };
    }
    setQuantityNotes((prev) => {
      if (!note) {
        if (!(idx in prev)) return prev;
        const { [idx]: _dropped, ...rest } = prev;
        return rest;
      }
      return { ...prev, [idx]: note };
    });
  };

  // Every catalog read the picker makes (first page, search, category,
  // "Show more") names the store being ordered from, so the stock it shows
  // is that store's. A new function per branch is what makes the picker read
  // again when the customer switches store.
  const fetchBranchProducts = useCallback(
    (params?: ProductsListParams) => fetchCustomerCatalogProducts({ ...params, location_id: branchId }),
    [branchId],
  );

  // Editing any dimension by hand flips the manual-override flag so the items
  // bounding-box auto-fill stands down — the same contract the weight field
  // uses. "Reset to auto" re-enables it and lets the effect repopulate.
  const editDimension = (setter: (v: string) => void) => (v: string) => {
    setter(v);
    setDimensionsManuallyEdited(true);
  };
  const hasItemDimensions = !!itemsDimensionsCm;

  // Shared package-details card (identical markup to the merchant wizard). The
  // weight + dimensions auto-fill from the picked catalog items' variants; a
  // manual edit flips the override flag and surfaces "Reset to auto".
  const packageCard = (
    <SharedPackageDetailsCard
      measurementMode={measurementMode}
      onMeasurementModeChange={setMeasurementMode}
      weightInput={packageWeightInput}
      onWeightInputChange={(v) => {
        // Typing a weight flips the manual-override flag (and back off when
        // cleared) so the items auto-fill effect knows to stand down / resume.
        setPackageWeightInput(v);
        setWeightManuallyEdited(v.trim() !== '');
      }}
      weightUnit={weightUnit}
      onWeightUnitChange={onWeightUnitChange}
      weightUnitOptions={WEIGHT_UNIT_OPTIONS}
      lengthCm={packageLengthCm}
      onLengthCmChange={editDimension(setPackageLengthCm)}
      widthCm={packageWidthCm}
      onWidthCmChange={editDimension(setPackageWidthCm)}
      heightCm={packageHeightCm}
      onHeightCmChange={editDimension(setPackageHeightCm)}
      packageType={packageType}
      onPackageTypeChange={setPackageType}
      autoFromItems={!weightManuallyEdited && itemsWeightKg > 0}
      onResetWeightToAuto={
        weightManuallyEdited && itemsWeightKg > 0
          ? () => { setPackageWeightInput(''); setWeightManuallyEdited(false); }
          : undefined
      }
      autoDimensionsFromItems={!dimensionsManuallyEdited && hasItemDimensions}
      onResetDimensionsToAuto={
        dimensionsManuallyEdited && hasItemDimensions
          ? () => { setDimensionsManuallyEdited(false); }
          : undefined
      }
    />
  );

  if (currentService.itemMode === 'list') {
    // Only lines actually picked from the catalog render as cart rows — the
    // leading blank draft item (reused on the first pick) stays hidden.
    const picked = items
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => !!item.product_variant_id || item.name.trim() !== '');
    const itemsSubtotal = picked.reduce((sum, { item }) => sum + (item.price || 0) * (item.quantity || 0), 0);

    return (
      <div className="space-y-4">
        <div className={SECTION_CARD_CLASS}>
          {/* Header — mirrors the merchant Items step: emerald icon tile, bold
              "Order items" title with a required mark, and an info hint. No
              "Add a product" action — customers add only from the catalog
              picker below. */}
          <div className="mb-4 flex items-center gap-3 border-b border-gray-100 pb-4 dark:border-slate-700">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-300">
              {packageIcon}
            </div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-[15px] font-bold text-gray-900 dark:text-slate-100">Order items<RequiredMark /></h3>
              <InfoHint text="Pick the products you want from the menu below." />
            </div>
          </div>

          {/* Catalog picker — the only way to add items. Injected with the
              customer-token catalog fetchers so it reads this merchant's
              products via /customer/catalog/*, for the selected branch.
              `refreshKey` takes the list back to its first page on a branch
              switch, so rows read for the previous store are replaced rather
              than appended to. */}
          <CatalogPickerPanel
            onPick={onCatalogPick}
            fetchProductsFn={fetchBranchProducts}
            refreshKey={branchId ?? undefined}
            fetchCategoriesFn={fetchCustomerCatalogCategories}
            className="h-[300px] overflow-hidden rounded-xl border border-gray-200 dark:border-slate-700"
            emptyTitle="No products to order yet"
            emptyHint="This merchant hasn't added any products you can order online yet. Check back soon."
          />

          {/* Picked items — shared CatalogItemRow, identical to the merchant
              Items step (thumbnail, name + SKU · unit price, quantity stepper,
              line total, ✕ remove). */}
          {picked.length > 0 && (
            <div className="mt-3 space-y-2">
              <label className={`${LABEL_CLASS} mb-0 block`}>Added items ({picked.length})</label>
              {picked.map(({ item, idx }) => {
                const note = quantityNotes[idx];
                return (
                  <div
                    key={idx}
                    onChangeCapture={(e) => noteQuantityClamp(idx, e)}
                    // A stepper click supersedes any earlier typed-value note.
                    onClickCapture={(e) => {
                      if ((e.target as HTMLElement).closest('button')) {
                        setQuantityNotes((prev) => {
                          if (!(idx in prev)) return prev;
                          const { [idx]: _dropped, ...rest } = prev;
                          return rest;
                        });
                      }
                    }}
                  >
                    <CatalogItemRow
                      name={item.name}
                      sku={item.sku}
                      price={item.price}
                      quantity={item.quantity}
                      image={item.image}
                      onHandQuantity={item.on_hand_quantity}
                      currency={currency}
                      onQuantityChange={(q) => updateItem(idx, 'quantity', q)}
                      onRemove={() => removeItem(idx)}
                    />
                    {note && note.quantity === item.quantity && (
                      <p className="mt-1 text-[12px] font-medium text-red-600 dark:text-red-400" role="alert">{note.text}</p>
                    )}
                  </div>
                );
              })}
              {/* Items-only totals line — same wording + weight as the merchant
                  Items step ("N item(s) total"); delivery + coupon land on the
                  later steps. */}
              <div className="mt-3 space-y-1.5 border-t border-gray-100 pt-3 dark:border-slate-700">
                {/* pr-11 (44px) parks the total's figure on the same right edge
                    as the line amounts above it — a CatalogItemRow ends with
                    its p-2.5 card padding (10px) + the ✕ remove button (22px)
                    + gap-3 (12px) before the amount. Mirrors the merchant
                    Items step. */}
                <div className="flex items-center justify-between pr-11">
                  <span className="text-[11px] font-semibold text-gray-700 dark:text-slate-300">{picked.length} item(s) total</span>
                  <span className="text-[15px] font-bold text-gray-900 dark:text-slate-100">{formatMoney(itemsSubtotal, currency)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
        {packageCard}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className={SECTION_CARD_CLASS}>
        <CompactSectionHeader
          title="Delivery details"
          info="A short description helps the driver come prepared."
          iconTone="bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
          icon={documentIcon}
        />
        <label className={LABEL_CLASS}>
          Describe what you're sending<RequiredMark />
        </label>
        <textarea
          rows={5}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={
            currentService.id === 'bike_courier'
              ? 'e.g. A small backpack with a laptop and charger, ~3kg'
              : 'e.g. Two boxes of clothes plus a small chair, ~12kg'
          }
          className={`${INPUT_CLASS} resize-none`}
        />
        <p className="mt-2 text-[12px] text-slate-500 dark:text-slate-400">Include rough size and weight so the driver brings the right gear.</p>
      </div>
      {packageCard}
    </div>
  );
};

export default DetailsStep;
