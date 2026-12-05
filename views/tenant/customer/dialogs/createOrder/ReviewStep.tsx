import React from 'react';
import { formatAddressString, type AddressData } from '../../../../../components/common/AddressFields';
import DeliveryFeeBreakdownLines from '../../../../../components/common/DeliveryFeeBreakdownLines';
import CouponCard from '../../../../../components/common/orderWizard/CouponCard';
import { ReviewSummaryCard, ReviewSummaryRow } from '../../../../../components/common/orderWizard/ReviewSummaryCard';
import type { CustomerDeliveryRate } from '../../../../../services/settings';
import type { SavedPaymentMethod } from '../../../../../services/wallet';
import type {
  CustomerDeliveryType,
  CustomerOrderPriority,
  CustomerPaymentMethod,
} from '../../orderData';
import type { CustomerOrderItemDraft } from './publicTypes';
import { CUSTOMER_TAG_PRESETS, DELIVERY_TYPE_LABELS, INPUT_CLASS, PRIORITY_CONFIG, SECTION_CARD_CLASS } from './constants';
import { InfoHint } from '../../../../../components/common/InfoHint';
import type { DropoffStop, ServiceConfig } from './types';
import { wallTimeToUtcIso, formatInMerchantTz, formatOrderStamp, getMerchantTimezone } from '../../../../../utils/date';
import { formatMoney } from '../../../../../utils/money';
import { walletBalanceAfter } from './walletPayment';
import { cardChargeSummary, cardNeedsPayment } from './cardPayment';

interface ReviewStepProps {
  currentService: ServiceConfig;
  pickupAddress: AddressData;
  dropoffs: DropoffStop[];
  validItems: CustomerOrderItemDraft[];
  description: string;
  deliveryType: CustomerDeliveryType;
  /** Merchant-configured delivery types (null = loading/unreachable) —
   *  resolves the human label for merchant-defined keys. */
  deliveryRates: CustomerDeliveryRate[] | null;
  priority: CustomerOrderPriority;
  scheduledDate: string;
  scheduledTime: string;
  paymentMethod: CustomerPaymentMethod;
  selectedCardId: number | string | null;
  savedCards: SavedPaymentMethod[];
  notes: string;
  /** Store pickup — the customer collects at the store, so the Delivery row
   *  shows a "collect at the store" line instead of pickup / dropoffs. */
  isStorePickup: boolean;
  /** Server-computed delivery fee + per-line breakdown the storefront
   *  receives from `quoteDeliveryFeeForCustomer`. */
  deliveryFee: number;
  deliveryFeeBreakdown: Array<{ label: string; amount: number }>;
  /** Merchant's ISO 4217 currency code — formats every receipt amount the
   *  same way order creation bills it (no hardcoded USD). */
  currency: string;
  /** The wallet balance in major units (null when unknown) — only used to
   *  show what is left after a wallet-paid order. */
  walletBalance: number | null;
  /** Straight-line distance between pickup and first dropoff (km). */
  distanceKm: number | null;
  /** Handling / description tags confirmed on this step (merchant parity). */
  tags: string[];
  setTags: (next: string[]) => void;
  couponInput: string;
  setCouponInput: (v: string) => void;
  appliedCoupon: { code: string; discount: number } | null;
  couponError: string;
  couponValidating: boolean;
  onApplyCoupon: () => void;
  onClearCoupon: () => void;
  goToStep: (idx: number) => void;
}

/** Compact "Scheduled" summary chip label — "Jul 1 · 9:00 AM". */
const formatScheduled = (date: string, time: string): string => {
  const tz = getMerchantTimezone();
  const iso = wallTimeToUtcIso(date, time || '12:00', tz);
  if (!iso) return time ? `${date} ${time}` : date;
  if (!time) return formatInMerchantTz(iso, { month: 'short', day: 'numeric' }, tz);
  // Same stamp every order page prints ("Jul 1, 09:00 am").
  return formatOrderStamp(iso, tz);
};

const ReviewStep: React.FC<ReviewStepProps> = ({
  currentService,
  pickupAddress,
  dropoffs,
  validItems,
  description,
  deliveryType,
  deliveryRates,
  priority,
  scheduledDate,
  scheduledTime,
  paymentMethod,
  selectedCardId,
  savedCards,
  notes,
  isStorePickup,
  deliveryFee,
  deliveryFeeBreakdown,
  currency,
  walletBalance,
  distanceKm,
  tags,
  setTags,
  couponInput,
  setCouponInput,
  appliedCoupon,
  couponError,
  couponValidating,
  onApplyCoupon,
  onClearCoupon,
  goToStep,
}) => {
  // Local buffer for the "add a custom tag" field — committed to `tags` on
  // Enter / Add, so the parent only ever holds confirmed tags.
  const [customTagInput, setCustomTagInput] = React.useState('');
  const priorityCfg = PRIORITY_CONFIG[priority];
  const deliveryTypeLabel =
    deliveryRates?.find((r) => r.key === deliveryType)?.label
    ?? DELIVERY_TYPE_LABELS[deliveryType]
    ?? (deliveryType.charAt(0).toUpperCase() + deliveryType.slice(1).replace(/[_-]+/g, ' '));
  // Catalog products the customer picked (client-side preview sum; the backend
  // re-derives each line's authoritative price from its variant). The customer
  // is billed for these products PLUS delivery.
  const itemsSubtotal = validItems.reduce(
    (sum, i) => sum + (Number(i.price) || 0) * (Number(i.quantity) || 0),
    0,
  );
  const orderSubtotal = itemsSubtotal + deliveryFee;
  // Preview discount is capped at the billed subtotal — the backend caps it the same way.
  const discount = appliedCoupon ? Math.min(appliedCoupon.discount, orderSubtotal) : 0;
  const payable = Math.max(0, orderSubtotal - discount);

  const DISTANCE_WARN_KM = 150;
  const showRouteWarning = !isStorePickup && distanceKm !== null && distanceKm > DISTANCE_WARN_KM;

  return (
    <div className="space-y-4">
      {showRouteWarning && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-[12px] text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
          <svg className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <p>This route is unusually long — please confirm the addresses are correct before placing the order.</p>
        </div>
      )}

      <div>
        <h2 className="mb-1 text-lg font-bold text-gray-900 dark:text-slate-100">Review &amp; place</h2>
        <p className="text-[13px] text-gray-500 dark:text-slate-400">
          Looks good?{' '}
          {isStorePickup
            ? "Your order will be prepared for collection at the store."
            : currentService.routesTo === 'driver'
              ? "We'll match you to a nearby driver."
              : 'Your order will be sent to the merchant for review.'}
        </p>
      </div>

      {/* Unified order summary — shared card + rows, one per section with an
          inline "Edit" link. Matches the merchant Add Order review. */}
      <ReviewSummaryCard title="Order summary">
        <ReviewSummaryRow label="Service" onEdit={() => goToStep(0)}>
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${currentService.iconBg} ${currentService.iconColor}`}>
              {currentService.icon}
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-bold text-gray-900 dark:text-slate-100">{currentService.label}</p>
              <p className="text-[11px] text-gray-500 dark:text-slate-400">{currentService.tagline}</p>
            </div>
          </div>
        </ReviewSummaryRow>

        <ReviewSummaryRow label={isStorePickup ? 'Fulfillment' : 'Delivery'} onEdit={() => goToStep(1)}>
          {isStorePickup ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5 dark:border-emerald-700/40 dark:bg-emerald-900/20">
              <div className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500 ring-2 ring-emerald-500/20" />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-300">Store pickup</p>
                <p className="mt-0.5 text-[13px] text-gray-900 dark:text-slate-100">Collect at the store — no delivery.</p>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-3 rounded-xl border border-gray-100 bg-gray-50/40 p-3.5 dark:border-slate-700 dark:bg-slate-900/40">
                <div className="flex items-start gap-2.5">
                  <div className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500 ring-2 ring-emerald-500/20" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-300">Pickup</p>
                    <p className="mt-0.5 text-[13px] text-gray-900 dark:text-slate-100">{formatAddressString(pickupAddress) || 'Not set'}</p>
                  </div>
                </div>
                {dropoffs.map((stop, idx) => {
                  const stopAddr = formatAddressString(stop.address);
                  return (
                    <React.Fragment key={idx}>
                      <div className="ml-[4px] h-3 border-l-2 border-dashed border-gray-200 dark:border-slate-600" />
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white ring-2 ring-rose-500/20">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-rose-600 dark:text-rose-300">
                            {dropoffs.length > 1 ? `Drop off ${idx + 1}` : 'Drop off'}
                          </p>
                          <p className="mt-0.5 text-[13px] text-gray-900 dark:text-slate-100">{stopAddr || 'Not set'}</p>
                          {stop.recipientName && (
                            <p className="mt-1 text-[11px] text-gray-500 dark:text-slate-400">
                              Recipient:{' '}
                              <span className="font-semibold text-gray-700 dark:text-slate-200">{stop.recipientName}</span>
                              {stop.recipientPhone && <span className="text-gray-400"> · {stop.recipientPhone}</span>}
                            </p>
                          )}
                          {stop.notes && (
                            <p className="mt-1 truncate text-[11px] italic text-gray-500 dark:text-slate-400">"{stop.notes}"</p>
                          )}
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
              {dropoffs.length > 1 && (
                <p className="mt-3 text-[11px] text-gray-500 dark:text-slate-400">
                  {dropoffs.length} drop offs total - the delivery fee shown is final and covers every stop.
                </p>
              )}
            </>
          )}
        </ReviewSummaryRow>

        <ReviewSummaryRow
          label={currentService.itemMode === 'list' ? `Items (${validItems.length})` : 'Description'}
          onEdit={() => goToStep(0)}
        >
          {currentService.itemMode === 'list' ? (
            validItems.length > 0 ? (
              <div className="space-y-1">
                {validItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-gray-50 dark:hover:bg-slate-900/40">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#2548AB]/8 text-[10px] font-bold text-[#2548AB] dark:bg-blue-500/15 dark:text-blue-300">{item.quantity}</span>
                    <span className="truncate text-[13px] text-gray-900 dark:text-slate-100">{item.name}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] italic text-gray-400">No items yet</p>
            )
          ) : (
            <p className="rounded-xl bg-gray-50 px-3.5 py-2.5 text-[13px] italic text-gray-700 dark:bg-slate-900/40 dark:text-slate-300">
              "{description || 'No description'}"
            </p>
          )}
        </ReviewSummaryRow>

        <ReviewSummaryRow label="Options" onEdit={() => goToStep(2)}>
          <div className="flex flex-wrap items-center gap-2">
            {!isStorePickup && (
              <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-[11px] font-semibold text-gray-700 dark:bg-slate-700 dark:text-slate-200">
                {deliveryTypeLabel}
              </span>
            )}
            <span className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${priorityCfg.color}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${priorityCfg.dot}`} />
              {priorityCfg.label}
            </span>
            {!isStorePickup && deliveryType === 'scheduled' && scheduledDate && (
              <span className="rounded-lg bg-[#2548AB]/8 px-2.5 py-1 text-[11px] font-semibold text-[#2548AB] dark:bg-blue-500/15 dark:text-blue-300">
                {formatScheduled(scheduledDate, scheduledTime)}
              </span>
            )}
            <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-[11px] font-semibold text-gray-700 dark:bg-slate-700 dark:text-slate-200">
              {(() => {
                if (paymentMethod === 'cash') return 'Cash on delivery';
                if (paymentMethod === 'online') return 'Online wallet';
                if (paymentMethod === 'other') return 'Other';
                if (paymentMethod === 'wallet') return 'Wallet';
                if (paymentMethod === 'card' && selectedCardId !== null) {
                  const card = savedCards.find((c) => c.id === selectedCardId);
                  if (card) return `${card.brand} ••••${card.last4}`;
                }
                return 'Card';
              })()}
            </span>
          </div>
          {paymentMethod === 'wallet' && walletBalance !== null && (
            <p className="mt-3 text-[12px] text-gray-600 dark:text-slate-300">
              Wallet balance after this order{' '}
              <span className="font-semibold tabular-nums text-gray-900 dark:text-slate-100">
                {formatMoney(walletBalanceAfter(walletBalance, payable), currency)}
              </span>
            </p>
          )}
          {paymentMethod === 'card' && cardNeedsPayment(payable) && (
            <p className="mt-3 text-[12px] font-semibold text-gray-700 dark:text-slate-200">
              {cardChargeSummary(formatMoney(payable, currency))}
            </p>
          )}
          {notes && (
            <p className="mt-3 rounded-xl bg-gray-50 px-3.5 py-2.5 text-[12px] italic text-gray-700 dark:bg-slate-900/40 dark:text-slate-300">"{notes}"</p>
          )}
        </ReviewSummaryRow>
      </ReviewSummaryCard>

      {/* Coupon — apply a loyalty/promo code (shared card, also used by the
          merchant Add-order wizard). The preview is cosmetic; the backend
          re-validates and applies the real discount at create time. Hidden
          for store pickup: the payable total is $0, so there is nothing a
          coupon could discount. */}
      {!isStorePickup && (
        <CouponCard
          couponInput={couponInput}
          onCouponInputChange={setCouponInput}
          appliedCoupon={appliedCoupon}
          discount={discount}
          currency={currency}
          couponError={couponError}
          couponValidating={couponValidating}
          onApply={onApplyCoupon}
          onClear={onClearCoupon}
        />
      )}

      {/* Tags — handling / description chips confirmed on Review, mirroring the
          merchant Review tags card. Presets come from the shared tag catalog
          (minus the merchant-internal "Notify customer" flag); custom tags can
          be typed and removed. */}
      <div className={SECTION_CARD_CLASS}>
        <div className="flex items-center gap-1.5">
          <h3 className="text-[13px] font-bold text-gray-900 dark:text-slate-100">Tags</h3>
          <InfoHint text="Add handling hints for the driver, or your own custom labels." />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {CUSTOMER_TAG_PRESETS.map((preset) => {
            const active = tags.includes(preset);
            return (
              <button
                key={preset}
                type="button"
                onClick={() => setTags(active ? tags.filter((t) => t !== preset) : [...tags, preset])}
                aria-pressed={active}
                className={`rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                  active
                    ? 'border-[#2548AB] bg-[#2548AB]/5 text-[#2548AB]'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {preset}
              </button>
            );
          })}
        </div>
        {/* Custom tags the customer typed — removable chips. */}
        {tags.filter((t) => !CUSTOMER_TAG_PRESETS.includes(t)).length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {tags.filter((t) => !CUSTOMER_TAG_PRESETS.includes(t)).map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full bg-[#2548AB]/10 px-2 py-[2px] text-[11px] font-semibold text-[#2548AB]"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => setTags(tags.filter((t) => t !== tag))}
                  aria-label={`Remove ${tag}`}
                  className="rounded-full p-0.5 hover:bg-[#2548AB]/15"
                >
                  <svg className="h-2.5 w-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="mt-2 flex items-center gap-2">
          <input
            type="text"
            value={customTagInput}
            onChange={(e) => setCustomTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              const next = customTagInput.trim();
              if (next && !tags.includes(next)) setTags([...tags, next]);
              setCustomTagInput('');
            }}
            placeholder="Add a custom tag and press enter"
            className={INPUT_CLASS}
          />
          <button
            type="button"
            onClick={() => {
              const next = customTagInput.trim();
              if (next && !tags.includes(next)) setTags([...tags, next]);
              setCustomTagInput('');
            }}
            disabled={!customTagInput.trim() || tags.includes(customTagInput.trim())}
            className="shrink-0 rounded-lg border border-gray-200 bg-white px-3 py-2 text-[12px] font-semibold text-gray-600 transition-colors hover:border-gray-300 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
          >
            Add
          </button>
        </div>
      </div>

      {/* Receipt — server-computed delivery fee + breakdown. */}
      <div className={SECTION_CARD_CLASS}>
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">Receipt</p>
          {!isStorePickup && (
            <span className="text-[10px] text-gray-400">{deliveryTypeLabel} · based on distance &amp; time of day</span>
          )}
        </div>
        <div className="mt-3 space-y-1.5 text-[12px]">
          {itemsSubtotal > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-600 dark:text-slate-300">{`Items · ${validItems.reduce((n, i) => n + (Number(i.quantity) || 0), 0)}`}</span>
              <span className="shrink-0 tabular-nums font-medium text-gray-800 dark:text-slate-200">{formatMoney(itemsSubtotal, currency)}</span>
            </div>
          )}
          {isStorePickup ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-600 dark:text-slate-300">Store pickup</span>
              <span className="shrink-0 tabular-nums font-medium text-gray-800 dark:text-slate-200">No delivery fee</span>
            </div>
          ) : deliveryFeeBreakdown.length > 0 ? (
            <DeliveryFeeBreakdownLines
              variant="receipt"
              lines={deliveryFeeBreakdown}
              currency={currency}
              renderAfterLine={(line) =>
                line.label === 'Base rate' ? (
                  <p className="text-[10px] text-gray-400">Starting fee for this delivery type.</p>
                ) : null
              }
            />
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-600 dark:text-slate-300">{`Delivery fee · ${deliveryTypeLabel}`}</span>
              <span className="shrink-0 tabular-nums font-medium text-gray-800 dark:text-slate-200">{formatMoney(deliveryFee, currency)}</span>
            </div>
          )}
          {discount > 0 && (
            <div className="flex items-center justify-between gap-2 text-emerald-700 dark:text-emerald-300">
              <span className="truncate">Coupon {appliedCoupon?.code}</span>
              <span className="shrink-0 tabular-nums font-medium">−{formatMoney(discount, currency)}</span>
            </div>
          )}
          <div className="mt-2 flex items-center justify-between border-t border-gray-100 pt-2 text-[13px] font-bold text-gray-900 dark:border-slate-700 dark:text-slate-100">
            <span>Total</span>
            <span className="tabular-nums">{formatMoney(payable, currency)}</span>
          </div>
        </div>
        {!isStorePickup && dropoffs.length > 1 && (
          <p className="mt-2 text-[10px] text-gray-400">
            {dropoffs.length} drop offs - the fee shown is final; every stop is included.
          </p>
        )}
      </div>

      {/* Routing notice */}
      <div className={`rounded-2xl border p-4 text-[12px] ${
        isStorePickup
          ? 'border-emerald-100 bg-emerald-50/50 text-emerald-800 dark:border-emerald-700/40 dark:bg-emerald-900/20 dark:text-emerald-300'
          : currentService.routesTo === 'driver'
            ? 'border-blue-100 bg-blue-50/50 text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300'
            : 'border-amber-100 bg-amber-50/50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
      }`}>
        <div className="flex items-start gap-2.5">
          <svg className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          <p>
            {isStorePickup
              ? "When you place this order, the store will prepare it for you to collect — no driver, no delivery."
              : deliveryType === 'scheduled'
                ? "Your order is held until the scheduled time — we'll line up a driver shortly before."
                : currentService.routesTo === 'driver'
                  ? "When you place this order, we'll match you to a nearby driver automatically."
                  : "When you place this order, the merchant team will review and assign a driver for you."}
          </p>
        </div>
      </div>
    </div>
  );
};

export default ReviewStep;
