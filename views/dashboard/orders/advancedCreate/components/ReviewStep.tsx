import React from 'react';
import CouponCard from '../../../../../components/common/orderWizard/CouponCard';
import ProfileAvatar from '../../../../../components/common/ProfileAvatar';
import { ReviewSummaryCard, ReviewSummaryRow } from '../../../../../components/common/orderWizard/ReviewSummaryCard';
import { formatRouteDistance, formatRouteDuration } from '../../../../../utils/formatRouteSummary';
import { pluralize } from '../../../../../utils/pluralize';
import { ALL_TAGS, TAG_CHIPS, inputClass, labelClass, secondaryButtonClass, vehicleOptions } from '../constants';
import { formatMoney } from '../../../../../utils/money';
import { InfoHint } from './InfoHint';
import type { useAdvancedCreateOrder } from '../hooks/useAdvancedCreateOrder';

type WizardGroups = ReturnType<typeof useAdvancedCreateOrder>;

// Review step — the order summary rows (shared ReviewSummaryCard, one design
// with the customer wizard) with per-section Edit links, the pricing row
// (editable delivery-fee override via DeliveryFeeQuoteCard), pre-submit
// validation issues, and the tags card (handling codes + reporting / custom).
export const ReviewStep: React.FC<{
  modeGates: WizardGroups['modeGates'];
  wizard: WizardGroups['wizard'];
  reference: WizardGroups['reference'];
  options: WizardGroups['options'];
  route: WizardGroups['route'];
  customer: WizardGroups['customer'];
  items: WizardGroups['items'];
  drivers: WizardGroups['drivers'];
  map: WizardGroups['map'];
  fee: WizardGroups['fee'];
  coupon: WizardGroups['coupon'];
  submit: WizardGroups['submit'];
}> = ({ modeGates, wizard, reference, options, route, customer, items, drivers, map, fee, coupon, submit }) => {
  const { isCustomerMode, isStorePickup, currency, openLocationViewer } = modeGates;
  const fmt = (n: number) => formatMoney(n, currency);
  const { goToStepKey } = wizard;
  const { refId } = reference;
  const {
    orderType, priority, paymentMethod,
    cashOnDelivery, codAmount,
    tags, setTags,
    customTagInput, setCustomTagInput,
    dispatchNotes,
  } = options;
  const { collectionFrom, deliverTo, dropoffPreview } = route;
  const { customerSearch, selectedCustomer } = customer;
  const { orderItems, itemsSubtotal, handling, setHandling } = items;
  const { activeDriver, driverAssignment, vehicleType } = drivers;
  const { routeDistanceKm, routeApproximate, routeEtaMinutes } = map;
  const {
    deliveryFeesData,
    deliveryFeeOverride,
    deliveryFeeQuote, effectiveDeliveryFee,
    derivedDeliveryType, quoteRefreshing,
  } = fee;
  // Store pickup has no delivery leg, so the fee line is noise — drop it.
  // The one exception is a charge the merchant deliberately added on the
  // Options step: hiding a non-zero amount would leave Items subtotal and
  // Total disagreeing with no line explaining the difference.
  const showDeliveryFeeLine = !isStorePickup || effectiveDeliveryFee > 0;
  const {
    couponInput, setCouponInput, appliedCoupon,
    couponError, couponValidating,
    applyCoupon, clearCoupon,
    couponDiscount, orderTotalDue,
  } = coupon;
  const { validationIssues } = submit;
  const deliveryTypeLabel = deliveryFeesData?.delivery_types
    ?.find((t) => t.key === derivedDeliveryType)?.label ?? null;
  const namedItemCount = orderItems.filter((i) => i.name.trim()).length;
  const firstDropoffWithCoords = dropoffPreview.find((d) => d.coords);
  return (
    <div className="space-y-4">
      {/* Order summary — shared card + rows (one design with the customer
          wizard); each row jumps back to its step. */}
      <ReviewSummaryCard title="Order summary">
        <ReviewSummaryRow label="Options" onEdit={() => goToStepKey('options')}>
          <p className="text-xs font-semibold capitalize text-gray-900 dark:text-slate-100">
            {orderType === 'scheduled' ? 'Scheduled' : isStorePickup ? 'Ready now' : 'Dispatch now'} · {priority} · {cashOnDelivery ? `Cash (${codAmount || '-'})` : paymentMethod}
          </p>
          <p className="mt-0.5 text-[10px] text-gray-500 dark:text-slate-400">
            {[
              tags.length > 0 ? tags.join(' · ') : null,
              vehicleOptions.find((v) => v.value === vehicleType)?.label,
            ].filter(Boolean).join(' · ') || 'No extra options'}
          </p>
        </ReviewSummaryRow>

        <ReviewSummaryRow label="Customer" onEdit={() => goToStepKey('customer')}>
          {/* Photo when the customer record has one — ProfileAvatar falls back
              to initials, so an avatar-less customer still reads cleanly. */}
          <div className="flex items-center gap-2">
            <ProfileAvatar
              name={selectedCustomer?.name || customerSearch.trim() || deliverTo[0]?.fullName || '?'}
              avatar={selectedCustomer?.avatar}
              size="sm"
            />
            <p className="truncate text-xs font-semibold text-gray-900 dark:text-slate-100">{customerSearch.trim() || selectedCustomer?.name || deliverTo[0]?.fullName || 'Not set'}</p>
          </div>
        </ReviewSummaryRow>

        <ReviewSummaryRow label="Route" onEdit={() => goToStepKey('customer')}>
          {/* Pickup → drop-off(s) as a connected timeline: green origin dot,
              dashed connector, red numbered destination pins — the same visual
              language as the customer wizard's route card. */}
          {isStorePickup ? (
            // The customer collects the order: one "Collect at <store>" line,
            // no stops / distance / ETA (nothing is driven anywhere).
            <div className="flex items-start gap-2">
              <span className="mt-[3px] h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
              <div className="min-w-0 pb-2">
                <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">Collect at</p>
                <p className="truncate text-xs font-semibold text-gray-900 dark:text-slate-100">
                  {deliverTo[0]?.address || collectionFrom.address || 'Store address missing'}
                </p>
              </div>
            </div>
          ) : (
          <div>
            <div className="flex items-start gap-2">
              <div className="flex flex-col items-center self-stretch">
                <span className="mt-[3px] h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
                <span className="my-0.5 w-px flex-1 border-l border-dashed border-gray-300 dark:border-slate-600" />
              </div>
              <div className="min-w-0 pb-2">
                <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">Pickup</p>
                <p className="truncate text-xs font-semibold text-gray-900 dark:text-slate-100">{collectionFrom.address || 'Pickup missing'}</p>
              </div>
            </div>
            {deliverTo.map((point, i) => (
              <div key={point.id} className="flex items-start gap-2">
                <div className="flex flex-col items-center self-stretch">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white">
                    {i + 1}
                  </span>
                  {i < deliverTo.length - 1 && (
                    <span className="my-0.5 w-px flex-1 border-l border-dashed border-gray-300 dark:border-slate-600" />
                  )}
                </div>
                <div className="min-w-0 pb-2">
                  <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                    Drop off{deliverTo.length > 1 ? ` ${i + 1}` : ''}
                  </p>
                  <p className="truncate text-xs font-semibold text-gray-900 dark:text-slate-100">{point.address || 'No address set'}</p>
                </div>
              </div>
            ))}
          </div>
          )}
          {!isStorePickup && (
          <p className="text-[10px] text-gray-500 dark:text-slate-400">
            {pluralize(deliverTo.length + 1, 'stop')} · {routeDistanceKm > 0
              ? `${formatRouteDistance(routeDistanceKm, routeApproximate)} · ETA ${formatRouteDuration(routeEtaMinutes)}`
              : 'Route not calculated yet'}
          </p>
          )}
          {firstDropoffWithCoords?.coords && (
            <button
              type="button"
              onClick={() => openLocationViewer({
                lat: firstDropoffWithCoords.coords!.lat,
                lng: firstDropoffWithCoords.coords!.lng,
                address: firstDropoffWithCoords.point.address || undefined,
                title: 'Order preview',
              })}
              className="mt-1.5 text-[11px] font-semibold text-[#2548AB] hover:text-[#1e3d8f] dark:text-blue-300"
            >
              View on map
            </button>
          )}
        </ReviewSummaryRow>

        <ReviewSummaryRow label="Items" onEdit={() => goToStepKey('items')}>
          <p className="truncate text-xs font-semibold text-gray-900 dark:text-slate-100">
            {pluralize(namedItemCount || 0, 'item')}
            {orderItems.some((i) => i.name.trim()) && (
              <> · {fmt(itemsSubtotal)}</>
            )}
          </p>
          <p className="text-[10px] text-gray-500 dark:text-slate-400">
            Order ID <span data-no-sentence-case="true">{refId || '-'}</span>
          </p>
        </ReviewSummaryRow>

        {dispatchNotes.trim() && (
          <ReviewSummaryRow label="Dispatch notes (ops only)" onEdit={() => goToStepKey('options')}>
            <p className="truncate text-[11px] text-gray-700 dark:text-slate-300">{dispatchNotes.trim()}</p>
          </ReviewSummaryRow>
        )}

        {/* Store pickup is never dispatched to a driver, so the whole row is
            dropped rather than shown reading "Not assigned · Auto dispatch". */}
        {!isStorePickup && (
        <ReviewSummaryRow label="Driver">
          {/* Photo only once a driver is actually picked — there's nobody to
              show a face for on an auto-assign / not-yet-assigned order. */}
          <div className="flex items-center gap-2">
            {activeDriver && (
              <ProfileAvatar name={activeDriver.name} avatar={activeDriver.avatar} size="sm" />
            )}
            <p className="truncate text-xs font-semibold text-gray-900 dark:text-slate-100">{activeDriver ? `${activeDriver.name} · ${activeDriver.vehicle}` : driverAssignment === 'auto' && orderType === 'scheduled' ? 'Auto-assign at scheduled time' : 'Not assigned'}</p>
          </div>
          <p className="text-[10px] text-gray-500 dark:text-slate-400">{driverAssignment === 'none' ? 'Assign later from the orders board' : driverAssignment === 'manual' ? 'Manual dispatch' : orderType === 'scheduled' ? 'A driver is picked shortly before the scheduled time' : 'Auto dispatch'}{tags.length ? ` · ${tags.length} tag${tags.length > 1 ? 's' : ''}` : ''}</p>
        </ReviewSummaryRow>
        )}

        {/* Pricing — a receipt-style breakdown: every item line, the items
            subtotal, the delivery fee with its calculation lines, coupon,
            total, and cash to collect. Read-only here: the fee override
            input lives on the Options step. */}
        <ReviewSummaryRow label="Pricing">
          <div className="space-y-1.5">
            {orderItems.filter((i) => i.name.trim()).map((it, i) => (
              <div key={i} className="flex items-center justify-between gap-2 text-[12px]">
                <span className="min-w-0 truncate text-gray-500 dark:text-slate-400">
                  {it.name} × {it.quantity}
                  <span className="ml-1 text-gray-400 dark:text-slate-500">({fmt(it.price)} each)</span>
                </span>
                <span className="shrink-0 font-medium tabular-nums text-gray-700 dark:text-slate-300">{fmt(it.quantity * it.price)}</span>
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-gray-100 pt-1.5 text-[12px] dark:border-slate-700">
              <span className="text-gray-500 dark:text-slate-400">Items subtotal ({namedItemCount})</span>
              <span className="font-semibold tabular-nums text-gray-700 dark:text-slate-300">{fmt(itemsSubtotal)}</span>
            </div>
            {showDeliveryFeeLine && (
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-gray-500 dark:text-slate-400">
                {isStorePickup ? 'Delivery fee (store pickup)' : deliveryTypeLabel ? `Delivery fee · ${deliveryTypeLabel}` : 'Delivery fee'}
                {quoteRefreshing && <span className="ml-1 text-gray-400 dark:text-slate-500">updating…</span>}
              </span>
              <span className="font-semibold tabular-nums text-gray-700 dark:text-slate-300">
                {!isStorePickup && !deliveryFeesData ? '…' : fmt(effectiveDeliveryFee)}
              </span>
            </div>
            )}
            {/* Fee calculation lines — hidden while a manual override is
                active so the lines can never disagree with the figure
                above (same rule as DeliveryFeeQuoteCard). */}
            {showDeliveryFeeLine && deliveryFeeOverride === undefined && deliveryFeeQuote.breakdown.length > 1 && (
              <ul className="ml-3 space-y-0.5">
                {deliveryFeeQuote.breakdown.map((line, i) => (
                  <li key={i} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-[10px] text-gray-400 dark:text-slate-500">{line.label}</span>
                    <span className="shrink-0 text-[10px] tabular-nums text-gray-500 dark:text-slate-400">{fmt(line.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
            {showDeliveryFeeLine && (
            <p className="text-[10px] text-gray-400 dark:text-slate-500">
              {isStorePickup
                ? 'Store pickup — no delivery fee unless you add a charge on the Options step'
                : deliveryFeeOverride !== undefined
                  ? 'Fee set manually on the Options step'
                  : 'Calculated from your delivery rates'}
              {' · '}
              <button
                type="button"
                onClick={() => goToStepKey('options')}
                className="font-medium text-[#2548AB] hover:text-[#1a3278] dark:text-blue-300"
              >
                Change on Options
              </button>
            </p>
            )}
            {couponDiscount > 0 && appliedCoupon && (
              <div className="flex items-center justify-between text-[12px] text-emerald-700 dark:text-emerald-300">
                <span className="truncate">Coupon <span data-no-sentence-case="true">{appliedCoupon.code}</span></span>
                <span className="shrink-0 font-semibold tabular-nums">−{fmt(couponDiscount)}</span>
              </div>
            )}
            <div className="flex items-center justify-between border-t border-gray-100 pt-2 text-[13px] dark:border-slate-700">
              <span className="font-bold text-gray-900 dark:text-slate-100">Total</span>
              <span className="font-bold text-[#2548AB]">{fmt(orderTotalDue)}</span>
            </div>
            {paymentMethod === 'cash' && codAmount.trim() && (
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-gray-500 dark:text-slate-400">{isStorePickup ? 'Cash to collect at pickup' : 'Cash to collect on delivery'}</span>
                <span className="font-semibold text-gray-700 dark:text-slate-300">{fmt(Number(codAmount))}</span>
              </div>
            )}
          </div>
        </ReviewSummaryRow>
      </ReviewSummaryCard>

      {/* Coupon — merchant twin of the customer wizard's coupon card. The
          preview is cosmetic; the backend re-validates and applies the real
          discount when the order lands. Shown for store pickup too: items
          keep real prices there, so a coupon still discounts the total. */}
      {!isCustomerMode && (
        <CouponCard
          couponInput={couponInput}
          onCouponInputChange={setCouponInput}
          appliedCoupon={appliedCoupon}
          discount={couponDiscount}
          currency={currency}
          couponError={couponError}
          couponValidating={couponValidating}
          onApply={applyCoupon}
          onClear={clearCoupon}
        />
      )}

      {validationIssues.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-medium text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
          <p className="font-semibold">Before creating the order:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {validationIssues.map((issue, i) => <li key={i}>{issue}</li>)}
          </ul>
        </div>
      )}

      {/* Tags — handling codes, reporting flags, and custom tags confirmed on
          the final review before the order is placed. */}
      <div className="rounded-2xl border border-gray-300 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/60">
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <label className={`${labelClass} mb-0`}>Tags</label>
            <InfoHint text="Toggle handling instructions, reporting flags, or add your own custom tags." />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TAG_CHIPS.map((chip) => {
              const isActive = chip.kind === 'handling'
                ? handling.includes(chip.value)
                : tags.includes(chip.value);
              const onToggle = () => {
                if (chip.kind === 'handling') {
                  setHandling((prev) => prev.includes(chip.value) ? prev.filter((v) => v !== chip.value) : [...prev, chip.value]);
                } else {
                  setTags((prev) => prev.includes(chip.value) ? prev.filter((v) => v !== chip.value) : [...prev, chip.value]);
                }
              };
              return (
                <button
                  key={chip.value}
                  type="button"
                  onClick={onToggle}
                  className={`rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition-all ${
                    isActive
                      ? 'border-[#2548AB]/30 bg-[#2548AB]/5 text-[#2548AB] dark:border-blue-300/70 dark:bg-blue-500/30 dark:text-white'
                      : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
            {tags.filter((t) => !ALL_TAGS.includes(t)).map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-lg border border-[#2548AB]/30 bg-[#2548AB]/5 px-3 py-1.5 text-[13px] font-semibold text-[#2548AB] dark:border-blue-300/70 dark:bg-blue-500/30 dark:text-white"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => setTags((prev) => prev.filter((v) => v !== tag))}
                  aria-label={`Remove ${tag}`}
                  className="ml-0.5 rounded-full text-[#2548AB]/70 transition hover:text-[#2548AB]"
                >
                  <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2 pt-0.5">
            <input
              type="text"
              value={customTagInput}
              onChange={(e) => setCustomTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  const next = customTagInput.trim();
                  if (next && !tags.includes(next)) setTags((prev) => [...prev, next]);
                  setCustomTagInput('');
                }
              }}
              placeholder="Add a custom tag and press Enter"
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => {
                const next = customTagInput.trim();
                if (next && !tags.includes(next)) setTags((prev) => [...prev, next]);
                setCustomTagInput('');
              }}
              disabled={!customTagInput.trim() || tags.includes(customTagInput.trim())}
              className={`${secondaryButtonClass} shrink-0`}
            >
              Add
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReviewStep;
