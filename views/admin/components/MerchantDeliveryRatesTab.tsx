import React, { useMemo } from 'react';
import { DeliveryTab } from '../../dashboard/settings/tabs/DeliveryTab';
import type { DeliveryTabApi } from '../../dashboard/settings/hooks/useDeliveryTab';
import {
  fetchMerchantDeliveryFees,
  updateMerchantDeliveryFees,
  fetchMerchantDeliveryPricing,
  updateMerchantDeliveryPricing,
} from '../../../services/settings';

/* ------------------------------------------------------------------ */
/*  Admin → per-merchant delivery rates                                */
/* ------------------------------------------------------------------ */
/*
 * Reuses the merchant delivery-rates editor (`DeliveryTab`) verbatim, but
 * injects the merchant-scoped admin service functions so every read/write
 * targets ONE merchant's own rates (resolved by id on the admin routes).
 * This is the platform admin's control over an individual merchant's fees
 * and pricing rules — the same config that merchant edits from their own
 * Settings → Delivery rates, and that prices their live Add order + checkout.
 */

interface MerchantDeliveryRatesTabProps {
  merchantId: string;
  merchantName?: string;
}

const MerchantDeliveryRatesTab: React.FC<MerchantDeliveryRatesTabProps> = ({ merchantId, merchantName }) => {
  // Bind the injected api to this merchantId with a stable identity — the
  // editor's load effects depend on these function references, so a fresh
  // object each render would re-fetch in a loop. Rebuilds only when the
  // selected merchant changes.
  const api = useMemo<DeliveryTabApi>(() => ({
    fetchFees: () => fetchMerchantDeliveryFees(merchantId),
    updateFees: (fees, types) => updateMerchantDeliveryFees(merchantId, fees, types),
    fetchPricing: () => fetchMerchantDeliveryPricing(merchantId),
    updatePricing: (pricing) => updateMerchantDeliveryPricing(merchantId, pricing),
  }), [merchantId]);

  return (
    <DeliveryTab
      api={api}
      intro={
        <div className="rounded-xl border border-[#2548AB]/20 bg-[#2548AB]/5 px-4 py-3 text-[12px] text-gray-700">
          You are editing {merchantName ? `${merchantName}'s` : 'this merchant’s'} own delivery rates — their overrides of the platform defaults. Changes here price this merchant's live orders in Add order and customer checkout.
        </div>
      }
    />
  );
};

export default MerchantDeliveryRatesTab;
