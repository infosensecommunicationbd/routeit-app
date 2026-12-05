import React from 'react';
import RequiredMark from '../../../../../components/common/RequiredMark';
import DeliveryFeeQuoteCard from '../../../../../components/common/DeliveryFeeQuoteCard';
import { getDeliveryFee as getPlatformDefaultFee } from '../../constants';
import type { DeliveryType } from '../../types';
import { labelClass, paymentOptions, priorityOptions } from '../constants';
import { formatScheduleSummary } from '../helpers';
import { formatMoney } from '../../../../../utils/money';
import { InfoHint } from './InfoHint';
import { DriverAssignmentCard } from './DriverAssignmentCard';
import type { useAdvancedCreateOrder } from '../hooks/useAdvancedCreateOrder';

type WizardGroups = ReturnType<typeof useAdvancedCreateOrder>;

// Payment descriptions in delivery wording ("on delivery", "at dropoff") read
// wrong on a store pickup, where the customer pays when they collect.
const pickupPaymentDesc = (value: string, fallback: string): string => {
  if (value === 'cash') return 'Collect cash from the customer at pickup.';
  if (value === 'card') return 'Card terminal at the store.';
  if (value === 'online') return 'Paid online before pickup.';
  return fallback;
};

// Options step — order type + priority, the delivery-type rate chips,
// payment method (with cash / other input panels), and driver assignment
// (or the store-pickup "no driver needed" banner).
export const OptionsStep: React.FC<{
  modeGates: WizardGroups['modeGates'];
  wizard: WizardGroups['wizard'];
  options: WizardGroups['options'];
  drivers: WizardGroups['drivers'];
  fee: WizardGroups['fee'];
  coupon: WizardGroups['coupon'];
}> = ({ modeGates, wizard, options, drivers, fee, coupon }) => {
  const { isCustomerMode, isStorePickup, currency } = modeGates;
  const fmt = (n: number) => formatMoney(n, currency);
  const { stepError } = wizard;
  const {
    orderType, setOrderType,
    scheduledDate, scheduledTime,
    setShowScheduleModal,
    paymentMethod, setPaymentMethod,
    otherPaymentDetails, setOtherPaymentDetails,
    setCashOnDelivery,
    codAmount, setCodAmount,
    setCodAmountDirty,
    priority, setPriority,
    dispatchNotes, setDispatchNotes,
  } = options;
  const {
    deliveryFeesData,
    deliveryTypeOverride, setDeliveryTypeOverride,
    deliveryFeeOverride, setDeliveryFeeOverride,
    derivedDeliveryType,
    deliveryFeeQuote, perTypeFees, pricingConfig,
    quoteRefreshing, zoneCoverage,
  } = fee;
  // A distance / zone / package model prices the same for every delivery
  // type (the per-type flat rate only seeds the fee under flat/hybrid), so
  // we hide the identical per-chip prices under those models and let the
  // single fee show in the breakdown below.
  const typeAffectsPrice = !pricingConfig || pricingConfig.strategy === 'flat' || pricingConfig.strategy === 'hybrid';
  // Store pickup has no delivery leg, so the delivery type is meaningless —
  // hide the picker and leave just the optional charge below.
  const showTypePicker = typeAffectsPrice && !isStorePickup;
  // …and make sure a type picked BEFORE the order was switched to store pickup
  // can't linger and drive the quote: the type has nothing to do with a
  // collected-at-store order, so drop any override back to Auto.
  React.useEffect(() => {
    if (isStorePickup && deliveryTypeOverride !== null) setDeliveryTypeOverride(null);
  }, [isStorePickup, deliveryTypeOverride, setDeliveryTypeOverride]);
  // Discounted figure — items + fee − coupon. This is what the driver
  // collects for COD and what Review shows as the total.
  const { orderTotalDue } = coupon;
  // Cash reconciliation — the gap between what the driver collects and what
  // the order actually costs, in cents so float noise can't invent one.
  // Both directions matter, but not equally. Collecting MORE means change
  // owed at the door — ordinary, so it warns. Collecting LESS leaves a
  // shortfall that nothing on the order records (there is no partial-payment
  // or deposit field anywhere), so it now blocks the step instead of quietly
  // shipping an order that can never be reconciled.
  const codCents = codAmount.trim() && Number.isFinite(Number(codAmount))
    ? Math.round(Number(codAmount) * 100)
    : null;
  const codGapCents = codCents === null ? 0 : codCents - Math.round(orderTotalDue * 100);
  return (
    <div className="space-y-4">
      {/* Order type + Priority — combined into one compact card */}
      <div className="rounded-2xl border border-gray-300 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-800/60">
        <div className="flex items-center gap-1.5">
          <h3 className="text-[13px] font-bold text-gray-900 dark:text-slate-100">Order type</h3>
          <InfoHint text={isStorePickup ? 'When will the order be ready?' : 'When should the driver be dispatched?'} />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {([
            { value: 'on_demand', label: isStorePickup ? 'Ready now' : 'Dispatch now', desc: isStorePickup ? 'The order is ready to collect as soon as it is packed.' : 'Dispatch as soon as a driver is ready.', iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-300' },
            { value: 'scheduled', label: 'Scheduled', desc: 'Pick a date and time for the order.', iconBg: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
          ] as const).map((opt) => {
            const isActive = orderType === opt.value;
            const isScheduled = opt.value === 'scheduled';
            const scheduleSummary = isScheduled ? formatScheduleSummary(scheduledDate, scheduledTime) : '';
            return (
              <button
                key={opt.value}
                type="button"
                title={opt.desc}
                onClick={() => {
                  setOrderType(opt.value);
                  if (isScheduled) setShowScheduleModal(true);
                }}
                className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-all ${
                  isActive
                    ? 'border-[#2548AB] bg-[#2548AB]/5 shadow-sm ring-2 ring-[#2548AB]/15'
                    : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600'
                }`}
              >
                <div className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg ${opt.iconBg}`}>
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    {opt.value === 'on_demand' ? (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    )}
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold text-gray-900 leading-tight dark:text-slate-100">{opt.label}</p>
                  {isScheduled && isActive && (
                    <p className="mt-0.5 truncate text-[10px] font-semibold text-[#2548AB]">
                      {scheduleSummary || 'Tap to pick date & time'}
                    </p>
                  )}
                </div>
                {isActive && (
                  <span className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-[#2548AB] text-white">
                    <svg className="h-2.5 w-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex items-center gap-1.5">
          <h3 className="text-[13px] font-bold text-gray-900 dark:text-slate-100">Priority</h3>
          <InfoHint text="How urgent is this order?" />
        </div>
        {/* Selection pills (not a segmented tab bar) so priority reads as a
            choice consistent with the Order type cards + Delivery type pills —
            same bordered/brand-ring active state, plus a tone dot per level. */}
        <div className="mt-2 grid grid-cols-3 gap-2">
          {priorityOptions.map((option) => {
            const isActive = priority === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setPriority(option.value)}
                aria-pressed={isActive}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 transition-all ${
                  isActive
                    ? 'border-[#2548AB] bg-[#2548AB]/5 shadow-sm ring-2 ring-[#2548AB]/15'
                    : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600'
                }`}
              >
                <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${option.dot}`} />
                <span className={`text-[12.5px] font-bold ${isActive ? 'text-gray-900 dark:text-slate-100' : 'text-gray-600 dark:text-slate-300'}`}>
                  {option.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Delivery type — pick the rate that applies (or leave on Auto).
          Options + rates are read from the merchant's delivery-fee
          settings; the chosen type drives the live fee quote. */}
      {(deliveryFeesData?.delivery_types?.length ?? 0) > 0 && (
        <div className="rounded-2xl border border-gray-300 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-800/60">
          <div className="flex items-center gap-1.5">
            {/* Under distance / zones / package-size pricing the delivery type
                doesn't change the fee, so the type picker is hidden (the type
                is derived automatically) and the card is simply the fee. */}
            <h3 className="text-[13px] font-bold text-gray-900 dark:text-slate-100">{showTypePicker ? 'Delivery type' : 'Delivery fee'}</h3>
            <InfoHint text={isStorePickup
              ? 'The customer collects this order at the store, so there is no delivery leg and no delivery type — just an optional charge.'
              : typeAffectsPrice
                ? 'Which delivery rate applies. Auto picks the best match for this order; pick a type to set it yourself.'
                : 'Calculated from the pricing model you chose in Settings. Delivery type does not change this fee, so it is picked automatically for the order.'} />
          </div>
          {showTypePicker && (
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => { setDeliveryTypeOverride(null); setDeliveryFeeOverride(undefined); }}
              aria-pressed={deliveryTypeOverride === null}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-left transition-all ${
                deliveryTypeOverride === null
                  ? 'border-[#2548AB] bg-[#2548AB]/5 shadow-sm ring-2 ring-[#2548AB]/15'
                  : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600'
              }`}
            >
              <span className="text-[12.5px] font-bold text-gray-900 dark:text-slate-100">Auto</span>
              <span className="text-[11px] font-semibold text-gray-500 dark:text-slate-400">
                {deliveryFeesData?.delivery_types?.find((t) => t.key === derivedDeliveryType)?.label ?? derivedDeliveryType}
              </span>
            </button>
            {deliveryFeesData?.delivery_types?.map((t) => {
              const rate =
                deliveryFeesData.delivery_fees[t.key]
                ?? deliveryFeesData.defaults?.[t.key]
                ?? getPlatformDefaultFee(t.key as DeliveryType);
              // Advertise the COMPOSED fee this order would be charged with
              // that type — distance, zone, package and surcharge rules
              // included — so selecting a chip moves the total by exactly
              // the number on the chip. The active type is pinned to the
              // authoritative live quote (server once it lands); the bare
              // base rate is only a last-ditch fallback.
              const chipFee = t.key === derivedDeliveryType
                ? deliveryFeeQuote.fee
                : (perTypeFees?.[t.key] ?? rate);
              const isActive = deliveryTypeOverride === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => { setDeliveryTypeOverride(t.key); setDeliveryFeeOverride(undefined); }}
                  aria-pressed={isActive}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-all ${
                    isActive
                      ? 'border-[#2548AB] bg-[#2548AB]/5 shadow-sm ring-2 ring-[#2548AB]/15'
                      : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600'
                  }`}
                >
                  <span className="text-[12.5px] font-bold text-gray-900 dark:text-slate-100">{t.label}</span>
                  {!isStorePickup && typeAffectsPrice && chipFee > 0 && (
                    <span className="text-[11px] font-semibold text-[#2548AB] dark:text-blue-300">{fmt(chipFee)}</span>
                  )}
                </button>
              );
            })}
          </div>
          )}
          {!typeAffectsPrice && (
            <p className="mt-2 text-[11px] text-gray-500 dark:text-slate-400">
              Priced by your {pricingConfig?.strategy === 'distance' ? 'distance' : pricingConfig?.strategy === 'zones' ? 'zone' : 'package-size'} rules from Settings — the breakdown below shows how.
            </p>
          )}
          {/* Scheduled orders resolve the Auto type to the Scheduled rate —
              without this note the fee silently jumping on the Order-type
              switch reads as a pricing bug rather than the configured rate. */}
          {orderType === 'scheduled' && showTypePicker && deliveryTypeOverride === null && derivedDeliveryType === 'scheduled' && (
            <p className="mt-2 text-[11px] text-gray-500 dark:text-slate-400">
              Scheduled orders use your Scheduled delivery rate — pick another type above to charge a different rate.
            </p>
          )}
          {/* Zone pricing with an uncovered drop-off quotes $0 — say WHY the
              fee is empty instead of leaving a bare "$0.00 / no charges". */}
          {zoneCoverage && !zoneCoverage.matched && (
            <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
              {zoneCoverage.postcodeResolved
                ? 'This drop-off is outside your delivery zones, so no zone fee applies. Check the zone postcodes in Settings → Delivery rates, or override the fee below.'
                : 'No postcode could be read from the drop-off address, so no delivery zone can match. Add a postcode to the address, or override the fee below.'}
            </p>
          )}

          {/* The ONE place the delivery fee is shown itemized AND can be
              overridden. The editable headline lets the merchant type a
              per-order fee right where the calculation is explained; Review
              only displays the final figure (read-only). "Edit rates" opens
              Settings in a NEW TAB so the in-progress order is never lost. */}
          <div className="mt-3">
            <DeliveryFeeQuoteCard
              editable
              explainLines
              currency={currency}
              label={isStorePickup ? 'Delivery fee (optional)' : 'How this fee is calculated'}
              fee={deliveryFeeQuote.fee}
              breakdown={deliveryFeeQuote.breakdown}
              overrideValue={deliveryFeeOverride}
              onOverrideChange={setDeliveryFeeOverride}
              onReset={() => setDeliveryFeeOverride(undefined)}
              loading={isStorePickup ? false : !deliveryFeesData}
              loadingLabel="Loading delivery rates from Settings…"
              refreshing={quoteRefreshing}
              footer={
                isStorePickup ? (
                  <p className="text-[10px] text-gray-400 dark:text-slate-500">
                    Store pickup has no delivery fee — leave it at $0, or add a charge here if this order needs one.
                  </p>
                ) : (
                  <>
                    <p className="text-[10px] text-gray-400 dark:text-slate-500">
                      Type a different amount to override the calculated fee for this order — Reset returns to the live quote.
                    </p>
                    {!isCustomerMode && (
                      <p className="mt-1 text-[10px] text-gray-400 dark:text-slate-500">
                        Calculated from your delivery rates ·{' '}
                        <button
                          type="button"
                          onClick={() => window.open('/dashboard/settings?tab=delivery', '_blank', 'noopener')}
                          className="font-medium text-[#2548AB] hover:text-[#1a3278]"
                        >
                          Edit rates (opens in a new tab)
                        </button>
                      </p>
                    )}
                  </>
                )
              }
            />
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-gray-300 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-800/60">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h3 className="text-[13px] font-bold text-gray-900 dark:text-slate-100">Payment</h3>
            <InfoHint text="How the recipient is paying for this order." />
          </div>
          {/* Surface the live order total here so the merchant has context for
              the cash amount without leaving the payment step. Discounted —
              matches the Review total and what the driver collects. */}
          {orderTotalDue > 0 && (
            <span className="text-[12px] font-semibold text-gray-500 dark:text-slate-400">
              Order total <span className="text-gray-900 dark:text-slate-100">{fmt(orderTotalDue)}</span>
            </span>
          )}
        </div>
        <div className="mt-2">
          <label className={labelClass}>Payment method</label>
          <div className="grid grid-cols-2 gap-2">
            {/* Float the active option to slot 1 so its input panel
                (Cash amount / Payment details) can sit beside it on
                the same row in slot 2 instead of dropping below as a
                full-width strip. Card / Online have no input panel,
                but we still float the selected one to the front so
                the chosen method always reads as the primary item. */}
            {[...paymentOptions].sort((a, b) => {
              if (a.value === paymentMethod) return -1;
              if (b.value === paymentMethod) return 1;
              return 0;
            }).map((option) => {
              const isActive = paymentMethod === option.value;
              return (
                <React.Fragment key={option.value}>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod(option.value);
                      // The COD collect amount is auto-synced to the live
                      // order total by useAdvancedCreateOrder until the
                      // merchant types their own figure — no seed needed.
                      setCashOnDelivery(option.value === 'cash');
                    }}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                      isActive
                        ? 'border-[#2548AB] bg-[#2548AB]/5 ring-2 ring-[#2548AB]/15'
                        : 'border-gray-200 bg-white hover:border-gray-300 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className={`text-[13px] font-semibold leading-tight ${isActive ? 'text-[#2548AB] dark:text-blue-300' : 'text-gray-900 dark:text-slate-100'}`}>{option.label}</p>
                      <p className="mt-0.5 truncate text-[10px] text-gray-500 dark:text-slate-400">{isStorePickup ? pickupPaymentDesc(option.value, option.desc) : option.desc}</p>
                    </div>
                    <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      isActive ? 'border-[#2548AB] bg-[#2548AB] text-white' : 'border-gray-300 bg-white dark:border-slate-600 dark:bg-slate-800'
                    }`}>
                      {isActive && (
                        <svg className="h-2.5 w-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </span>
                  </button>
                  {option.value === 'cash' && paymentMethod === 'cash' && (
                    <div className="rounded-xl border border-[#2548AB]/20 bg-[#2548AB]/5 p-2">
                      <label className={`${labelClass} text-[10px]`}>Cash amount<RequiredMark /></label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={codAmount}
                        onChange={(e) => {
                          // Numbers only — strip any letters/symbols, keep a single
                          // decimal point and at most 2 decimal places (currency).
                          const raw = e.target.value.replace(/[^\d.]/g, '');
                          const dot = raw.indexOf('.');
                          const cleaned = dot === -1
                            ? raw
                            : raw.slice(0, dot + 1) + raw.slice(dot + 1).replace(/\./g, '').slice(0, 2);
                          setCodAmount(cleaned);
                          // A typed value stops the auto-sync with the order
                          // total; clearing the field resumes it.
                          setCodAmountDirty(cleaned.trim() !== '');
                        }}
                        placeholder="e.g. 25.00"
                        className="min-h-[30px] w-full rounded-md border border-gray-200 bg-white px-2 py-1 text-[12px] leading-4 text-gray-900 placeholder:text-[12px] placeholder:text-gray-400 focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
                      />
                      <p className="mt-1 text-[10px] text-gray-500 dark:text-slate-400">{isStorePickup ? 'Amount you collect at pickup.' : 'Amount the driver collects on delivery.'} Matches the order total until you edit it.</p>
                      {stepError && !codAmount.trim() && (
                        <p className="mt-1 text-[11px] font-medium text-red-600">Enter the cash amount collected.</p>
                      )}
                      {codGapCents !== 0 && (
                        <p className={`mt-1 text-[11px] font-medium ${
                          codGapCents > 0
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}>
                          {codGapCents > 0
                            ? `Cash amount is ${fmt(codGapCents / 100)} more than the order total (${fmt(orderTotalDue)}) — ${isStorePickup ? 'you owe' : 'the driver owes'} the difference back.`
                            : `Cash amount is ${fmt(-codGapCents / 100)} short of the order total (${fmt(orderTotalDue)}). Collect the full amount — the difference would go unrecorded.`}
                        </p>
                      )}
                    </div>
                  )}
                  {option.value === 'other' && paymentMethod === 'other' && (
                    <div className="rounded-xl border border-[#2548AB]/20 bg-[#2548AB]/5 p-2">
                      <label className={`${labelClass} text-[10px]`}>Payment details<RequiredMark /></label>
                      <textarea
                        value={otherPaymentDetails}
                        onChange={(e) => setOtherPaymentDetails(e.target.value)}
                        placeholder="e.g. Invoice 30 days, bank transfer, split, …"
                        rows={2}
                        className="min-h-[44px] w-full resize-y rounded-md border border-gray-200 bg-white px-2 py-1 text-[12px] leading-4 text-gray-900 placeholder:text-[12px] placeholder:text-gray-400 focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
                      />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tags moved to the Review step so handling flags,
          reporting tags, and custom tags are confirmed on the
          final review before the order is placed. */}

      {/* Driver assignment — store pickup has no driver, so the
          whole card is swapped for a short banner. */}
      {isStorePickup && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm dark:border-emerald-700/40 dark:bg-emerald-900/20">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </div>
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold text-gray-900 dark:text-slate-100">No driver needed</h3>
              <p className="text-[12px] text-gray-600 dark:text-slate-300">The customer collects this order at the store, so it isn't dispatched to a driver.</p>
            </div>
          </div>
        </div>
      )}
      {!isStorePickup && (
      <DriverAssignmentCard drivers={drivers} isCustomerMode={isCustomerMode} orderType={orderType} />
      )}

      {/* Dispatch notes — internal ops note shown on the order detail and the
          Review step. Merchant-only: the customer-mode payload never carries
          dispatch fields. Until now this field was displayed on Review/details
          but had no input anywhere in the wizard. */}
      {!isCustomerMode && (
        <div className="rounded-2xl border border-gray-300 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-800/60">
          <div className="flex items-center gap-1.5">
            <h3 className="text-[13px] font-bold text-gray-900 dark:text-slate-100">Dispatch notes</h3>
            <InfoHint text="Internal note for your dispatch team. Never shown to the customer or driver app." />
          </div>
          <textarea
            value={dispatchNotes}
            onChange={(e) => setDispatchNotes(e.target.value)}
            placeholder="Internal note for dispatch (optional)"
            rows={2}
            className="mt-2 min-h-[44px] w-full resize-y rounded-md border border-gray-200 bg-white px-2 py-1 text-[12px] leading-4 text-gray-900 placeholder:text-[12px] placeholder:text-gray-400 focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
          />
        </div>
      )}

    </div>
  );
};

export default OptionsStep;
