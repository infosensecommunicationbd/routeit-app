import { useEffect, useMemo, useState } from 'react';
import {
  fetchCustomerDeliveryRates,
  type CustomerDeliveryRate,
  type DeliveryPricingStrategy,
} from '../../../../../services/settings';

/**
 * The merchant's configured delivery types with real effective rates,
 * fetched once per modal open from the customer-safe
 * /customer/delivery-rates endpoint. `rates === null` means loading OR
 * failed — callers keep the static legacy chips/fees as the fallback in
 * both cases (same silent-degrade idiom as useOrderModalData), so an
 * unreachable endpoint never blocks placing an order.
 *
 * `pricingStrategy` is the NAME of the merchant's pricing model (no
 * rules). Under distance / zones / package_size every delivery type
 * costs the same, so the Options step hides its type chips and shows
 * the fee alone — mirroring the merchant wizard. `null` (loading,
 * failed, or an older backend) keeps the chips.
 */
export const useCustomerDeliveryRates = ({ show }: { show: boolean }) => {
  const [rates, setRates] = useState<CustomerDeliveryRate[] | null>(null);
  const [pricingStrategy, setPricingStrategy] = useState<DeliveryPricingStrategy | null>(null);

  useEffect(() => {
    if (!show) return;
    let cancelled = false;
    fetchCustomerDeliveryRates()
      .then((payload) => {
        if (cancelled) return;
        setRates(payload.delivery_types);
        setPricingStrategy(payload.pricing_strategy);
      })
      .catch(() => { /* leave null — static fallback chips keep working */ });
    return () => { cancelled = true; };
  }, [show]);

  // key → rate/label lookups for fee fallbacks and Review labels.
  const rateByKey = useMemo(() => {
    if (!rates) return null;
    const map: Record<string, CustomerDeliveryRate> = {};
    rates.forEach((r) => { map[r.key] = r; });
    return map;
  }, [rates]);

  return { rates, rateByKey, pricingStrategy };
};

export default useCustomerDeliveryRates;
