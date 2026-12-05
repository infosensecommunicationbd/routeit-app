import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ScheduleModal } from '../../../../dashboard/orders/advancedCreate/dialogs/ScheduleModal';
import RequiredMark from '../../../../../components/common/RequiredMark';
import DeliveryFeeQuoteCard from '../../../../../components/common/DeliveryFeeQuoteCard';
import { InfoHint } from '../../../../../components/common/InfoHint';
import { segmentedButtonClass, segmentedTrackClass } from '../../../../../components/common/orderWizard/tokens';
import { wallTimeToUtcIso, formatOrderStamp, getMerchantTimezone } from '../../../../../utils/date';
import { merchantNowWall } from '../../../../../utils/merchantNow';
import type { CustomerDeliveryRate, DeliveryPricingStrategy } from '../../../../../services/settings';
import type { SavedPaymentMethod } from '../../../../../services/wallet';
import type {
  CustomerDeliveryType,
  CustomerOrderPriority,
  CustomerPaymentMethod,
} from '../../orderData';
import {
  DELIVERY_FEES,
  DELIVERY_TYPE_LABELS,
  INPUT_CLASS,
  LABEL_CLASS,
  SECTION_CARD_CLASS,
} from './constants';
import { formatMoney } from '../../../../../utils/money';
import { isPaymentMethodOffered } from './paymentOptions';
import { walletCoversOrder, toCents } from './walletPayment';
import { cardCanPay } from './cardPayment';

interface OptionsStepProps {
  deliveryType: CustomerDeliveryType;
  setDeliveryType: (v: CustomerDeliveryType) => void;
  /** "Auto" — the wizard derives the delivery speed instead of the customer
   *  pinning one (mirrors the merchant's null delivery-type override). */
  autoDeliveryType: boolean;
  setAutoDeliveryType: (v: boolean) => void;
  /** Valid on-demand speed to restore when the customer flips "Scheduled" →
   *  "Dispatch now" — a merchant-configured key, snapped in the parent. */
  onDemandDefaultDeliveryType: CustomerDeliveryType;
  /** Merchant-configured delivery types + real effective rates. `null`
   *  (loading / unreachable) falls back to the static legacy chips. */
  deliveryRates: CustomerDeliveryRate[] | null;
  /** Server-composed fee per delivery type, priced against the same context
   *  as the live quote. Null until the first quote lands. */
  quotedTypeFees: Record<string, number> | null;
  /** NAME of the merchant's pricing model (no rules). Distance / zones /
   *  package_size price every delivery type the same, so the type chips
   *  hide and the card reads "Delivery fee" — mirroring the merchant
   *  wizard. `null` (loading / older backend) keeps the chips. */
  pricingStrategy: DeliveryPricingStrategy | null;
  /** Live server-quoted delivery fee (fallback per-type rate until the
   *  quote lands) — shown itemized here, where the type is picked. */
  deliveryFee: number;
  /** Per-line composition behind the fee (base + distance + zone +
   *  time-of-day surcharges). Empty until the first quote lands. */
  deliveryFeeBreakdown: Array<{ label: string; amount: number }>;
  /** True once a real server quote has landed. A $0 figure only reads as
   *  "free delivery" when the server actually said so — a zeroed fallback
   *  per-type rate proves nothing about what order creation will bill
   *  (non-flat models ignore the per-type rate entirely). */
  quoteLoaded: boolean;
  priority: CustomerOrderPriority;
  setPriority: (v: CustomerOrderPriority) => void;
  scheduledDate: string;
  setScheduledDate: (v: string) => void;
  scheduledTime: string;
  setScheduledTime: (v: string) => void;
  paymentMethod: CustomerPaymentMethod;
  setPaymentMethod: (v: CustomerPaymentMethod) => void;
  savedCards: SavedPaymentMethod[];
  selectedCardId: number | string | null;
  setSelectedCardId: (v: number | string | null) => void;
  notes: string;
  setNotes: (v: string) => void;
  /** Auto-fills to the delivery total when the customer picks cash. */
  cashAmount: string;
  setCashAmount: (v: string) => void;
  /** Free-form details for the "Other" payment arrangement. Persisted on the
   *  order's `payment_details`. */
  otherPaymentDetails: string;
  setOtherPaymentDetails: (v: string) => void;
  /** The delivery total used to auto-fill the cash amount. */
  orderTotal: number;
  /** Store pickup hides the delivery-type chips (no delivery to price). */
  isStorePickup: boolean;
  /** Merchant's ISO 4217 currency code — formats the rate + total the same
   *  way order creation bills them (no hardcoded USD). */
  currency: string;
  /** The customer's wallet balance in major units, or null while it is not
   *  known (loading, failed, or held in another currency than the store's). */
  walletBalance: number | null;
  /** Opens the wallet top-up. Offered next to the Wallet option when the
   *  balance does not cover the order. */
  onTopUpWallet: () => void;
  /** The store has connected its own Stripe, so Card can be chosen. */
  cardAvailable: boolean;
}

/** On-demand rate types shown as the "Delivery type" chips. `scheduled` is
 *  handled separately by the order-type card, so it isn't a speed choice. */
const RATE_TYPES: CustomerDeliveryType[] = ['standard', 'express', 'same_day'];

// Dot colours match the merchant wizard's priority chips (slate / amber /
// rose) so the same priority reads the same on both surfaces.
const PRIORITY_OPTIONS: Array<{ value: CustomerOrderPriority; label: string; dot: string }> = [
  { value: 'normal', label: 'Normal', dot: 'bg-slate-400' },
  { value: 'high', label: 'High', dot: 'bg-amber-500' },
  { value: 'urgent', label: 'Urgent', dot: 'bg-rose-500' },
];

/** Payment methods — same four the merchant wizard offers (Card / Cash /
 *  Online / Other), phrased for the customer paying for their own order.
 *  Which of them the customer can actually pick is decided in
 *  paymentOptions.ts (card and online are held back until an order can be
 *  charged at checkout). */
const PAYMENT_OPTIONS: Array<{ value: CustomerPaymentMethod; label: string; desc: string }> = [
  { value: 'card', label: 'Card', desc: 'Pay by card when you place the order.' },
  { value: 'cash', label: 'Cash', desc: 'Pay cash on delivery.' },
  { value: 'online', label: 'Online', desc: 'Pay online ahead of delivery.' },
  { value: 'other', label: 'Other', desc: 'Alternate or custom arrangement.' },
  { value: 'wallet', label: 'Wallet', desc: 'Pay from your wallet balance.' },
];

/** Seed value when the customer first switches to "Scheduled" — tomorrow
 *  at the 09:00 slot so the calendar opens on a valid, savable selection. */
const defaultSchedule = (): { date: string; time: string } => {
  const d = merchantNowWall();
  d.setDate(d.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: '09:00' };
};

/**
 * Label for the chosen schedule, matching the merchant Options step's
 * `formatScheduleSummary` output — "Jul 23, 2026 at 08:30 am".
 *
 * Unlike the merchant helper (which parses the slot in browser-local time),
 * this resolves the wall time in the MERCHANT timezone first, so a customer
 * ordering from another zone sees the same instant the order is actually
 * scheduled for.
 */
const formatScheduledLabel = (date: string, time: string): string => {
  const tz = getMerchantTimezone();
  const iso = wallTimeToUtcIso(date, time, tz);
  if (!iso) return `${date} ${time}`;
  // Same stamp every order page prints ("Dec 5, 09:00 am").
  return formatOrderStamp(iso, tz);
};

const OptionsStep: React.FC<OptionsStepProps> = ({
  deliveryType,
  setDeliveryType,
  autoDeliveryType,
  setAutoDeliveryType,
  onDemandDefaultDeliveryType,
  deliveryRates,
  quotedTypeFees,
  pricingStrategy,
  deliveryFee,
  deliveryFeeBreakdown,
  quoteLoaded,
  priority,
  setPriority,
  scheduledDate,
  setScheduledDate,
  scheduledTime,
  setScheduledTime,
  paymentMethod,
  setPaymentMethod,
  savedCards,
  selectedCardId,
  setSelectedCardId,
  notes,
  setNotes,
  cashAmount,
  setCashAmount,
  otherPaymentDetails,
  setOtherPaymentDetails,
  orderTotal,
  isStorePickup,
  currency,
  walletBalance,
  onTopUpWallet,
  cardAvailable,
}) => {
  // Auto-fill cash amount to the order total whenever the customer switches
  // to cash and the field is blank.
  useEffect(() => {
    if (paymentMethod === 'cash' && cashAmount.trim() === '') {
      setCashAmount(orderTotal > 0 ? orderTotal.toFixed(2) : '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentMethod, orderTotal]);

  // Schedule picker — the shared merchant ScheduleModal (calendar + time slot).
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const scheduleSnapshot = React.useRef<{ date: string; time: string } | null>(null);
  const [scheduleViewMonth, setScheduleViewMonth] = useState<{ year: number; month: number }>(() => {
    const now = merchantNowWall();
    return scheduledDate
      ? { year: Number(scheduledDate.slice(0, 4)), month: Number(scheduledDate.slice(5, 7)) - 1 }
      : { year: now.getFullYear(), month: now.getMonth() };
  });

  const isScheduled = deliveryType === 'scheduled';

  // Store pickup can only be scheduled for the future — there's no on-demand
  // driver to collect the order at the store, so "Dispatch now" is removed and
  // the order type is forced to Scheduled (seeded with a default future slot so
  // the picker opens on a valid selection). The customer must then pick a time.
  useEffect(() => {
    if (!isStorePickup) return;
    if (deliveryType !== 'scheduled') setDeliveryType('scheduled');
    if (!scheduledDate || !scheduledTime) {
      const seed = defaultSchedule();
      if (!scheduledDate) {
        setScheduledDate(seed.date);
        setScheduleViewMonth({
          year: Number(seed.date.slice(0, 4)),
          month: Number(seed.date.slice(5, 7)) - 1,
        });
      }
      if (!scheduledTime) setScheduledTime(seed.time);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStorePickup]);

  const openSchedulePicker = () => {
    scheduleSnapshot.current = { date: scheduledDate, time: scheduledTime };
    if (!scheduledDate || !scheduledTime) {
      const seed = defaultSchedule();
      if (!scheduledDate) {
        setScheduledDate(seed.date);
        setScheduleViewMonth({
          year: Number(seed.date.slice(0, 4)),
          month: Number(seed.date.slice(5, 7)) - 1,
        });
      }
      if (!scheduledTime) setScheduledTime(seed.time);
    }
    setShowScheduleModal(true);
  };

  const orderTypeOptions = [
    { value: 'on_demand' as const, label: 'Dispatch now', desc: 'A driver is matched as soon as one is ready.', iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-300' },
    { value: 'scheduled' as const, label: 'Scheduled', desc: isStorePickup ? 'Pick a date and time to collect.' : 'Pick a date and time for the order.', iconBg: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
  ];
  // Store pickup is schedule-only (no on-demand collection), so drop the
  // "Dispatch now" card and let "Scheduled" fill the row.
  const visibleOrderTypes = isStorePickup
    ? orderTypeOptions.filter((o) => o.value === 'scheduled')
    : orderTypeOptions;

  return (
    <>
    <div className="space-y-4">
      {/* Order type + Priority — combined into one compact card, mirroring
          the merchant Options step. */}
      <div className={SECTION_CARD_CLASS}>
        <div className="flex items-center gap-1.5">
          <h3 className="text-[13px] font-bold text-gray-900 dark:text-slate-100">Order type</h3>
          <InfoHint text={isStorePickup ? 'Store pickup orders are scheduled for a future time.' : 'When should a driver be dispatched?'} />
        </div>
        <div className={`mt-2 grid gap-2 ${isStorePickup ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {visibleOrderTypes.map((opt) => {
            const active = opt.value === 'scheduled' ? isScheduled : !isScheduled;
            return (
              <button
                key={opt.value}
                type="button"
                title={opt.desc}
                onClick={() => {
                  if (opt.value === 'scheduled') {
                    setDeliveryType('scheduled');
                    openSchedulePicker();
                  } else if (isScheduled) {
                    setDeliveryType(onDemandDefaultDeliveryType);
                  }
                }}
                className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-all ${
                  active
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
                  <p className="text-[13px] font-bold leading-tight text-gray-900 dark:text-slate-100">{opt.label}</p>
                  {opt.value === 'scheduled' && active && (
                    <p className="mt-0.5 truncate text-[10px] font-semibold text-[#2548AB]">
                      {scheduledDate && scheduledTime ? formatScheduledLabel(scheduledDate, scheduledTime) : 'Tap to pick date & time'}
                    </p>
                  )}
                </div>
                {active && (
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

        {isScheduled && (
          <div className="mt-3">
            <label className={LABEL_CLASS}>
              Scheduled date &amp; time<RequiredMark />
            </label>
            <button
              type="button"
              onClick={openSchedulePicker}
              className="flex w-full items-center gap-3 rounded-lg border border-gray-200 bg-white px-3.5 py-3 text-left transition-all hover:border-gray-300 hover:shadow-sm dark:border-slate-600 dark:bg-slate-800"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2548AB]/10 text-[#2548AB] dark:bg-[#2548AB]/20 dark:text-blue-300">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold leading-tight text-gray-900 dark:text-slate-100">
                  {scheduledDate && scheduledTime ? formatScheduledLabel(scheduledDate, scheduledTime) : 'Pick date & time'}
                </span>
                <span className="mt-0.5 block text-[11px] text-gray-500 dark:text-slate-400">
                  {scheduledDate && scheduledTime ? 'Tap to change' : 'Choose when your order should arrive'}
                </span>
              </span>
              <svg className="h-4 w-4 shrink-0 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            <p className="mt-1.5 text-[11px] text-gray-500 dark:text-slate-400">
              {isStorePickup
                ? 'Your order will be ready to collect at the store at the time you choose.'
                : 'Held until your scheduled time — a driver is lined up shortly before.'}
            </p>
          </div>
        )}

        <div className="mt-3 flex items-center gap-1.5">
          <h3 className="text-[13px] font-bold text-gray-900 dark:text-slate-100">Priority</h3>
          <InfoHint text="How urgent is this order?" />
        </div>
        <div className={`mt-2 ${segmentedTrackClass} grid-cols-3`}>
          {PRIORITY_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setPriority(option.value)}
              className={`${segmentedButtonClass} gap-1.5 ${priority === option.value ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'}`}
            >
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${option.dot}`} aria-hidden="true" />
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Delivery fee — the speed / rate chips plus the itemized quote,
          shown HERE where the type is picked (mirroring the merchant
          Options step; Review only re-states the figure). Hidden for
          store pickup (no delivery to price). Under distance / zones /
          package-size pricing every type costs the same, so the chips
          hide, the type is derived automatically, and the card is
          simply the fee. Scheduled orders have no speed to pick either,
          so they get the fee card alone. */}
      {!isStorePickup && (() => {
        const typeAffectsPrice = !pricingStrategy || pricingStrategy === 'flat' || pricingStrategy === 'hybrid';
        const showTypeChips = !isScheduled && typeAffectsPrice;
        const modelNoun = pricingStrategy === 'distance' ? 'distance' : pricingStrategy === 'zones' ? 'delivery zone' : 'package size';
        // Until the first server quote lands the breakdown is empty while
        // the fallback per-type rate already shows — name that single
        // figure so the card never claims "no charges apply" beside a fee.
        const cardLines = deliveryFeeBreakdown.length > 0
          ? deliveryFeeBreakdown
          : deliveryFee > 0
            ? [{ label: 'Delivery fee', amount: deliveryFee }]
            : [];
        return (
        <div className={SECTION_CARD_CLASS}>
          <div className="flex items-center gap-1.5">
            <h3 className="text-[13px] font-bold text-gray-900 dark:text-slate-100">{showTypeChips ? 'Delivery type' : 'Delivery fee'}</h3>
            <InfoHint text={showTypeChips
              ? 'How fast you want it. The rate updates the order total.'
              : !typeAffectsPrice
                ? `Calculated from the ${modelNoun} for this order — the delivery type doesn't change it.`
                : 'The delivery fee for your scheduled order.'} />
          </div>
          {showTypeChips && (
          <div className="mt-2 flex flex-wrap gap-2">
            {/* "Auto" — leaves the speed to the wizard (merchant parity). The
                muted sublabel names the type it resolved to, so the customer
                can still see what they're getting. */}
            <button
              type="button"
              onClick={() => setAutoDeliveryType(true)}
              aria-pressed={autoDeliveryType}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-left transition-all ${
                autoDeliveryType
                  ? 'border-[#2548AB] bg-[#2548AB]/5 shadow-sm ring-2 ring-[#2548AB]/15'
                  : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600'
              }`}
            >
              <span className="text-[12.5px] font-bold text-gray-900 dark:text-slate-100">Auto</span>
              <span className="text-[11px] font-semibold text-gray-500 dark:text-slate-400">
                {deliveryRates?.find((r) => r.key === deliveryType)?.label
                  ?? DELIVERY_TYPE_LABELS[deliveryType]
                  ?? deliveryType}
              </span>
            </button>
            {(deliveryRates && deliveryRates.length > 0
              ? deliveryRates
                  .filter((r) => r.key !== 'scheduled')
                  .map((r) => ({ key: r.key, label: r.label, rate: r.rate }))
              : RATE_TYPES.map((k) => ({ key: k, label: DELIVERY_TYPE_LABELS[k], rate: DELIVERY_FEES[k] }))
            ).map(({ key, label, rate }) => {
              // A pinned chip is only "active" when Auto is off — otherwise
              // Auto and the derived type would both look selected.
              const active = !autoDeliveryType && deliveryType === key;
              // Show the COMPOSED fee the server priced for this type against
              // the current order context (distance, zone, package, schedule),
              // matching the merchant wizard's per-type chips. `rate` — the
              // bare base rate — is only the pre-quote fallback; showing it
              // once rules apply made a chip move the total by a different
              // amount than it advertised. The active chip is pinned to the
              // live quote so it can never disagree with the breakdown below.
              const chipFee = active
                ? deliveryFee
                : (quotedTypeFees?.[key] ?? rate);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => { setAutoDeliveryType(false); setDeliveryType(key); }}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-all ${
                    active
                      ? 'border-[#2548AB] bg-[#2548AB]/5 shadow-sm ring-2 ring-[#2548AB]/15'
                      : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600'
                  }`}
                >
                  <span className="text-[12.5px] font-bold text-gray-900 dark:text-slate-100">{label}</span>
                  {chipFee > 0 && (
                    <span className="text-[11px] font-semibold text-[#2548AB] dark:text-blue-300">{formatMoney(chipFee, currency)}</span>
                  )}
                </button>
              );
            })}
          </div>
          )}
          {!typeAffectsPrice && (
            <p className="mt-2 text-[11px] text-gray-500 dark:text-slate-400">
              Priced by {modelNoun} — the breakdown below shows how.
            </p>
          )}
          {/* Read-only quote card — customers see how the fee is composed
              but can't override it (only the merchant wizard can). */}
          <div className="mt-3">
            <DeliveryFeeQuoteCard
              explainLines
              currency={currency}
              label="How this fee is calculated"
              fee={deliveryFee}
              breakdown={cardLines}
              emptyLabel={quoteLoaded
                ? 'No delivery charges apply to this order.'
                : 'Waiting for the delivery quote…'}
            />
          </div>
        </div>
        );
      })()}

      {/* Payment — the merchant Card / Cash / Online / Other grid, with the
          customer's saved-card wallet shown under "Card". */}
      <div className={SECTION_CARD_CLASS}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h3 className="text-[13px] font-bold text-gray-900 dark:text-slate-100">Payment</h3>
            <InfoHint text="How you'd like to pay for this delivery." />
          </div>
          {orderTotal > 0 && (
            <span className="text-[12px] font-semibold text-gray-500 dark:text-slate-400">
              Order total <span className="text-gray-900 dark:text-slate-100">{formatMoney(orderTotal, currency)}</span>
            </span>
          )}
        </div>

        <div className="mt-2">
          <label className={LABEL_CLASS}>Payment method</label>
          <div className="grid grid-cols-2 gap-2">
            {/* Float the active option to slot 1 so its input panel (Cash
                amount / Payment details) sits beside it, matching the merchant. */}
            {PAYMENT_OPTIONS.filter((option) => isPaymentMethodOffered(option.value, cardAvailable)).sort((a, b) => {
              if (a.value === paymentMethod) return -1;
              if (b.value === paymentMethod) return 1;
              return 0;
            }).map((option) => {
              const isActive = paymentMethod === option.value;
              // The wallet pays the whole order or nothing, so it can only be
              // picked while the balance covers the total.
              const isWallet = option.value === 'wallet';
              // A card cannot be charged less than the card network's smallest
              // amount, so a very small order says so instead of failing at pay.
              const isCard = option.value === 'card';
              const cardUsable = !isCard || cardCanPay(orderTotal);
              const walletUsable = (!isWallet || walletCoversOrder(walletBalance, orderTotal)) && cardUsable;
              const desc = isWallet
                ? (walletBalance === null ? 'Balance unavailable' : `Balance ${formatMoney(walletBalance, currency)}`)
                : isCard && !cardUsable
                  ? 'Too small to pay by card'
                  : option.desc;
              return (
                <React.Fragment key={option.value}>
                  <button
                    type="button"
                    disabled={!walletUsable}
                    aria-disabled={!walletUsable}
                    onClick={() => {
                      if (!walletUsable) return;
                      setPaymentMethod(option.value);
                      // Only a card can carry a saved-card id; clear it otherwise.
                      if (option.value !== 'card') setSelectedCardId(null);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                      !walletUsable ? 'cursor-not-allowed opacity-60 ' : ''
                    }${
                      isActive
                        ? 'border-[#2548AB] bg-[#2548AB]/5 ring-2 ring-[#2548AB]/15'
                        : 'border-gray-200 bg-white hover:border-gray-300 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className={`text-[13px] font-semibold leading-tight ${isActive ? 'text-[#2548AB] dark:text-blue-300' : 'text-gray-900 dark:text-slate-100'}`}>{option.label}</p>
                      <p className="mt-0.5 truncate text-[10px] text-gray-500 dark:text-slate-400">{desc}</p>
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
                  {isWallet && !walletUsable && (
                    <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 dark:border-amber-500/30 dark:bg-amber-500/10">
                      <p className="text-[11px] text-amber-800 dark:text-amber-200">
                        {walletBalance === null
                          ? 'Your wallet balance could not be loaded, so it cannot pay for this order.'
                          : `Your wallet balance is ${formatMoney(Math.max(0, (toCents(orderTotal) - toCents(walletBalance)) / 100), currency)} short of this order.`}
                      </p>
                      {walletBalance !== null && (
                        <button
                          type="button"
                          onClick={onTopUpWallet}
                          className="shrink-0 rounded-lg bg-[#2548AB] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#1e3d8f]"
                        >
                          Top up wallet
                        </button>
                      )}
                    </div>
                  )}
                  {option.value === 'cash' && paymentMethod === 'cash' && (
                    <div className="rounded-xl border border-[#2548AB]/20 bg-[#2548AB]/5 p-2">
                      {/* Informational only — the cash figure isn't part of the
                          submit payload (customer COD amount is resolved by the
                          backend), so it carries no required semantics. */}
                      <label className={`${LABEL_CLASS} text-[10px]`}>Cash amount</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={cashAmount}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^\d.]/g, '');
                          const dot = raw.indexOf('.');
                          const cleaned = dot === -1
                            ? raw
                            : raw.slice(0, dot + 1) + raw.slice(dot + 1).replace(/\./g, '').slice(0, 2);
                          setCashAmount(cleaned);
                        }}
                        placeholder="e.g. 25.00"
                        className="min-h-[30px] w-full rounded-md border border-gray-200 bg-white px-2 py-1 text-[12px] leading-4 text-gray-900 placeholder:text-[12px] placeholder:text-gray-400 focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
                      />
                      <p className="mt-1 text-[10px] text-gray-500 dark:text-slate-400">Defaults to the order total — edit if it differs.</p>
                    </div>
                  )}
                  {option.value === 'other' && paymentMethod === 'other' && (
                    <div className="rounded-xl border border-[#2548AB]/20 bg-[#2548AB]/5 p-2">
                      <label className={`${LABEL_CLASS} text-[10px]`}>Payment details<RequiredMark /></label>
                      <textarea
                        value={otherPaymentDetails}
                        onChange={(e) => setOtherPaymentDetails(e.target.value)}
                        placeholder="e.g. Bank transfer, split, pay at store, …"
                        rows={2}
                        className="min-h-[44px] w-full resize-y rounded-md border border-gray-200 bg-white px-2 py-1 text-[12px] leading-4 text-gray-900 placeholder:text-[12px] placeholder:text-gray-400 focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
                      />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Saved-card wallet — shown under the grid when "Card" is chosen.
              Picking a card charges it; "Add new card" (no selection) means
              pay by card on delivery. */}
          {paymentMethod === 'card' && savedCards.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400 dark:text-slate-500">Saved cards</p>
              {savedCards.map((card) => {
                const active = selectedCardId === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setSelectedCardId(card.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
                      active
                        ? 'border-[#2548AB] bg-[#2548AB]/5 ring-2 ring-[#2548AB]/15'
                        : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className={`flex h-7 w-10 shrink-0 items-center justify-center rounded-md text-[10px] font-bold ${
                        active ? 'bg-[#2548AB] text-white' : 'bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-slate-300'
                      }`}>
                        {card.brand.slice(0, 4).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-semibold text-gray-900 dark:text-slate-100">
                          {card.brand} ••••{card.last4}
                        </p>
                        {card.exp_month && card.exp_year && (
                          <p className="text-[10px] text-gray-500 dark:text-slate-400">
                            Expires {String(card.exp_month).padStart(2, '0')}/{String(card.exp_year).slice(-2)}
                          </p>
                        )}
                      </div>
                    </div>
                    {card.is_default && (
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-[2px] text-[10px] font-semibold text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300">
                        Default
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setSelectedCardId(null)}
                className={`w-full rounded-xl border px-3 py-2 text-[11px] font-semibold transition-all ${
                  selectedCardId === null
                    ? 'border-[#2548AB] bg-[#2548AB]/5 text-[#2548AB] ring-2 ring-[#2548AB]/15'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:border-slate-600'
                }`}
              >
                Add new card
              </button>
            </div>
          )}
        </div>

        {/* Order-level "Delivery instructions" removed — the per-stop "Notes
            for driver" on the Delivery step's drop-off card already captures
            this, and having both made customers enter the same thing twice. */}
      </div>
    </div>
    {showScheduleModal && createPortal(
      <ScheduleModal
        scheduleViewMonth={scheduleViewMonth}
        setScheduleViewMonth={setScheduleViewMonth}
        scheduledDate={scheduledDate}
        setScheduledDate={setScheduledDate}
        scheduledTime={scheduledTime}
        setScheduledTime={setScheduledTime}
        onClose={() => setShowScheduleModal(false)}
        onCancel={() => {
          const s = scheduleSnapshot.current;
          if (s) {
            setScheduledDate(s.date);
            setScheduledTime(s.time);
          }
          setShowScheduleModal(false);
        }}
      />,
      document.body,
    )}
    </>
  );
};

export default OptionsStep;
