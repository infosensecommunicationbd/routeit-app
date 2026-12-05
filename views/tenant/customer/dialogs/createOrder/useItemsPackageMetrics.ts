import { useEffect, useMemo, useState } from 'react';
import { WEIGHT_UNIT_TO_KG } from '../../../../dashboard/orders/advancedCreate/constants';
import type { CustomerOrderItemDraft } from './publicTypes';

interface Args {
  show: boolean;
  items: CustomerOrderItemDraft[];
  measurementMode: 'weight' | 'dimensions' | 'both';
  weightUnit: string;
  setPackageWeightInput: (v: string) => void;
  setPackageLengthCm: (v: string) => void;
  setPackageWidthCm: (v: string) => void;
  setPackageHeightCm: (v: string) => void;
}

/**
 * Auto-fills the customer wizard's package-details card from the picked catalog
 * items — the storefront parity of the merchant wizard's item-driven weight +
 * bounding box (see `views/dashboard/orders/advancedCreate/hooks/useOrderItems`).
 *
 * Unlike the merchant hook this one converts nothing: the customer catalog
 * sends each variant's weight and dimensions already in kilograms and
 * centimetres, and `addCatalogItem` carries those. It used to fetch the units
 * list to convert the merchant's raw values itself, but that list is
 * merchant-only — the request failed on every wizard open and every number was
 * then read as kg / cm whatever unit it was saved in.
 *
 * The package input state (weight/L/W/H strings) lives in the parent modal; this
 * hook owns only the derived item metrics, the manual-override flags, and the
 * two effects that push auto values into the parent's setters. A customer who
 * types their own weight/dimensions flips the matching flag so the auto-fill
 * stands down (and the DetailsStep offers a "Reset to auto" link).
 */
export function useItemsPackageMetrics({
  show,
  items,
  measurementMode,
  weightUnit,
  setPackageWeightInput,
  setPackageLengthCm,
  setPackageWidthCm,
  setPackageHeightCm,
}: Args) {
  // Flips on the moment the customer types their own weight / edits a dimension
  // (and off again when they clear the weight), so the item auto-fill knows to
  // stand down. Reset when the modal closes so a fresh order re-auto-fills.
  const [weightManuallyEdited, setWeightManuallyEdited] = useState(false);
  const [dimensionsManuallyEdited, setDimensionsManuallyEdited] = useState(false);
  useEffect(() => {
    if (!show) {
      setWeightManuallyEdited(false);
      setDimensionsManuallyEdited(false);
    }
  }, [show]);

  // Sum the picked items' weights (kg) × quantity. This figure is sent as the
  // package weight while the field is auto-filled, so it is trimmed to the six
  // decimals the catalog itself carries: that drops float noise (0.1 × 3 is
  // 0.30000000000000004, which would miss a tier that includes 0.3 kg)
  // without rounding away anything real.
  const itemsWeightKg = useMemo(() => {
    const sum = items.reduce(
      (total, it) => (it.weight == null ? total : total + it.weight * (it.quantity || 0)),
      0,
    );
    return Math.round(sum * 1e6) / 1e6;
  }, [items]);

  // Bounding box: the largest L / W / H (cm) across every item that carries
  // dimensions. Summing lengths isn't physically meaningful, so the parcel is
  // sized to fit the biggest item in each direction. Null when no item has any
  // dimension (so auto-fill clears).
  const itemsDimensionsCm = useMemo(() => {
    let maxL = 0, maxW = 0, maxH = 0, hasAny = false;
    for (const it of items) {
      const l = it.length ?? 0;
      const w = it.width ?? 0;
      const h = it.height ?? 0;
      if (l > 0 || w > 0 || h > 0) hasAny = true;
      if (l > maxL) maxL = l;
      if (w > maxW) maxW = w;
      if (h > maxH) maxH = h;
    }
    return hasAny ? { length: maxL, width: maxW, height: maxH } : null;
  }, [items]);

  // Auto-fill the package weight from the items unless the customer set it by
  // hand. Respects the measurement mode (skip when the weight field is hidden).
  // The two-decimal rounding is for the field only — what is sent is
  // `itemsWeightKg` itself (see `derivePackageMetrics`).
  useEffect(() => {
    if (weightManuallyEdited || measurementMode === 'dimensions') return;
    if (itemsWeightKg > 0) {
      const display = itemsWeightKg / (WEIGHT_UNIT_TO_KG[weightUnit as keyof typeof WEIGHT_UNIT_TO_KG] ?? 1);
      setPackageWeightInput(String(Math.round(display * 100) / 100));
    } else {
      setPackageWeightInput('');
    }
    // setPackageWeightInput is a stable useState setter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsWeightKg, weightManuallyEdited, measurementMode, weightUnit]);

  // Auto-fill the package dimensions from the items' bounding box unless the
  // customer set them by hand. Skips when the fields are hidden (weight-only).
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsDimensionsCm, dimensionsManuallyEdited, measurementMode]);

  return {
    itemsWeightKg,
    itemsDimensionsCm,
    weightManuallyEdited,
    setWeightManuallyEdited,
    dimensionsManuallyEdited,
    setDimensionsManuallyEdited,
  };
}
