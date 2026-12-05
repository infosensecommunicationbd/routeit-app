import { useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchDeliveryFees,
  fetchDeliveryPricing,
  quoteDeliveryFee,
  quoteDeliveryFeeRemote,
  quoteDeliveryFeeForCustomer,
  extractPostcodeFromAddress,
  haversineKm,
  type DeliveryFeesSettings,
  type DeliveryPricingConfig,
  type DeliveryFeeType,
  type DeliveryQuoteResponse,
} from '../../../../../services/settings';
import { getDeliveryFee as getPlatformDefaultFee } from '../../constants';
import { getMerchantTimezone, wallTimeToUtcIso } from '../../../../../utils/date';
import type { DeliveryType } from '../../types';
import type { AddressPoint, OrderType } from '../types';

/**
 * Delivery-fee quote chain for the create-order wizard — the merchant's
 * delivery rates + dynamic pricing rules, the debounced customer-mode
 * server quote poll, the derived delivery type, the per-order fee/type
 * overrides, and the fee/total figures the summary + payload read.
 *
 * This hook is the single source of truth for the fee and total: every
 * step (Items, Options, Review) and the submit payload consume
 * `effectiveDeliveryFee` / `orderTotal` from here, so the numbers can
 * never disagree between pages. Store pickup zeroes the fee at this
 * source for the same reason.
 */
export function useDeliveryFeeQuote({
  isCustomerMode,
  isStorePickup,
  orderType,
  scheduledDate,
  scheduledTime,
  priority,
  deliverTo,
  collectionFrom,
  routeDistanceKm,
  submittedWeightKg,
  submittedVolumeL,
  itemsSubtotal,
}: {
  isCustomerMode: boolean;
  /** Store pickup — the customer collects at the store, so the quoted
   *  delivery fee defaults to 0 and no quotes are fetched. An explicit
   *  Review-step override still applies (optional pickup charge); the
   *  backend mirrors both rules. */
  isStorePickup: boolean;
  orderType: OrderType;
  scheduledDate: string;
  scheduledTime: string;
  priority: 'normal' | 'high' | 'urgent';
  deliverTo: AddressPoint[];
  collectionFrom: AddressPoint;
  routeDistanceKm: number;
  submittedWeightKg: number | undefined;
  submittedVolumeL: number | undefined;
  itemsSubtotal: number;
}) {
  // Tenant's delivery rates + dynamic pricing rules. Used to preview
  // the delivery fee live in the items panel and Review summary, so
  // the merchant sees the same number the backend will charge at
  // order creation. Both fetches are best-effort — on failure we
  // fall back to the platform default fee. The merchant flow reads
  // owner-scoped endpoints; customer mode hits a tenant-scoped
  // /customer/delivery-quote that returns just the computed fee +
  // breakdown (no full config disclosure).
  const [deliveryFeesData, setDeliveryFeesData] = useState<DeliveryFeesSettings | null>(null);
  const [pricingConfig, setPricingConfig] = useState<DeliveryPricingConfig | null>(null);
  // Backend-computed quote for customer mode — refreshed when the
  // inputs (delivery type, distance, postcode, scheduled time) change.
  const [customerQuote, setCustomerQuote] = useState<DeliveryQuoteResponse | null>(null);
  // Backend-computed quote for merchant mode. The server runs the exact
  // engine that prices the order at creation (including base-fee
  // resolution the client can't fully mirror, e.g. curated-type default
  // fees), so once it has answered it wins over the local JS mirror.
  // Tagged with the delivery type it was requested FOR: after the merchant
  // switches type, the old type's answer must not masquerade as the new
  // type's fee for the debounce+RTT window (or forever, if the re-quote
  // fails) — a mismatched tag falls back to the JS mirror instead.
  const [merchantQuote, setMerchantQuote] = useState<{ forType: string; quote: DeliveryQuoteResponse } | null>(null);
  // Monotonic sequence for merchant quote requests — a superseded request
  // must neither overwrite a newer answer nor clear the "Updating…" hint
  // while the newer request is still in flight.
  const quoteSeqRef = useRef(0);
  // Per-order override for the computed delivery fee. `undefined` =
  // use the live preview; a number = the merchant typed in their own
  // figure. Sent as `delivery_fee` on submit so the backend persists
  // the same number the user saw.
  const [deliveryFeeOverride, setDeliveryFeeOverride] = useState<number | undefined>(undefined);
  // Per-order delivery-type pick. `null` = auto (derive from the order and
  // snap to the merchant's configured types); a string = the merchant
  // explicitly chose one of their configured delivery types on the Options
  // step, which then drives the fee quote. Options + rates come from the
  // merchant's delivery-fee settings (`deliveryFeesData`).
  const [deliveryTypeOverride, setDeliveryTypeOverride] = useState<string | null>(null);
  // True while a merchant server quote is in flight — the fee card shows a
  // subtle "Updating…" hint so the number settling a moment later (server
  // quote replacing the local mirror) reads as a refresh, not a glitch.
  const [quoteRefreshing, setQuoteRefreshing] = useState(false);
  // (The delivery fees + pricing mount fetch lives at the bottom of this
  // hook — a previous second, mode-gated copy of it was removed.)

  // Pick a delivery type from the form heuristics. This is what the
  // order is submitted as today — extracted here so the summary can
  // preview the matching per-type rate before submit. Typed as
  // DeliveryFeeType so the rate-lookup paths below are exhaustive.
  //
  // Once the merchant's curated `delivery_types` list has loaded we
  // snap the heuristic pick onto an actual key from that list:
  //   - if the heuristic key still exists, keep it (covers the common
  //     case where the merchant uses the seed defaults)
  //   - otherwise pick the first merchant-defined type so a tenant
  //     who deleted "standard" / "scheduled" / "express" / "parcel"
  //     still gets a valid key submitted instead of a 422.
  const derivedDeliveryType: DeliveryFeeType = useMemo(() => {
    const merchantKeys = deliveryFeesData?.delivery_types?.map((t) => t.key) ?? [];
    // An explicit merchant pick (the Options-step "Delivery type" card) wins
    // whenever it's still a valid configured type; otherwise fall back to the
    // heuristic below.
    if (deliveryTypeOverride && (merchantKeys.length === 0 || merchantKeys.includes(deliveryTypeOverride))) {
      return deliveryTypeOverride;
    }
    const heuristic = orderType === 'scheduled'
      ? 'scheduled'
      : deliverTo.length > 1
        ? 'parcel'
        : priority === 'urgent'
          ? 'express'
          : 'standard';
    if (merchantKeys.length === 0) return heuristic;
    if (merchantKeys.includes(heuristic)) return heuristic;
    return merchantKeys[0];
  }, [orderType, deliverTo.length, priority, deliveryFeesData, deliveryTypeOverride]);

  // The distance the fee is actually quoted on: the road-snapped route
  // distance once the routing engine resolves it, with a pickup →
  // first-dropoff haversine as the pre-route backup so the fee preview
  // still reacts to pin movement. Displayed next to the fee row, so it
  // must always match the quote's basis — never show haversine km beside
  // a road-km fee.
  const previewDistanceKm = useMemo(() => {
    if (routeDistanceKm > 0) return routeDistanceKm;
    const pickup = collectionFrom.coords;
    const drop = deliverTo[0]?.coords;
    if (!pickup || !drop) return null;
    return haversineKm(pickup, drop);
  }, [routeDistanceKm, collectionFrom.coords, deliverTo]);

  // Best-effort dropoff postcode for zone matching. Mirrors
  // OrderService::extractPostcode so the preview here matches what
  // the backend will pick when it re-runs the quote.
  const previewPostcode = useMemo(
    () => extractPostcodeFromAddress(deliverTo[0]?.address ?? null),
    [deliverTo],
  );

  // Customer mode: poll the tenant-scoped /customer/delivery-quote
  // endpoint whenever inputs change. Debounced lightly so dragging
  // pins or typing addresses doesn't fire dozens of requests. The
  // server's answer is the source of truth — no client-side mirror
  // is needed for customer mode since the customer doesn't have
  // access to the full pricing config. Falls back silently if the
  // tenant middleware can't resolve (e.g. preview environments).
  useEffect(() => {
    if (!isCustomerMode) return;
    const timer = window.setTimeout(() => {
      // Anchor the picked wall clock to the MERCHANT timezone before sending
      // it to the server quote. A raw `new Date(...).toISOString()` anchors to
      // the BROWSER zone; the backend then converts to the tenant zone and
      // matches surcharge windows at the wrong hour — a fee the merchant never
      // saw gets quoted and (via the locked payload) persisted. Mirrors the
      // submit path's wallTimeToUtcIso anchoring.
      const when = orderType === 'scheduled' && scheduledDate && scheduledTime
        ? (wallTimeToUtcIso(scheduledDate, scheduledTime, getMerchantTimezone()) || undefined)
        : undefined;
      const distance = routeDistanceKm > 0
        ? routeDistanceKm
        : (previewDistanceKm ?? undefined);
      quoteDeliveryFeeForCustomer({
        delivery_type: derivedDeliveryType,
        distance_km: distance ?? undefined,
        postcode: previewPostcode ?? undefined,
        weight_kg: submittedWeightKg ?? undefined,
        volume_l: submittedVolumeL ?? undefined,
        when,
      })
        .then(setCustomerQuote)
        .catch(() => { /* leave previous quote — keeps the UI from flickering on transient errors */ });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [isCustomerMode, derivedDeliveryType, routeDistanceKm, previewDistanceKm, previewPostcode, submittedWeightKg, submittedVolumeL, orderType, scheduledDate, scheduledTime]);

  // Merchant mode: poll the owner-scoped delivery-pricing/quote endpoint
  // whenever inputs change — the same debounce/keep-last-on-error shape
  // as the customer poll above. The server answer is what the order will
  // actually be charged; the JS mirror below only bridges the gap until
  // the first response (or a failed request).
  useEffect(() => {
    // Store pickup has no fee to quote — skip the request entirely.
    if (isCustomerMode || isStorePickup) return;
    const timer = window.setTimeout(() => {
      // Anchor the picked wall clock to the MERCHANT timezone before sending
      // it to the server quote. A raw `new Date(...).toISOString()` anchors to
      // the BROWSER zone; the backend then converts to the tenant zone and
      // matches surcharge windows at the wrong hour — a fee the merchant never
      // saw gets quoted and (via the locked payload) persisted. Mirrors the
      // submit path's wallTimeToUtcIso anchoring.
      const when = orderType === 'scheduled' && scheduledDate && scheduledTime
        ? (wallTimeToUtcIso(scheduledDate, scheduledTime, getMerchantTimezone()) || undefined)
        : undefined;
      const distance = routeDistanceKm > 0
        ? routeDistanceKm
        : (previewDistanceKm ?? undefined);
      // Sequence the request: only the LATEST one may write the quote or
      // clear the refreshing hint, so overlapping responses can't land out
      // of order or blank "Updating…" while a newer request is in flight.
      const seq = ++quoteSeqRef.current;
      setQuoteRefreshing(true);
      quoteDeliveryFeeRemote({
        delivery_type: derivedDeliveryType,
        distance_km: distance ?? undefined,
        postcode: previewPostcode ?? undefined,
        weight_kg: submittedWeightKg ?? undefined,
        volume_l: submittedVolumeL ?? undefined,
        when,
      })
        .then((quote) => {
          if (quoteSeqRef.current === seq) setMerchantQuote({ forType: derivedDeliveryType, quote });
        })
        .catch(() => { /* keep the mirror / previous server quote — no flicker on transient errors */ })
        .finally(() => {
          if (quoteSeqRef.current === seq) setQuoteRefreshing(false);
        });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [isCustomerMode, isStorePickup, derivedDeliveryType, routeDistanceKm, previewDistanceKm, previewPostcode, submittedWeightKg, submittedVolumeL, orderType, scheduledDate, scheduledTime]);

  // Live delivery-fee quote that mirrors what the backend will compute
  // at order creation. Both modes surface the server's last quote (the
  // authoritative number); the merchant-mode JS mirror below covers the
  // window before the first server response so the summary reacts
  // instantly. Falls back to 0 until either source is loaded.
  const deliveryFeeQuote = useMemo(() => {
    // Store pickup has no delivery leg, so there's no delivery fee by default —
    // the customer collects at the store. The merchant can still add one via
    // the Review fee override (deliveryFeeOverride) if a charge applies; that
    // path is independent of this preview quote.
    if (isStorePickup) {
      return { fee: 0, breakdown: [] as Array<{ label: string; amount: number }> };
    }
    if (isCustomerMode) {
      return customerQuote
        ? { fee: customerQuote.fee, breakdown: customerQuote.breakdown }
        : { fee: 0, breakdown: [] as Array<{ label: string; amount: number }> };
    }
    // Only honor a server quote computed for the CURRENT delivery type —
    // after a type switch, the JS mirror covers the gap until the matching
    // re-quote lands (or indefinitely if it fails), so the fee row and the
    // active type chip never show the previous type's price.
    if (merchantQuote && merchantQuote.forType === derivedDeliveryType) {
      return { fee: merchantQuote.quote.fee, breakdown: merchantQuote.quote.breakdown };
    }
    if (!deliveryFeesData) {
      return { fee: 0, breakdown: [] as Array<{ label: string; amount: number }> };
    }
    const baseRate =
      deliveryFeesData.delivery_fees[derivedDeliveryType]
      ?? deliveryFeesData.defaults[derivedDeliveryType]
      ?? getPlatformDefaultFee(derivedDeliveryType as DeliveryType);
    if (!pricingConfig) {
      return { fee: baseRate, breakdown: baseRate > 0 ? [{ label: 'Base rate', amount: baseRate }] : [] };
    }
    const distance = routeDistanceKm > 0 ? routeDistanceKm : previewDistanceKm;
    // Anchor surcharge-window matching to the MERCHANT timezone — the same rule
    // the server-quote effect above already uses — so this JS mirror flags the
    // exact same late-night / weekend windows the backend charges (otherwise a
    // browser in a different zone shows a surcharge the order never bills, which
    // is what made the delivery-type chips appear to swap). Scheduled orders
    // turn the picked wall time into a true UTC instant first, so reading it
    // back in the merchant zone recovers the entered hour; on_demand uses "now".
    const tz = getMerchantTimezone();
    const scheduledIso = orderType === 'scheduled' && scheduledDate && scheduledTime
      ? wallTimeToUtcIso(scheduledDate, scheduledTime, tz)
      : '';
    const when = scheduledIso ? new Date(scheduledIso) : new Date();
    return quoteDeliveryFee(pricingConfig, {
      baseFee: baseRate,
      distanceKm: distance,
      postcode: previewPostcode,
      weightKg: submittedWeightKg ?? null,
      volumeL: submittedVolumeL ?? null,
      when,
      timezone: tz,
    });
  }, [
    isCustomerMode,
    isStorePickup,
    customerQuote,
    merchantQuote,
    deliveryFeesData,
    pricingConfig,
    derivedDeliveryType,
    routeDistanceKm,
    previewDistanceKm,
    previewPostcode,
    submittedWeightKg,
    submittedVolumeL,
    orderType,
    scheduledDate,
    scheduledTime,
  ]);

  // Store pickup: no delivery leg, so the QUOTED fee is 0 and no engine
  // breakdown applies — but an explicit Review-step override still counts
  // (the merchant may charge a pickup/handling fee on a collected order).
  // Resolving it HERE (the single source) keeps the Items/Options/Review
  // displays and the submit payload in lockstep.
  const resolvedDeliveryFeeQuote = isStorePickup
    ? { fee: 0, breakdown: [] as Array<{ label: string; amount: number }> }
    : deliveryFeeQuote;
  const previewDeliveryFee = resolvedDeliveryFeeQuote.fee;
  // Final number we display + send. Override wins; otherwise we use
  // the live preview (which is $0 for store pickup).
  const effectiveDeliveryFee = deliveryFeeOverride ?? previewDeliveryFee;
  const orderTotal = itemsSubtotal + effectiveDeliveryFee;

  // The fee to PERSIST on submit. Send the resolved fee whenever we hold a real
  // quote source for the CURRENT delivery type — merchant rates loaded, a
  // customer OR merchant server quote in hand, an explicit override, or store
  // pickup (whose $0 is intentional). Only when nothing has resolved do we omit
  // it and let the backend recompute. The old submit-side gate keyed only on
  // `deliveryFeesData || customerQuote`, so a failed mount rates-fetch dropped a
  // server-quoted fee the merchant had already confirmed on Review — the order
  // then persisted a backend-recomputed fee different from the reviewed total.
  const hasResolvedDeliveryFee =
    isStorePickup ||
    deliveryFeeOverride !== undefined ||
    !!deliveryFeesData ||
    !!customerQuote ||
    merchantQuote?.forType === derivedDeliveryType;
  const deliveryFeeForPayload = hasResolvedDeliveryFee ? effectiveDeliveryFee : deliveryFeeOverride;

  // Composed per-type fee for the Options-step delivery-type chips. Runs
  // the SAME JS pricing mirror as the live preview against the current
  // order context (distance, postcode, package, schedule), so a chip
  // advertises the full fee selecting it would produce — not just the bare
  // base rate, which used to move the total by a different amount than the
  // chip showed once distance/zone/surcharge rules kicked in. The active
  // type's chip is pinned to the authoritative live quote by the consumer.
  const perTypeFees = useMemo<Record<string, number> | null>(() => {
    if (isCustomerMode || isStorePickup || !deliveryFeesData) return null;
    const distance = routeDistanceKm > 0 ? routeDistanceKm : previewDistanceKm;
    // Same merchant-tz anchoring as deliveryFeeQuote above — every chip must
    // price the surcharge window on the tenant clock, not the browser's, or the
    // unselected chips disagree with the selected (server-quoted) one.
    const tz = getMerchantTimezone();
    const scheduledIso = orderType === 'scheduled' && scheduledDate && scheduledTime
      ? wallTimeToUtcIso(scheduledDate, scheduledTime, tz)
      : '';
    const when = scheduledIso ? new Date(scheduledIso) : new Date();
    const fees: Record<string, number> = {};
    for (const t of deliveryFeesData.delivery_types ?? []) {
      const baseRate = deliveryFeesData.delivery_fees[t.key]
        ?? deliveryFeesData.defaults[t.key]
        ?? getPlatformDefaultFee(t.key as DeliveryType);
      fees[t.key] = pricingConfig
        ? quoteDeliveryFee(pricingConfig, {
            baseFee: baseRate,
            distanceKm: distance,
            postcode: previewPostcode,
            weightKg: submittedWeightKg ?? null,
            volumeL: submittedVolumeL ?? null,
            when,
            timezone: tz,
          }).fee
        : baseRate;
    }
    return fees;
  }, [
    isCustomerMode,
    isStorePickup,
    deliveryFeesData,
    pricingConfig,
    routeDistanceKm,
    previewDistanceKm,
    previewPostcode,
    submittedWeightKg,
    submittedVolumeL,
    orderType,
    scheduledDate,
    scheduledTime,
  ]);

  // Zone-coverage check for the fee card: with zone pricing configured, say
  // out loud when the drop-off matches NO enabled pricing zone — an unmatched
  // zone quotes $0 with no explanation ("fee appears 0 regardless of customer
  // location"), which reads as a broken calculator instead of an uncovered
  // address. Mirrors the zone loop in quoteDeliveryFee, including the paused-
  // zone skip. Null = indicator not applicable (no zones / store pickup /
  // customer mode handles its own messaging).
  const zoneCoverage = useMemo<{ matched: boolean; postcodeResolved: boolean } | null>(() => {
    const strategyUsesZones = pricingConfig?.strategy === 'zones' || pricingConfig?.strategy === 'hybrid';
    const zones = (pricingConfig?.zones ?? []).filter((z) => z.enabled !== false);
    if (isCustomerMode || isStorePickup || !strategyUsesZones || zones.length === 0) return null;
    if (!deliverTo[0]?.address) return null;
    const distance = routeDistanceKm > 0 ? routeDistanceKm : previewDistanceKm;
    const pc = (previewPostcode ?? '').trim().toLowerCase();
    const matched = zones.some((zone) => {
      if (zone.match_type === 'postcodes') {
        return pc !== '' && (zone.postcodes || []).some((p) => String(p).trim().toLowerCase() === pc);
      }
      if (zone.match_type === 'distance_max_km') {
        return distance != null && (zone.distance_max_km ?? 0) > 0 && Number(distance) <= Number(zone.distance_max_km);
      }
      return false;
    });
    return { matched, postcodeResolved: pc !== '' };
  }, [isCustomerMode, isStorePickup, pricingConfig, deliverTo, routeDistanceKm, previewDistanceKm, previewPostcode]);

  // Pull the merchant's delivery fees + pricing rules once on mount so
  // the order summary can preview the live delivery charge. Both calls
  // are best-effort — the summary degrades gracefully when either
  // fails (just shows $0 until the merchant configures rates).
  useEffect(() => {
    let cancelled = false;
    fetchDeliveryFees()
      .then((data) => { if (!cancelled) setDeliveryFeesData(data); })
      .catch(() => { /* leave null — summary falls back to 0 */ });
    fetchDeliveryPricing()
      .then((data) => { if (!cancelled) setPricingConfig(data); })
      .catch(() => { /* leave null — summary uses flat per-type fee only */ });
    return () => { cancelled = true; };
  }, []);

  return {
    deliveryFeesData, pricingConfig, customerQuote,
    deliveryFeeOverride, setDeliveryFeeOverride,
    deliveryTypeOverride, setDeliveryTypeOverride,
    derivedDeliveryType,
    previewDistanceKm, previewPostcode,
    deliveryFeeQuote: resolvedDeliveryFeeQuote,
    previewDeliveryFee, effectiveDeliveryFee, orderTotal,
    deliveryFeeForPayload,
    perTypeFees, quoteRefreshing,
    zoneCoverage,
  };
}
