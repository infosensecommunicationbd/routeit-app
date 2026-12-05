import React from 'react';
import { formatMoney } from '../../utils/money';
import { resolveImageUrl } from '../../services/inventory';
import DeliveryFeeBreakdownLines, { type FeeBreakdownLine } from './DeliveryFeeBreakdownLines';

/* ------------------------------------------------------------------ */
/*  OrderItemsSection — the one order "Items + receipt" block          */
/* ------------------------------------------------------------------ */
/*
 * Promoted verbatim from the merchant order-detail
 * `views/dashboard/orders/dialogs/orderDetail/components/ItemsSection.tsx`
 * so the merchant and customer order-detail pages render the same receipt
 * from the same markup. Every class string is byte-identical to that source.
 *
 * Props are PRIMITIVES (never `DummyOrder`) so both surfaces can feed it from
 * their own payload shape:
 *   • merchant → `views/dashboard/orders/.../ItemsSection.tsx` (thin adapter)
 *   • customer → the customer order-details view
 *
 * Two affordances are opt-in and OFF by default, so neither surface inherits
 * the other's behaviour by accident:
 *   • `onProductClick` — merchant-only deep link into the inventory record
 *     (row becomes a button + chevron + focus ring). The customer omits it.
 *   • `tipCents` — customer-only. When supplied (> 0) a `Driver tip` row is
 *     added and the grand total becomes tip-INCLUSIVE, matching what the
 *     customer actually paid. The merchant omits it, so its total stays
 *     tip-exclusive (the tip is a customer→driver transfer).
 */

export interface OrderItemsSectionItem {
  name: string;
  quantity: number;
  price: number;
  /** Free-form description shown beneath the item name. Optional. */
  description?: string | null;
  /** Absolute or `/storage/...` image URL — run through `resolveImageUrl`. */
  image?: string | null;
  /** Catalog linkage; only linked lines become clickable (and only when the
   *  caller supplies `onProductClick`). */
  productId?: number | null;
}

interface OrderItemsSectionProps {
  items: OrderItemsSectionItem[];
  subtotal: number;
  deliveryFee: number;
  deliveryFeeBreakdown?: FeeBreakdownLine[] | null;
  discountAmount?: number | null;
  discountCode?: string | null;
  /** Order total in major units, tip-EXCLUSIVE (the stored order total). */
  total: number;
  /** Already-resolved delivery-type wording for the `Delivery fee (…)` label. */
  deliveryTypeLabel: string;
  /** ISO 4217 currency code (tenant / brand currency) for every amount. */
  currency: string;
  /** Customer-only: when > 0 adds a `Driver tip` row and makes Total tip-inclusive. */
  tipCents?: number | null;
  /** Whether a driver is on the order. False relabels the tip row plain
   *  `Tip` — an order can carry a tip and no driver (a store pickup, or one
   *  closed without anyone assigned), and "Driver tip" then names a person
   *  who isn't there. Defaults to true; only read alongside `tipCents`. */
  hasDriver?: boolean;
  /** Customer-only, for a store pickup: drop the `Delivery fee` row (and its
   *  breakdown) when the fee is zero — nothing was delivered, so a "Delivery
   *  fee … 0.00" line describes a service the order never had. A non-zero
   *  fee still shows. Off by default: the merchant always sees the row. */
  hideZeroDeliveryFee?: boolean;
  /** Merchant-only: makes catalog-linked rows clickable. */
  onProductClick?: (item: OrderItemsSectionItem, index: number) => void;
  /** Tooltip for a clickable row; only used alongside `onProductClick`. */
  productLinkTitle?: string;
}

export const OrderItemsSection: React.FC<OrderItemsSectionProps> = ({
  items,
  subtotal,
  deliveryFee,
  deliveryFeeBreakdown,
  discountAmount,
  discountCode,
  total,
  deliveryTypeLabel,
  currency,
  tipCents,
  hasDriver = true,
  hideZeroDeliveryFee = false,
  onProductClick,
  productLinkTitle,
}) => {
  const tip = tipCents ?? 0;
  const showDeliveryFee = !(hideZeroDeliveryFee && !(deliveryFee > 0));
  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
          <h4 className="text-[13px] font-semibold text-gray-900">Items</h4>
        </div>
        <span className="text-[11px] text-gray-400">{items.length} item{items.length !== 1 ? 's' : ''}</span>
      </div>
      <div className="bg-gray-50 rounded-xl overflow-hidden border border-gray-100">
        <div className="divide-y divide-gray-100">{items.map((item, idx) => {
          // The backend returns the item photo as a relative `/storage/...`
          // path (or an absolute CDN URL); `resolveImageUrl` prefixes the API
          // host so the thumbnail loads regardless of the SPA's origin —
          // matching every other order surface (create wizard, catalog picker).
          const thumb = resolveImageUrl(item.image) ?? item.image ?? null;
          // Catalog-linked lines link through to the product's record when the
          // caller opted in. Free-text / imported lines have no productId — and
          // surfaces that pass no handler at all — stay plain, non-clickable rows.
          const linked = onProductClick != null && item.productId != null;
          const goToProduct = () => onProductClick?.(item, idx);
          return (
          <div
            key={idx}
            role={linked ? 'button' : undefined}
            tabIndex={linked ? 0 : undefined}
            onClick={linked ? goToProduct : undefined}
            onKeyDown={linked ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goToProduct(); } } : undefined}
            title={linked ? productLinkTitle : undefined}
            className={`flex items-center justify-between px-4 py-3 ${linked ? 'cursor-pointer hover:bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-[#2548AB]/30 focus:ring-inset' : ''}`}
          >
            <div className="flex items-center gap-3 min-w-0">
              {/* Thumbnail when the merchant attached a photo, the
                  default box icon otherwise. The image is rendered at
                  the same 32px square the icon occupies so the row
                  layout stays consistent whether the photo is set. */}
              {thumb ? (
                <img
                  src={thumb}
                  alt={item.name}
                  className="w-8 h-8 rounded-lg object-cover shrink-0 border border-gray-200"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-white border border-gray-200 flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-gray-900 truncate" data-no-sentence-case="true">{item.name}</p>
                <p className="text-[11px] text-gray-500 mt-0.5">Qty: {item.quantity} &times; {formatMoney(item.price, currency)}</p>
                {item.description && (
                  <p className="text-[10px] text-gray-500 mt-0.5 truncate italic">{item.description}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 ml-3 shrink-0">
              <p className="text-[12px] font-semibold text-gray-900">{formatMoney(item.price * item.quantity, currency)}</p>
              {linked && (
                <svg className="w-3.5 h-3.5 text-gray-300" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              )}
            </div>
          </div>
          );
        })}</div>
        <div className="border-t border-gray-200 px-4 py-2.5 bg-gray-100/30 space-y-1.5">
          <div className="flex items-center justify-between"><p className="text-[11px] text-gray-500">Subtotal</p><p className="text-[12px] font-medium text-gray-700">{formatMoney(subtotal, currency)}</p></div>
          {showDeliveryFee && (
            <div className="flex items-center justify-between"><p className="text-[11px] text-gray-500">Delivery fee ({deliveryTypeLabel})</p><p className="text-[12px] font-medium text-gray-700">{formatMoney(deliveryFee, currency)}</p></div>
          )}
          {showDeliveryFee && deliveryFeeBreakdown && deliveryFeeBreakdown.length > 1 && (
            <div className="ml-3 space-y-0.5">
              <DeliveryFeeBreakdownLines variant="nested" lines={deliveryFeeBreakdown} currency={currency} />
            </div>
          )}
          {(discountAmount ?? 0) > 0 && (
            <div className="flex items-center justify-between text-emerald-700">
              <p className="text-[11px] truncate">Coupon{discountCode ? <span data-no-sentence-case="true"> {discountCode}</span> : null}</p>
              <p className="text-[12px] font-medium shrink-0 tabular-nums">−{formatMoney(discountAmount ?? 0, currency)}</p>
            </div>
          )}
          {tip > 0 && (
            // Customer surfaces only — the merchant passes no `tipCents`, so
            // this row and the tip-inclusive total below never render there.
            <div className="flex items-center justify-between"><p className="text-[11px] text-gray-500">{hasDriver ? 'Driver tip' : 'Tip'}</p><p className="text-[12px] font-medium text-gray-700">{formatMoney(tip / 100, currency)}</p></div>
          )}
        </div>
        <div className="border-t-2 border-gray-200 px-4 py-3 bg-[#2548AB]/5 flex items-center justify-between">
          <p className="text-[12px] font-bold text-gray-900">Total</p>
          <p className="text-[14px] font-bold text-[#2548AB]">{formatMoney(tip > 0 ? total + tip / 100 : total, currency)}</p>
        </div>
      </div>
    </div>
  );
};

export default OrderItemsSection;
