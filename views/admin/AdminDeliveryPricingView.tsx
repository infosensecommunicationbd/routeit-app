import React from 'react';
import { DeliveryTab } from '../dashboard/settings/tabs/DeliveryTab';
import type { DeliveryTabApi } from '../dashboard/settings/hooks/useDeliveryTab';
import {
  fetchPlatformDeliveryFees,
  updatePlatformDeliveryFees,
  fetchPlatformDeliveryPricing,
  updatePlatformDeliveryPricing,
} from '../../services/settings';

/* ------------------------------------------------------------------ */
/*  Platform delivery pricing — super-admin defaults                  */
/* ------------------------------------------------------------------ */
/*
 * Reuses the merchant delivery-rates editor (`DeliveryTab`) verbatim, but
 * injects the platform-level service functions so every read/write hits the
 * admin endpoints (no tenant scoping). These rows are the system defaults each
 * merchant inherits and can override from their own Settings → Delivery rates.
 */

// Resolved once so the object identity is stable across renders — the editor's
// load effects depend on these functions, so a fresh object each render would
// re-fetch in a loop.
const PLATFORM_DELIVERY_API: DeliveryTabApi = {
  fetchFees: fetchPlatformDeliveryFees,
  updateFees: updatePlatformDeliveryFees,
  fetchPricing: fetchPlatformDeliveryPricing,
  updatePricing: updatePlatformDeliveryPricing,
};

const AdminDeliveryPricingView: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">Platform settings</p>
        <h2 className="mt-2 text-2xl font-bold text-slate-900">Platform delivery pricing</h2>
        <p className="mt-1 text-sm text-slate-600">
          These are the defaults every merchant inherits and can override.
        </p>
      </header>

      {/* The merchant editor, wired to the platform endpoints. The intro banner
          restates the inheritance rule inline so it stays visible as the admin
          scrolls through the rate sections. */}
      <DeliveryTab
        api={PLATFORM_DELIVERY_API}
        platform
        intro={
          <div className="rounded-xl border border-[#2548AB]/20 bg-[#2548AB]/5 px-4 py-3 text-[12px] text-gray-700">
            Changes here set the platform defaults. Merchants inherit these rates and types, and can override any of them from their own delivery settings. To edit one merchant's own rates, open that merchant under Merchants → Delivery rates.
          </div>
        }
      />
    </div>
  );
};

export default AdminDeliveryPricingView;
