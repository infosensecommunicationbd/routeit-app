import React from 'react';
import { sectionCardClass } from './tokens';
import { formatMoney } from '../../../utils/money';

/**
 * Coupon entry card shared by the order wizards — the customer storefront
 * Review step and the merchant Add-order Review step render the exact same
 * input + Apply button, applied chip with Remove, and inline error line.
 *
 * Purely presentational: validation lives with the caller (customer flow
 * validates via /customer/coupons/validate, merchant flow via
 * /platform/merchant/loyalty/coupons/validate) and the preview `discount`
 * arrives pre-capped by the caller (customer caps at the delivery fee,
 * merchant caps at the order total — mirroring what the backend charges).
 * The preview is cosmetic either way; the backend re-validates and applies
 * the real discount when the order lands.
 */
interface CouponCardProps {
  couponInput: string;
  /** Receives the raw input value — the card uppercases before calling. */
  onCouponInputChange: (value: string) => void;
  appliedCoupon: { code: string } | null;
  /** Capped preview discount (dollars) shown in the applied chip. */
  discount: number;
  /** Merchant's ISO 4217 currency code — formats the discount chip the same
   *  way the sibling delivery-fee card bills it (falls back to USD). */
  currency?: string;
  couponError: string;
  couponValidating: boolean;
  onApply: () => void;
  onClear: () => void;
}

const CouponCard: React.FC<CouponCardProps> = ({
  couponInput,
  onCouponInputChange,
  appliedCoupon,
  discount,
  currency,
  couponError,
  couponValidating,
  onApply,
  onClear,
}) => (
  <div className={sectionCardClass}>
    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">Coupon code</p>
    {appliedCoupon ? (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 dark:border-emerald-700/40 dark:bg-emerald-900/20">
        <div className="flex min-w-0 items-center gap-2">
          <svg className="h-4 w-4 shrink-0 text-emerald-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
          <span className="truncate text-[12px] font-semibold text-emerald-800 dark:text-emerald-300" data-no-sentence-case="true">
            {appliedCoupon.code} applied · −{formatMoney(discount, currency)}
          </span>
        </div>
        <button type="button" onClick={onClear} className="shrink-0 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 dark:text-emerald-300">
          Remove
        </button>
      </div>
    ) : (
      <>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={couponInput}
            onChange={(e) => onCouponInputChange(e.target.value.toUpperCase())}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onApply(); } }}
            placeholder="Enter a coupon code"
            className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-[13px] font-mono font-semibold uppercase tracking-wider text-gray-900 outline-none transition focus:border-[#2548AB]/40 focus:ring-2 focus:ring-[#2548AB]/15 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={onApply}
            disabled={couponValidating || !couponInput.trim()}
            className="shrink-0 rounded-xl bg-[#2548AB] px-4 py-2.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {couponValidating ? 'Checking…' : 'Apply'}
          </button>
        </div>
        {couponError && <p className="mt-2 text-[11px] font-medium text-rose-600">{couponError}</p>}
      </>
    )}
  </div>
);

export default CouponCard;
