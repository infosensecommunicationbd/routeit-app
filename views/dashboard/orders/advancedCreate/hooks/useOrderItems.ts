import { useEffect, useMemo, useState } from 'react';
import type { CatalogPick } from '../../components/CatalogPickerModal';
import { fetchUnits, type ApiUnit } from '../../../../../services/inventory';
import {
  WEIGHT_UNIT_TO_KG,
  WEIGHT_UNIT_PRECISION,
  WEIGHT_UNIT_STORAGE_KEY,
  isWeightUnit,
} from '../constants';
import type { WeightUnit } from '../types';
import { parsePositive } from '../helpers';

/**
 * Line items + package metrics for the create-order wizard — order items
 * (catalog picks + custom rows), the measurement-mode weight/dimensions
 * inputs, and the derived submit-time package figures. Moved verbatim out
 * of AdvancedCreateOrderView; `isEditMode` seeds `weightManuallyEdited` so
 * a loaded order's weight is never clobbered by the items auto-fill.
 */
export function useOrderItems(isEditMode: boolean) {
  // Order line items. The `product_id` / `product_variant_id` / `sku`
  // fields are carried through when the merchant picks an item from
  // the inline catalog panel so a future backend migration can decrement
  // stock on order create and surface a product link on order detail.
  // Free-text items leave those fields undefined.
  const [orderItems, setOrderItems] = useState<Array<{
    name: string;
    description: string;
    quantity: number;
    price: number;
    image?: string;
    product_id?: number;
    product_variant_id?: number;
    sku?: string;
    // On-hand stock captured from the catalog pick so the items list can
    // flag when the merchant orders more than is available. Undefined for
    // custom items and for lines hydrated from an existing order (no live
    // stock context).
    on_hand_quantity?: number;
    // Per-unit weight + unit id copied from the picked catalog variant; auto-sums
    // into the package weight to drive the weight-based delivery-fee tier.
    weight?: number | null;
    weightUnitId?: number | null;
    // Per-item physical dimensions + shared length unit id copied from the
    // picked catalog variant. These feed the package bounding box (max of each
    // side across all items, normalized to cm) — see `itemsDimensionsCm`.
    // Custom rows leave them undefined and contribute nothing.
    length?: number | null;
    width?: number | null;
    height?: number | null;
    lengthUnitId?: number | null;
    // Start empty — catalog-first; rows appear after a pick or custom add.
  }>>([]);

  // Compact package details — replaces the older Order origin / volume
  // inputs. The measurement-mode pill controls which inputs render so
  // a parcel that only has a weight on the label doesn't force the
  // merchant to leave three dimension fields blank, and a documents
  // envelope where only L×W×H matter doesn't show a noisy weight box.
  // Volume in liters is computed from L×W×H (cm³ ÷ 1000) at submit so
  // the pricing engine still gets a size signal without a separate field.
  const [measurementMode, setMeasurementMode] = useState<'weight' | 'dimensions' | 'both'>('weight');
  // Raw weight as the merchant typed it, in `weightUnit`. Converted to kg
  // at submit time — the backend only ever sees kilograms.
  const [packageWeightInput, setPackageWeightInput] = useState<string>('');
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(() => {
    if (typeof window === 'undefined') return 'kg';
    const stored = window.localStorage.getItem(WEIGHT_UNIT_STORAGE_KEY);
    return isWeightUnit(stored) ? stored : 'kg';
  });
  // The package weight auto-fills from the picked catalog items' weights (see
  // `itemsWeightKg` below). `weightManuallyEdited` flips on the moment the
  // merchant types their own weight (and back off if they clear it), and starts
  // "on" in edit mode so a loaded order's weight is never clobbered. The units
  // map normalizes each variant's weight (any unit) to kg for the sum.
  const [weightManuallyEdited, setWeightManuallyEdited] = useState<boolean>(isEditMode);
  const [weightUnitsById, setWeightUnitsById] = useState<Map<number, ApiUnit>>(() => new Map());
  const [kgBaseFactor, setKgBaseFactor] = useState<number>(1);
  useEffect(() => {
    fetchUnits('weight')
      .then(({ units }) => {
        setWeightUnitsById(new Map(units.map((u) => [u.id, u])));
        const kg = units.find((u) => u.code === 'kg');
        if (kg && kg.to_base_factor) setKgBaseFactor(kg.to_base_factor);
      })
      .catch(() => { /* no units → catalog items just won't auto-fill the weight */ });
  }, []);
  // Length units mirror the weight-units setup: the map normalizes each
  // variant's dimensions (any unit) to cm for the bounding-box math, and
  // `cmBaseFactor` is the cm row's factor into the length base unit.
  const [lengthUnitsById, setLengthUnitsById] = useState<Map<number, ApiUnit>>(() => new Map());
  const [cmBaseFactor, setCmBaseFactor] = useState<number>(1);
  useEffect(() => {
    fetchUnits('length')
      .then(({ units }) => {
        setLengthUnitsById(new Map(units.map((u) => [u.id, u])));
        const cm = units.find((u) => u.code === 'cm');
        if (cm && cm.to_base_factor) setCmBaseFactor(cm.to_base_factor);
      })
      .catch(() => { /* no units → catalog items just won't auto-fill dimensions */ });
  }, []);
  const [packageLengthCm, setPackageLengthCm] = useState<string>('');
  const [packageWidthCm, setPackageWidthCm] = useState<string>('');
  const [packageHeightCm, setPackageHeightCm] = useState<string>('');
  // Dimensions auto-fill from the picked items' bounding box (see
  // `itemsDimensionsCm`) exactly like the weight does. Flips on the moment the
  // merchant edits any of L/W/H by hand so the auto-fill stands down, and starts
  // "on" in edit mode so a loaded order's dimensions are never clobbered.
  const [dimensionsManuallyEdited, setDimensionsManuallyEdited] = useState<boolean>(isEditMode);
  const [packageType, setPackageType] = useState<string>('');
  // Structured handling codes the backend understands. Lives on its
  // own multi-select now (used to be folded into the Tags list which
  // mixed reporting tags with handling instructions). The four codes
  // here mirror the backend `handling` enum.
  const [handling, setHandling] = useState<string[]>([]);

  /** Switch the measurement mode. Every typed value is preserved across
   *  switches so toggling Weight ⇄ Dimensions ⇄ Both never discards what the
   *  merchant entered. Hidden values can't sneak into the payload — the
   *  submit build gates weight_kg / L·W·H / volume_l by measurementMode
   *  (useOrderSubmit) — and the live fee quote is gated the same way at its
   *  call site (useAdvancedCreateOrder), so nothing needs clearing here. (The
   *  old clear-on-switch also stranded `weightManuallyEdited` on over an empty
   *  field, wedging auto-from-items off; not touching state avoids that too.) */
  const changeMeasurementMode = (mode: 'weight' | 'dimensions' | 'both') => {
    setMeasurementMode(mode);
  };

  /** Switch the weight unit. The user's typed value is converted so it
   *  represents the same physical mass in the new unit (2.5 kg → 5.51 lb),
   *  with trailing zeros trimmed. The choice is persisted across orders. */
  const handleWeightUnitChange = (next: WeightUnit) => {
    if (next === weightUnit) return;
    const current = parseFloat(packageWeightInput);
    if (Number.isFinite(current) && current > 0) {
      const kg = current * WEIGHT_UNIT_TO_KG[weightUnit];
      const converted = kg / WEIGHT_UNIT_TO_KG[next];
      const fixed = converted.toFixed(WEIGHT_UNIT_PRECISION[next]);
      // Trim "5.50" → "5.5" but leave "5" alone.
      setPackageWeightInput(fixed.includes('.') ? fixed.replace(/0+$/, '').replace(/\.$/, '') : fixed);
    }
    setWeightUnit(next);
    try { window.localStorage.setItem(WEIGHT_UNIT_STORAGE_KEY, next); } catch { /* ignore */ }
  };

  const addOrderItem = () => setOrderItems(prev => [...prev, { name: '', description: '', quantity: 1, price: 0 }]);

  /**
   * Insert (or fill) an order line from a catalog pick. Picking a
   * variant that's already in the list bumps that row's quantity by 1
   * instead of adding a duplicate line. Otherwise the first blank row
   * in the list is reused so a freshly-opened form picking one product
   * doesn't end up with an empty row trailing the picked one; further
   * distinct picks append additional rows.
   */
  const handleCatalogPick = (pick: CatalogPick) => {
    const { product, variant } = pick;
    const variantSuffix = variant.name?.trim() ? ` · ${variant.name}` : '';
    const newRow = {
      name: `${product.name}${variantSuffix}`,
      description: product.description ?? '',
      quantity: 1,
      price: Number(variant.price) || 0,
      image: variant.image_url ?? product.image_url ?? undefined,
      product_id: product.id,
      product_variant_id: variant.id,
      sku: variant.sku,
      on_hand_quantity: variant.on_hand_quantity,
      weight: variant.weight,
      weightUnitId: variant.weight_unit_id,
      length: variant.length,
      width: variant.width,
      height: variant.height,
      lengthUnitId: variant.length_unit_id,
    };
    setOrderItems(prev => {
      const existingIdx = prev.findIndex(it => it.product_variant_id === variant.id);
      if (existingIdx >= 0) {
        // Picking it again adds one — unless that would pass what's on hand.
        // Never LOWERS the line: an edited order's own units are already
        // deducted, so live stock can read below its current quantity.
        const stock = variant.on_hand_quantity;
        return prev.map((it, i) =>
          i === existingIdx
            ? { ...it, quantity: typeof stock === 'number' && it.quantity + 1 > stock ? it.quantity : it.quantity + 1 }
            : it,
        );
      }
      const firstBlankIdx = prev.findIndex(it =>
        !it.name.trim() && !it.product_id && !it.product_variant_id,
      );
      if (firstBlankIdx >= 0) {
        return prev.map((it, i) => i === firstBlankIdx ? newRow : it);
      }
      return [...prev, newRow];
    });
  };
  const removeOrderItem = (index: number) => {
    // Removing the last row returns to the catalog-first empty state.
    setOrderItems(prev => prev.filter((_, i) => i !== index));
  };
  const updateOrderItem = (index: number, field: string, value: string | number | null) => {
    setOrderItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };
  // Read a user-picked file as a data URL so it can ride along in the
  // create-order payload without a separate upload round-trip. Capped at
  // 5 MB so a 12 MP phone JPEG doesn't bloat the JSON; oversized picks
  // are quietly ignored and the input is reset so the merchant can pick
  // a smaller file. Backends that want CDN-hosted images can swap the
  // data URL out for an upload URL on read.
  const ORDER_ITEM_IMAGE_MAX_BYTES_LOCAL = 5 * 1024 * 1024;
  const setOrderItemImage = (index: number, image: string | undefined) => {
    setOrderItems(prev => prev.map((item, i) => i === index ? { ...item, image } : item));
  };
  const handleOrderItemImageFile = (index: number, file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    if (file.size > ORDER_ITEM_IMAGE_MAX_BYTES_LOCAL) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result;
      if (typeof result === 'string') setOrderItemImage(index, result);
    };
    reader.readAsDataURL(file);
  };

  // Parse package metrics once. We only forward truthy values to the
  // quote engine + the API; an empty input means "skip this dimension"
  // rather than "match against zero". Weight is forwarded only when
  // the merchant has opted into a mode that includes it; volume is
  // derived from L×W×H (cm³ ÷ 1000) when all three dimensions are set.
  // parsePositive is imported from ./advancedCreate/helpers.
  // Each measurement is independent and optional — the merchant fills in
  // whatever they have on hand and the rest stays unset.
  // Sum the picked catalog items' weights (normalized to kg) × quantity.
  // Recomputes when the units map loads, so an early pick still counts once
  // units arrive. Custom rows without a weight contribute nothing.
  const itemsWeightKg = useMemo(
    () =>
      orderItems.reduce((sum, it) => {
        if (it.weight == null) return sum;
        const unit = it.weightUnitId != null ? weightUnitsById.get(it.weightUnitId) : undefined;
        const kg = unit ? (it.weight * unit.to_base_factor) / kgBaseFactor : it.weight;
        return sum + kg * (it.quantity || 0);
      }, 0),
    [orderItems, weightUnitsById, kgBaseFactor],
  );
  // Auto-fill the package weight from the items unless the merchant set it by
  // hand. Respects the measurement mode (skip when the weight field is hidden).
  useEffect(() => {
    if (weightManuallyEdited || measurementMode === 'dimensions') return;
    if (itemsWeightKg > 0) {
      const display = itemsWeightKg / WEIGHT_UNIT_TO_KG[weightUnit];
      setPackageWeightInput(String(Math.round(display * 100) / 100));
    } else {
      setPackageWeightInput('');
    }
  }, [itemsWeightKg, weightManuallyEdited, measurementMode, weightUnit]);

  // Bounding box for the added items: the largest L / W / H across every item
  // that carries dimensions, each normalized to cm. Summing lengths isn't
  // physically meaningful, so the parcel is sized to fit the biggest item in
  // each direction; quantity doesn't grow a single box's outer dimensions.
  // Returns null when no item has any dimension so auto-fill can clear the
  // fields (mirrors `itemsWeightKg > 0`).
  const itemsDimensionsCm = useMemo(() => {
    const toCm = (value: number | null | undefined, lengthUnitId: number | null | undefined) => {
      if (value == null) return 0;
      const unit = lengthUnitId != null ? lengthUnitsById.get(lengthUnitId) : undefined;
      return unit ? (value * unit.to_base_factor) / cmBaseFactor : value;
    };
    let maxL = 0, maxW = 0, maxH = 0, hasAny = false;
    for (const it of orderItems) {
      const l = toCm(it.length, it.lengthUnitId);
      const w = toCm(it.width, it.lengthUnitId);
      const h = toCm(it.height, it.lengthUnitId);
      if (l > 0 || w > 0 || h > 0) hasAny = true;
      if (l > maxL) maxL = l;
      if (w > maxW) maxW = w;
      if (h > maxH) maxH = h;
    }
    return hasAny ? { length: maxL, width: maxW, height: maxH } : null;
  }, [orderItems, lengthUnitsById, cmBaseFactor]);

  // Auto-fill the package dimensions from the items' bounding box unless the
  // merchant set them by hand. Skips when the dimensions fields are hidden
  // (weight-only mode). A zero side stays blank rather than showing "0".
  useEffect(() => {
    if (dimensionsManuallyEdited || measurementMode === 'weight') return;
    if (itemsDimensionsCm) {
      const fmt = (n: number) => (n > 0 ? String(Math.round(n * 100) / 100) : '');
      setPackageLengthCm(fmt(itemsDimensionsCm.length));
      setPackageWidthCm(fmt(itemsDimensionsCm.width));
      setPackageHeightCm(fmt(itemsDimensionsCm.height));
    } else {
      setPackageLengthCm('');
      setPackageWidthCm('');
      setPackageHeightCm('');
    }
  }, [itemsDimensionsCm, dimensionsManuallyEdited, measurementMode]);

  const submittedWeightKg = useMemo(() => {
    const n = parsePositive(packageWeightInput);
    return n === undefined ? undefined : n * WEIGHT_UNIT_TO_KG[weightUnit];
  }, [packageWeightInput, weightUnit]);
  const submittedLengthCm = useMemo(() => parsePositive(packageLengthCm), [packageLengthCm]);
  const submittedWidthCm = useMemo(() => parsePositive(packageWidthCm), [packageWidthCm]);
  const submittedHeightCm = useMemo(() => parsePositive(packageHeightCm), [packageHeightCm]);
  const submittedVolumeL = useMemo(() => {
    if (
      submittedLengthCm === undefined ||
      submittedWidthCm === undefined ||
      submittedHeightCm === undefined
    ) {
      return undefined;
    }
    return (submittedLengthCm * submittedWidthCm * submittedHeightCm) / 1000;
  }, [submittedLengthCm, submittedWidthCm, submittedHeightCm]);

  const itemsSubtotal = useMemo(
    () => orderItems.reduce((sum, i) => sum + i.quantity * i.price, 0),
    [orderItems],
  );

  return {
    orderItems, setOrderItems,
    addOrderItem, handleCatalogPick, removeOrderItem, updateOrderItem,
    handleOrderItemImageFile,
    measurementMode, setMeasurementMode, changeMeasurementMode,
    packageWeightInput, setPackageWeightInput,
    weightUnit, setWeightUnit, handleWeightUnitChange,
    weightManuallyEdited, setWeightManuallyEdited,
    packageLengthCm, setPackageLengthCm,
    packageWidthCm, setPackageWidthCm,
    packageHeightCm, setPackageHeightCm,
    dimensionsManuallyEdited, setDimensionsManuallyEdited,
    packageType, setPackageType,
    handling, setHandling,
    itemsWeightKg,
    itemsDimensionsCm,
    submittedWeightKg, submittedLengthCm, submittedWidthCm, submittedHeightCm, submittedVolumeL,
    itemsSubtotal,
  };
}
