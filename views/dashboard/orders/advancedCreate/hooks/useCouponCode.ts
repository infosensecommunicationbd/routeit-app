import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { validateMerchantCoupon } from '../../../../../services/loyalty';

export interface AppliedCoupon {
  code: string;
  /** Uncapped discount the validate endpoint quoted (dollars). Fallback
   *  when the promo mechanics below are unknown (edit-prefilled coupons
   *  before enrichment). */
  discount: number;
  /** Promo mechanics — cents for `fixed`, basis points for `percent`.
   *  When present, the preview discount is recomputed from these against
   *  the LIVE total (exactly the backend's math), so a percent coupon's
   *  preview and the auto-synced COD amount re-scale as the order grows
   *  or shrinks instead of freezing at apply time. */
  discountType?: 'fixed' | 'percent';
  discountValue?: number;
  /** Which part of the order the coupon targets — the whole total (default)
   *  or the delivery fee only. Drives the base the preview discount is
   *  computed against and capped at. */
  appliesTo?: 'total' | 'delivery_fee';
}

/**
 * Coupon state for the merchant Add-order wizard — mirrors the customer
 * storefront's applyCoupon flow (CustomerCreateOrderModal) but validates
 * through the owner-scoped endpoint against the full order total (items
 * subtotal + delivery fee; merchant items carry real prices, unlike the
 * customer flow where only the delivery fee is billed).
 *
 * The preview discount is cosmetic: the backend re-validates the code
 * against its own recomputed total when the order is created/edited, so a
 * stale preview can never change what's actually charged.
 */
export function useCouponCode({ orderTotal, deliveryFee, selectedCustomerId }: {
  /** Live pre-discount total (items subtotal + effective delivery fee). */
  orderTotal: number;
  /** Live effective delivery fee — the base a `delivery_fee` coupon
   *  discounts against and is capped at. */
  deliveryFee: number;
  /** Numeric id of the selected customer, if any — customer-locked loyalty
   *  coupons only validate for their owner. Undefined for walk-ins. */
  selectedCustomerId: number | undefined;
}) {
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponError, setCouponError] = useState('');
  const [couponValidating, setCouponValidating] = useState(false);

  const applyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) return;
    setCouponValidating(true);
    setCouponError('');
    try {
      const res = await validateMerchantCoupon(code, orderTotal, selectedCustomerId, deliveryFee);
      if (res.valid) {
        setAppliedCoupon({
          code: res.code ?? code,
          discount: res.discount ?? 0,
          discountType: res.discount_type,
          discountValue: res.discount_value,
          appliesTo: res.applies_to,
        });
      } else {
        setAppliedCoupon(null);
        setCouponError(res.message ?? 'That coupon code is invalid.');
      }
    } catch (e) {
      setAppliedCoupon(null);
      setCouponError(e instanceof Error ? e.message : "Couldn't check that code. Try again.");
    } finally {
      setCouponValidating(false);
    }
  };

  const clearCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError('');
  };

  // Switching AWAY from a selected customer drops the applied coupon — it may
  // be locked to that customer, so it must be re-applied (and re-validated)
  // for the new one. Moving FROM walk-in TO a customer keeps it: a coupon
  // that validated with no customer attached can't be customer-locked. That
  // asymmetry also makes edit-mode prefill race-safe — the async customer
  // list landing after the coupon seed arrives as walk-in → customer, which
  // never clears. The create/update backend re-check is the backstop.
  const prevCustomerRef = useRef(selectedCustomerId);
  useEffect(() => {
    const prev = prevCustomerRef.current;
    prevCustomerRef.current = selectedCustomerId;
    if (prev === undefined || prev === selectedCustomerId) return;
    setAppliedCoupon((p) => (p ? null : p));
    setCouponError('');
  }, [selectedCustomerId]);

  // Edit-prefilled coupons arrive as a bare {code, discount} snapshot (the
  // order stores only the absolute amount). Enrich them ONCE with the promo
  // mechanics so percent codes re-scale against a changed total during the
  // edit. Failures (endpoint unreachable, or a consumed single-use loyalty
  // code that no longer validates) keep the absolute fallback — never drop
  // the chip, since the backend's unchanged-code path preserves the coupon
  // regardless.
  const enrichAttemptedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!appliedCoupon || appliedCoupon.discountType !== undefined) return;
    const code = appliedCoupon.code;
    if (enrichAttemptedRef.current.has(code)) return;
    enrichAttemptedRef.current.add(code);
    validateMerchantCoupon(code, orderTotal, selectedCustomerId, deliveryFee)
      .then((res) => {
        if (!res.valid) return;
        setAppliedCoupon((prev) => (prev && prev.code === code
          ? { ...prev, discountType: res.discount_type, discountValue: res.discount_value, appliesTo: res.applies_to }
          : prev));
      })
      .catch(() => { /* keep the absolute fallback */ });
    // Deliberately NOT keyed on orderTotal — this is a one-shot mechanics
    // fetch; the amount itself is recomputed locally below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedCoupon, selectedCustomerId]);

  // Preview recomputed against the LIVE total with the backend's exact math
  // (snap to integer cents, floor percent, cap at total) so the number the
  // merchant sees — and the COD amount that follows it — matches what the
  // server will charge. Falls back to the capped apply-time snapshot when
  // the mechanics are unknown.
  const couponDiscount = (() => {
    if (!appliedCoupon) return 0;
    // A delivery_fee coupon is measured against and capped at the delivery
    // fee; a total coupon against the whole order — mirroring the backend.
    const base = appliedCoupon.appliesTo === 'delivery_fee' ? deliveryFee : orderTotal;
    const baseCents = Math.round(base * 100);
    if (appliedCoupon.discountType === 'percent' && appliedCoupon.discountValue !== undefined) {
      return Math.min(Math.floor(baseCents * (appliedCoupon.discountValue / 10000)), baseCents) / 100;
    }
    if (appliedCoupon.discountType === 'fixed' && appliedCoupon.discountValue !== undefined) {
      return Math.min(appliedCoupon.discountValue, baseCents) / 100;
    }
    return Math.min(appliedCoupon.discount, base);
  })();
  const orderTotalDue = Math.max(0, orderTotal - couponDiscount);

  return {
    couponInput,
    setCouponInput,
    appliedCoupon,
    setAppliedCoupon: setAppliedCoupon as Dispatch<SetStateAction<AppliedCoupon | null>>,
    couponError,
    setCouponError,
    couponValidating,
    applyCoupon,
    clearCoupon,
    couponDiscount,
    orderTotalDue,
  };
}

export type CouponCodeGroup = ReturnType<typeof useCouponCode>;
