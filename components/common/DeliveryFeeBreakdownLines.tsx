import React from 'react';
import { formatMoney } from '../../utils/money';

/* ------------------------------------------------------------------ */
/*  DeliveryFeeBreakdownLines — the one breakdown-row renderer         */
/* ------------------------------------------------------------------ */
/*
 * The `{ label, amount }` rows behind a delivery fee were hand-written in
 * several places (the merchant fee card, the customer create-order receipt,
 * the customer order-summary receipt). This is the single renderer for
 * those rows so they never drift.
 *
 * It renders a FRAGMENT of rows (no wrapper) so each caller keeps its own
 * container — a bordered card, a receipt column, an indented sub-list.
 * `variant` only controls the per-row styling to match each surface:
 *   • card    — merchant fee card (11px, semibold amount, dark-mode aware)
 *   • receipt — customer create-order receipt (12px, medium amount)
 *   • nested  — indented breakdown under a receipt line (10px, muted)
 *
 * `showDescriptions` (card variant only) adds a muted one-line explanation
 * under each row so the reader understands WHY that charge is on the bill —
 * derived from the structured label the pricing engine emits, so it needs no
 * extra data. Off by default; opt in where the extra context earns its space
 * (e.g. the Add-order review step). When off, every row renders exactly as
 * before, so existing callers are untouched.
 */

export type FeeBreakdownLine = { label: string; amount: number };

type Variant = 'card' | 'receipt' | 'nested';

interface DeliveryFeeBreakdownLinesProps {
  lines: FeeBreakdownLine[];
  variant?: Variant;
  /** ISO 4217 currency code for formatting amounts. Defaults to 'USD'. */
  currency?: string;
  /** Rendered when there are no lines. Omit to render nothing. */
  emptyLabel?: string;
  /** Card variant only: show a muted "why" subtitle under each row. */
  showDescriptions?: boolean;
  /** Optional node after a given row (e.g. the "Configure in Settings" hint). */
  renderAfterLine?: (line: FeeBreakdownLine, index: number) => React.ReactNode;
}

/**
 * Plain-English explanation for a breakdown row, derived from the structured
 * label `quoteDeliveryFee` produces (`Base rate`, `Distance … km × $…/km`,
 * `Zone: <name>`, `Package size: <name>`, `Surcharge: <name> (<n>%)`). Returns
 * null for anything we don't recognise so the caller simply omits the line.
 * Any name embedded in the label is a merchant-set proper noun, so it is
 * carried through verbatim.
 */
export function describeFeeLine(label: string): string | null {
  if (label === 'Base rate') {
    // Not "Standard starting fee" — that read as the "Standard" delivery
    // type even when the quote was for Express/Parcel/etc.
    return 'Starting fee for this delivery type.';
  }
  if (label === 'Starting fee (fixed)' || label === 'Distance base') {
    // "Distance base" is the pre-rename label kept on already-created
    // orders' stored breakdowns — describe both the same way.
    return 'A fixed amount that applies to every delivery, regardless of distance.';
  }
  if (label.startsWith('Distance ')) {
    // The label may carry the free-km deduction ("… (first 1 km free)";
    // "after" is the pre-rename wording on stored orders) — echo the
    // allowance so the km figure reconciles with the route distance.
    const free = /\((?:first|after) ([\d.]+) km free\)\s*$/.exec(label);
    if (free) {
      return `Charged per kilometer for the route beyond your first ${free[1]} free km.`;
    }
    return 'Charged per kilometer for the route distance.';
  }
  if (label.startsWith('Zone:')) {
    const name = label.slice('Zone:'.length).trim();
    return name
      ? `This drop-off falls inside your "${name}" pricing zone.`
      : 'This drop-off falls inside a priced delivery zone.';
  }
  if (label.startsWith('Package size:')) {
    const name = label.slice('Package size:'.length).trim();
    return name
      ? `Matched to your "${name}" size / weight tier.`
      : 'Matched to a package size / weight tier.';
  }
  if (label.startsWith('Surcharge:')) {
    // Strip a trailing "(25%)" so the name reads cleanly in the sentence.
    const name = label.slice('Surcharge:'.length).replace(/\s*\(\d+%\)\s*$/, '').trim();
    return name
      ? `Extra charge added by your "${name}" rule.`
      : 'Extra charge added by one of your surcharge rules.';
  }
  if (label.startsWith('Discount:')) {
    const name = label.slice('Discount:'.length).replace(/\s*\(\d+%\)\s*$/, '').trim();
    return name
      ? `Discount from your "${name}" rule.`
      : 'Discount from one of your adjustment rules.';
  }
  if (label.startsWith('Overage:')) {
    return "Extra charge for weight or volume beyond this tier's included allowance.";
  }
  return null;
}

const ROW: Record<Variant, string> = {
  card: 'flex items-center justify-between gap-3',
  receipt: 'flex items-center justify-between gap-2',
  nested: 'flex items-center justify-between gap-2 text-[10px] text-gray-400',
};
const LABEL: Record<Variant, string> = {
  card: 'text-[11px] text-gray-600 truncate dark:text-slate-400',
  receipt: 'text-[12px] truncate text-gray-600',
  nested: 'truncate',
};
const AMOUNT: Record<Variant, string> = {
  card: 'text-[11px] font-semibold text-gray-900 shrink-0 dark:text-slate-200',
  receipt: 'text-[12px] shrink-0 tabular-nums font-medium text-gray-800',
  nested: 'shrink-0 tabular-nums',
};

const DeliveryFeeBreakdownLines: React.FC<DeliveryFeeBreakdownLinesProps> = ({
  lines,
  variant = 'card',
  currency = 'USD',
  emptyLabel,
  showDescriptions = false,
  renderAfterLine,
}) => {
  if (lines.length === 0) {
    return emptyLabel ? (
      <p className="text-[11px] text-gray-400 italic dark:text-slate-500">{emptyLabel}</p>
    ) : null;
  }

  const withDescriptions = showDescriptions && variant === 'card';

  return (
    <>
      {lines.map((line, i) => {
        // Only card+opt-in rows carry a "why" subtitle; every other row keeps
        // the exact single-span layout existing callers already rely on.
        const description = withDescriptions ? describeFeeLine(line.label) : null;
        return (
          <React.Fragment key={i}>
            {description ? (
              <div className={`${ROW[variant]} items-start`}>
                <div className="min-w-0">
                  <span className={LABEL[variant]}>{line.label}</span>
                  <p className="mt-0.5 text-[10px] leading-snug text-gray-500 dark:text-slate-400">
                    {description}
                  </p>
                </div>
                <span className={AMOUNT[variant]}>{formatMoney(line.amount, currency)}</span>
              </div>
            ) : (
              <div className={ROW[variant]}>
                <span className={LABEL[variant]}>{line.label}</span>
                <span className={AMOUNT[variant]}>{formatMoney(line.amount, currency)}</span>
              </div>
            )}
            {renderAfterLine?.(line, i)}
          </React.Fragment>
        );
      })}
    </>
  );
};

export default DeliveryFeeBreakdownLines;
