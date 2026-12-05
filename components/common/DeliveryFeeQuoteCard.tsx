import React from 'react';
import { MAX_DELIVERY_FEE } from '../../services/orders';
import type { DeliveryQuoteResult } from '../../services/settings';
import DeliveryFeeBreakdownLines from './DeliveryFeeBreakdownLines';
import { formatMoney, currencySymbol } from '../../utils/money';

/* ------------------------------------------------------------------ */
/*  DeliveryFeeQuoteCard — the single "Calculated fee" view           */
/* ------------------------------------------------------------------ */
/*
 * One presentational card for a delivery-fee quote, rendered in BOTH the
 * Settings → Delivery rates preview and the Add order pricing summary so
 * the fee reads identically everywhere. The computing engine
 * (`quoteDeliveryFee`) already lives in one place; this unifies the
 * presentation of its `{ fee, breakdown }` result.
 *
 *   • Read-only mode (Settings): a big "$X.XX" headline + breakdown.
 *   • Editable mode (Add order): the headline becomes a typeable override
 *     with a reset affordance; the breakdown hides while overridden so the
 *     lines always reconcile with the number shown.
 */

interface DeliveryFeeQuoteCardProps {
  /** Live computed fee from the pricing engine. */
  fee: number;
  /** Line items behind the fee. Same shape both surfaces already produce. */
  breakdown: DeliveryQuoteResult['breakdown'];
  /** Show the loading line instead of a fee (rules not loaded yet). */
  loading?: boolean;
  /** Copy for the "no charges apply" case. */
  emptyLabel?: string;
  /** Copy for the loading case. */
  loadingLabel?: string;
  /** Turn the fee headline into an editable per-order override. */
  editable?: boolean;
  /** Current override; `undefined` = using the live fee. */
  overrideValue?: number;
  /** Called with a parsed number, or `undefined` to clear the override. */
  onOverrideChange?: (value: number | undefined) => void;
  /** Called to drop the override back to the live quote. */
  onReset?: () => void;
  /** Extra content pinned to the bottom (e.g. the "Edit rates" link). */
  footer?: React.ReactNode;
  /** Show a muted "why" subtitle under each breakdown row so the reader
   *  understands what each charge is for. Off by default. */
  explainLines?: boolean;
  /** Suppress the per-line breakdown entirely — for surfaces that show the
   *  itemized lines elsewhere (the Add-order Review card: the lines live once,
   *  on the Options step) and only need the fee figure here. */
  hideBreakdown?: boolean;
  /** Heading shown above the fee. Defaults to "Calculated fee"; the Add-order
   *  review passes "Delivery fee" so the charge is named explicitly there. */
  label?: string;
  /** True while a fresh server quote is in flight — shows a muted
   *  "Updating…" hint so the number settling a moment later reads as a
   *  refresh rather than a glitch. */
  refreshing?: boolean;
  /** ISO currency code for every figure shown. Defaults to USD so existing
   *  callers are unaffected; surfaces that know the merchant's configured
   *  currency (Add order, Delivery-rates preview) pass it so the fee reads in
   *  the same currency as the rest of that surface. */
  currency?: string;
  className?: string;
}

const DeliveryFeeQuoteCard: React.FC<DeliveryFeeQuoteCardProps> = ({
  fee,
  breakdown,
  loading = false,
  emptyLabel = 'No charges apply with these inputs.',
  loadingLabel = 'Loading rules to compute the fee…',
  editable = false,
  overrideValue,
  onOverrideChange,
  onReset,
  footer,
  explainLines = false,
  hideBreakdown = false,
  label = 'Calculated fee',
  refreshing = false,
  currency = 'USD',
  className = '',
}) => {
  const isOverridden = editable && overrideValue !== undefined;
  const symbol = currencySymbol(currency);
  // While the merchant is typing, the field shows their raw keystrokes and
  // NOT the 2-dp format. A controlled value of `.toFixed(2)` rewrites the DOM
  // string mid-keystroke ("0.005" → "0.01"), and React parks the caret at the
  // end of any string it had to rewrite — so at $0.00 every character typed
  // bounced the cursor to the end and the amount could never be corrected in
  // place. `null` means "not editing"; the formatted value takes over on blur.
  const [draft, setDraft] = React.useState<string | null>(null);
  // Editable mode hides the breakdown while overridden so the lines never
  // disagree with the typed-in number; hideBreakdown suppresses it outright.
  const showBreakdown = !hideBreakdown && (!editable || overrideValue === undefined);

  return (
    <div
      className={`rounded-xl border border-gray-200 bg-white p-4 flex flex-col dark:border-slate-700 dark:bg-slate-900/40 ${className}`}
    >
      {loading ? (
        <p className="text-[11px] text-gray-400 italic dark:text-slate-500">{loadingLabel}</p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              {label}
              {refreshing && (
                <span className="ml-1.5 font-normal normal-case italic text-gray-400 dark:text-slate-500">Updating…</span>
              )}
            </p>
            {isOverridden && onReset && (
              <button
                type="button"
                onClick={() => { setDraft(null); onReset?.(); }}
                className="text-[10px] font-medium text-[#2548AB] hover:text-[#1a3278]"
                title={`Reset to ${formatMoney(fee, currency)} live quote`}
              >
                Reset
              </button>
            )}
          </div>

          {editable ? (
            <div className="mt-1 flex items-baseline gap-0.5">
              <span className="text-[26px] font-bold text-gray-900 leading-none dark:text-slate-100">{symbol}</span>
              <input
                type="text"
                inputMode="decimal"
                value={draft ?? (overrideValue ?? fee).toFixed(2)}
                onChange={(e) => {
                  // Digits and a single dot, at most 2 decimals — the same
                  // cleaner the Cash amount field uses. `type="text"` rather
                  // than `number` because a number input reports "" for a
                  // half-typed "4.", which would wipe the draft mid-decimal.
                  const raw = e.target.value.replace(/[^\d.]/g, '');
                  const dot = raw.indexOf('.');
                  const cleaned = dot === -1
                    ? raw
                    : raw.slice(0, dot + 1) + raw.slice(dot + 1).replace(/\./g, '').slice(0, 2);
                  setDraft(cleaned);
                  const next = parseFloat(cleaned);
                  // Clamp to the backend's cap so a typed fee can't 422 the
                  // whole order at submit time. An empty/unparseable field
                  // clears the override back to the live quote.
                  onOverrideChange?.(Number.isFinite(next) && next >= 0
                    ? Math.min(next, MAX_DELIVERY_FEE)
                    : undefined);
                }}
                // Blur hands the field back to the formatter, so a committed
                // "4" settles as "4.00" (and a clamped entry shows its cap).
                onBlur={() => setDraft(null)}
                aria-label="Delivery fee"
                className="w-28 bg-transparent text-[26px] font-bold text-gray-900 leading-none border-b border-dashed border-gray-300 focus:outline-none focus:border-[#2548AB] dark:text-slate-100 dark:border-slate-600"
              />
            </div>
          ) : (
            <p className="mt-1 text-[26px] font-bold text-gray-900 leading-none dark:text-slate-100">
              {formatMoney(fee, currency)}
            </p>
          )}

          {showBreakdown && (
            <div className="mt-3 space-y-1 border-t border-gray-100 pt-3 dark:border-slate-700">
              <DeliveryFeeBreakdownLines variant="card" lines={breakdown} emptyLabel={emptyLabel} showDescriptions={explainLines} currency={currency} />
            </div>
          )}

          {footer && <div className="mt-3">{footer}</div>}
        </>
      )}
    </div>
  );
};

export default DeliveryFeeQuoteCard;
