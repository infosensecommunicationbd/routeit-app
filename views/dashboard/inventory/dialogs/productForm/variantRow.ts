import {
  type ApiProductVariant,
  type VariantDraft,
} from '../../../../../services/inventory';

/**
 * Editable representation of a variant inside the form. Mirrors
 * `VariantDraft` but keeps numeric fields as strings while typing
 * (the empty string is meaningful — "no value yet" — while `0` would
 * be a real zero) and adds a stable `key` for React list rendering
 * regardless of whether the variant has a server id yet.
 */
export interface VariantRow {
  key: string;
  id?: number;
  name: string;
  sku: string;
  barcode: string;
  /** Optional variant image URL ('' = none). */
  imageUrl: string;
  price: string;
  cost: string;
  lowStockThreshold: string;
  openingStock: string;
  /** Opening stock per branch, keyed by location id, used when the merchant
   *  is working across all branches. Empty = fall back to `openingStock`
   *  landing in the active branch. */
  openingStockByLocation: Record<number, string>;
  isActive: boolean;
  weight: string;
  weightUnitId: number | null;
  length: string;
  width: string;
  height: string;
  lengthUnitId: number | null;
  /** Attribute value ids attached to this variant. Always a concrete array
   *  in the form (the picker needs something to diff against); the payload
   *  builder decides whether to send it. */
  attributeValueIds: number[];
  _delete?: boolean;
}

let nextKey = 0;
export const newKey = () => `v_${++nextKey}`;

export function emptyVariant(): VariantRow {
  return {
    key: newKey(),
    name: '',
    sku: '',
    barcode: '',
    imageUrl: '',
    price: '',
    cost: '',
    lowStockThreshold: '0',
    openingStock: '0',
    openingStockByLocation: {},
    isActive: true,
    weight: '',
    weightUnitId: null,
    length: '',
    width: '',
    height: '',
    lengthUnitId: null,
    attributeValueIds: [],
  };
}

export function fromApiVariant(v: ApiProductVariant): VariantRow {
  return {
    key: newKey(),
    id: v.id,
    name: v.name ?? '',
    sku: v.sku,
    barcode: v.barcode ?? '',
    imageUrl: v.image_url ?? '',
    price: String(v.price),
    cost: v.cost === null ? '' : String(v.cost),
    lowStockThreshold: String(v.low_stock_threshold),
    openingStock: '0',
    openingStockByLocation: {},
    isActive: v.is_active,
    weight: v.weight === null ? '' : String(v.weight),
    weightUnitId: v.weight_unit_id,
    length: v.length === null ? '' : String(v.length),
    width: v.width === null ? '' : String(v.width),
    height: v.height === null ? '' : String(v.height),
    lengthUnitId: v.length_unit_id,
    attributeValueIds: (v.attributes ?? []).map(a => a.value_id),
  };
}

export function toVariantDraft(row: VariantRow, isEdit: boolean): VariantDraft {
  const num = (s: string): number | null => {
    if (s.trim() === '') return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  };
  const draft: VariantDraft = {
    id: row.id,
    _delete: row._delete,
    name: row.name.trim() || null,
    sku: row.sku.trim(),
    barcode: row.barcode.trim() || null,
    image_url: row.imageUrl.trim() || null,
    price: Number(row.price) || 0,
    cost: num(row.cost),
    low_stock_threshold: Number(row.lowStockThreshold) || 0,
    is_active: row.isActive,
    weight: num(row.weight),
    weight_unit_id: row.weightUnitId,
    length: num(row.length),
    width: num(row.width),
    height: num(row.height),
    length_unit_id: row.lengthUnitId,
    attribute_value_ids: row.attributeValueIds,
  };
  // Opening stock is only meaningful on a brand-new row (no id). On
  // edit-existing variants the merchant uses the stock-adjust dialog
  // — sending `opening_stock` here would be silently ignored by the
  // backend anyway, but we omit it for clarity.
  if (!isEdit || !row.id) {
    // Per-branch wins when the merchant filled any of it in — it is the more
    // specific statement of where the stock actually is. Zero-valued rows are
    // dropped so an untouched branch doesn't journal an opening movement of
    // nothing.
    const perBranch = Object.entries(row.openingStockByLocation ?? {})
      .map(([locationId, qty]) => ({ location_id: Number(locationId), quantity: Number(qty) }))
      .filter(r => Number.isFinite(r.quantity) && r.quantity > 0 && Number.isFinite(r.location_id));

    if (perBranch.length > 0) {
      draft.opening_stock_by_location = perBranch;
    } else {
      const opening = Number(row.openingStock);
      if (Number.isFinite(opening) && opening !== 0) draft.opening_stock = opening;
    }
  }
  return draft;
}
