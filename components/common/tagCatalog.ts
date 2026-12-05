// Single source for the order/customer tag vocabulary. Both the Add-order
// wizard (per-order handling codes + reporting tags) and the customer profile
// (default tags that prefill a new order) render the SAME chip set from here,
// so the two surfaces never drift. Previously these lived only in
// advancedCreate/constants; that file now re-exports from here.

export type ChipKind = 'handling' | 'tag';

/** Reporting flags — free-form tags visible on the order, used for filtering
 *  and the notify-customer / return-if-away behaviours. */
export const REPORTING_TAGS = [
  'Perishable',
  'Heavy',
  'Gift',
  'Notify customer',
  'Return if away',
];

/** Structured parcel-handling codes — the backend `handling` enum. On an order
 *  these travel as their own field (not in `tags`) so downstream systems can
 *  branch on handling without parsing free text. */
export const HANDLING_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'fragile',        label: 'Fragile' },
  { value: 'keep_upright',   label: 'Keep upright' },
  { value: 'temp_sensitive', label: 'Temperature sensitive' },
  { value: 'no_stack',       label: 'Do not stack' },
];

/** Unified chip strip: handling codes first, then reporting tags. `kind` lets
 *  the order wizard write each chip to the correct state slice. */
export const TAG_CHIPS: Array<{ value: string; label: string; kind: ChipKind }> = [
  ...HANDLING_OPTIONS.map((h) => ({ value: h.value, label: h.label, kind: 'handling' as const })),
  ...REPORTING_TAGS.map((t) => ({ value: t, label: t, kind: 'tag' as const })),
];

/** Handling chip values, for splitting a customer's flat tag list back into the
 *  order's separate handling vs reporting slices during prefill. */
export const HANDLING_VALUES = HANDLING_OPTIONS.map((h) => h.value);

/** Display label for a stored chip value (handling value or reporting tag);
 *  falls back to the raw value for custom tags. */
export const tagChipLabel = (value: string): string =>
  TAG_CHIPS.find((c) => c.value === value)?.label ?? value;

/** Whether a value is one of the built-in preset chips (vs a custom tag). */
export const isPresetTag = (value: string): boolean =>
  TAG_CHIPS.some((c) => c.value === value);
