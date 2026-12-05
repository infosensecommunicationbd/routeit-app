import { useEffect, useMemo, useState } from 'react';
import type { AddressData } from '../../../../../components/common/AddressFields';
import {
  quoteDeliveryFeeForCustomer,
  haversineKm,
  type DeliveryQuoteResponse,
} from '../../../../../services/settings';
import { wallTimeToUtcIso } from '../../../../../utils/date';
import type { CustomerDeliveryType } from '../../orderData';
import type { DropoffStop } from './types';

interface Args {
  show: boolean;
  /** Already-normalized wire key (the modal maps legacy 'same_day' to
   *  'express' only when the merchant has no real 'same_day' type). */
  deliveryType: CustomerDeliveryType;
  scheduledDate: string;
  scheduledTime: string;
  /** IANA merchant timezone — the schedule's wall time is anchored to it,
   *  exactly like the scheduled_at the order will persist. */
  tenantTimezone: string;
  pickupAddress: AddressData;
  dropoffs: DropoffStop[];
  pickupLat: number | null;
  pickupLng: number | null;
  /** Branch→dropoff distance the backend actually bills on (the order ships
   *  from the selected covering branch, which overrides the pickup coords).
   *  When present it's the distance the fee is quoted on, so the preview equals
   *  the persisted fee; null falls back to the customer-pickup haversine. */
  billingDistanceKm?: number | null;
  /** Package weight (kg) / volume (liters) from the wizard's package card.
   *  Forwarded so a merchant's package-size tier is already priced into
   *  the previewed fee — create bills the same tier, so omitting these
   *  made the preview lower than the charge. */
  weightKg?: number;
  volumeL?: number;
}

export const useDeliveryQuote = ({
  show,
  deliveryType,
  scheduledDate,
  scheduledTime,
  tenantTimezone,
  pickupAddress,
  dropoffs,
  pickupLat,
  pickupLng,
  billingDistanceKm,
  weightKg,
  volumeL,
}: Args) => {
  // Server-computed delivery quote (distance + zone + time-of-day rules
  // composed by DeliveryPricingService). Refreshed whenever the inputs
  // that feed pricing change so the customer sees the same fee the
  // backend will charge — including peak-hour surcharges based on the
  // chosen pickup time. Falls back to the static DELIVERY_FEES preview
  // until the first quote lands (and any time the storefront can't
  // reach the tenant pricing endpoint).
  const [deliveryQuote, setDeliveryQuote] = useState<DeliveryQuoteResponse | null>(null);
  // First dropoff's coords + a rough "distance from pickup" so the
  // quote engine has a distance_km signal even before the customer
  // hits the route step on a saved-address pickup.
  const previewDistanceKm = useMemo(() => {
    // Prefer the branch→dropoff distance the backend bills on, so the previewed
    // fee equals the persisted fee; fall back to the customer-pickup haversine
    // until a covering branch resolves.
    if (typeof billingDistanceKm === 'number' && billingDistanceKm >= 0) {
      return billingDistanceKm;
    }
    const firstStop = dropoffs.find((s) => typeof s.lat === 'number' && typeof s.lng === 'number');
    if (!firstStop || pickupLat === null || pickupLng === null) return null;
    return haversineKm(
      { lat: pickupLat, lng: pickupLng },
      { lat: firstStop.lat as number, lng: firstStop.lng as number },
    );
  }, [dropoffs, pickupLat, pickupLng, billingDistanceKm]);
  useEffect(() => {
    if (!show) return;
    // Debounce so we don't fire one request per keystroke in the
    // scheduled-date input; the backend's quote() is cheap but the
    // round-trip adds up on noisy inputs.
    const timer = window.setTimeout(() => {
      // The exact instant the order will persist as scheduled_at — wall
      // time anchored to the MERCHANT timezone. Previously this sent the
      // bare date (browser-parsed midnight), so time-of-day surcharges
      // were previewed for the wrong moment.
      // Only a SCHEDULED order prices against a future instant. After the
      // customer toggles back to "Dispatch now" the stale scheduledDate/Time
      // must not keep pricing the preview at the abandoned slot — the backend
      // prices "now" then. Gate on the delivery type, not just the presence of
      // the date fields.
      const when = deliveryType === 'scheduled' && scheduledDate && scheduledTime
        ? (wallTimeToUtcIso(scheduledDate, scheduledTime, tenantTimezone) ?? undefined)
        : undefined;
      const postcode = pickupAddress.postalCode || dropoffs[0]?.address.postalCode || undefined;
      quoteDeliveryFeeForCustomer({
        delivery_type: deliveryType,
        distance_km: previewDistanceKm ?? undefined,
        postcode,
        weight_kg: weightKg ?? undefined,
        volume_l: volumeL ?? undefined,
        when,
      })
        .then(setDeliveryQuote)
        .catch(() => { /* keep previous quote — avoids overlay flicker on transient errors */ });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [show, deliveryType, previewDistanceKm, pickupAddress.postalCode, dropoffs, scheduledDate, scheduledTime, tenantTimezone, weightKg, volumeL]);

  // Composed per-type fees for the delivery-type chips, keyed by type. Priced
  // server-side against the SAME context as `deliveryQuote`, so a chip shows
  // the full fee picking it would produce (distance / zone / package / peak
  // surcharge included) and the selected chip always agrees with the
  // breakdown beneath it. Null until the first quote lands — callers fall
  // back to the base rate from /customer/delivery-rates meanwhile.
  const quotedTypeFees = useMemo<Record<string, number> | null>(() => {
    if (!deliveryQuote?.types || deliveryQuote.types.length === 0) return null;
    const map: Record<string, number> = {};
    deliveryQuote.types.forEach((t) => { map[t.key] = t.fee; });
    return map;
  }, [deliveryQuote]);

  return { deliveryQuote, previewDistanceKm, quotedTypeFees };
};
