import React from 'react';
import { TagTooltip, NOTIFY_CUSTOMER_TOOLTIP } from './TagTooltip';

/**
 * Chip size. `md` is the order-detail size (the merchant Tags editor's chip);
 * `sm` is the compact list-surface size used by `TagChips` in the orders grid
 * and card grid. The two are kept as separate documented sizes on purpose —
 * collapsing them onto one would visibly resize every merchant list row.
 */
export type OrderTagChipSize = 'sm' | 'md';

const TAG_CHIP_CLASS: Record<OrderTagChipSize, string> = {
  md: 'inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-violet-50 text-violet-600 rounded-lg border border-violet-200',
  sm: 'px-1.5 py-0.5 text-[11px] font-medium bg-violet-50 text-violet-600 rounded border border-violet-200',
};

const HANDLING_CHIP_CLASS: Record<OrderTagChipSize, string> = {
  md: 'inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-amber-50 text-amber-700 rounded-lg border border-amber-200',
  sm: 'px-1.5 py-0.5 text-[11px] font-medium bg-amber-50 text-amber-700 rounded border border-amber-200',
};

export interface OrderTagsSectionProps {
  /** Reporting tags stored on the order's `tags` field. */
  tags: string[];
  /**
   * Handling flags (Fragile, Temperature sensitive, …) picked in the same
   * wizard "Tags" strip but stored on the order's `handling` field. Pass
   * display labels — callers map raw values through `tagChipLabel` from
   * `components/common/tagCatalog.ts` (same contract as the merchant's
   * `TagEditor`). Rendered amber and read-only on every surface.
   */
  readOnlyTags?: string[];
  /** Chip size — see `OrderTagChipSize`. Defaults to the order-detail size. */
  size?: OrderTagChipSize;
  /**
   * Optional right-hand slot in the header row (the header uses
   * `justify-between` for it). Merchant-only affordance — the read-only
   * customer surface simply doesn't pass one.
   */
  headerAction?: React.ReactNode;
}

/**
 * Read-only Tags section for the order-detail left column: a bare `<div>` (not
 * a card), a `Tags` header row, violet reporting chips, amber handling chips,
 * and a `No tags` placeholder. It ALWAYS renders, so the left column's card
 * rhythm is the same on an order with tags and one without.
 *
 * Chip markup mirrors the merchant Tags editor
 * (`views/dashboard/orders/components/TagChips.tsx`) minus the inline remove
 * button, so the merchant and customer order-detail pages show one chip
 * language.
 */
export const OrderTagsSection: React.FC<OrderTagsSectionProps> = ({
  tags,
  readOnlyTags = [],
  size = 'md',
  headerAction,
}) => {
  // De-dupe: never repeat a handling label already present as a tag.
  const extraReadOnly = readOnlyTags.filter((t) => !tags.includes(t));

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-medium text-gray-500">Tags</span>
        {headerAction}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {tags.map((t) => {
          const chip = <span key={t} className={TAG_CHIP_CLASS[size]}>{t}</span>;
          return t === 'Notify customer'
            ? <TagTooltip key={t} text={NOTIFY_CUSTOMER_TOOLTIP}>{chip}</TagTooltip>
            : chip;
        })}
        {extraReadOnly.map((t) => (
          <span key={`ro-${t}`} title="Parcel handling — edit in the order wizard" className={HANDLING_CHIP_CLASS[size]}>
            {t}
          </span>
        ))}
        {tags.length === 0 && extraReadOnly.length === 0 && <span className="text-[11px] text-gray-300">No tags</span>}
      </div>
    </div>
  );
};

export default OrderTagsSection;
