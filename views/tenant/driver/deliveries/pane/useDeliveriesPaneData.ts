import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Delivery } from '../../../../../data/mockDashboardData';
import { translate } from '../../../../../services/i18n';
import { fetchDriverOrders, type DriverOrder } from '../../../../../services/driverApp';
import { fetchTenantAuthConfig } from '../../../../../services/tenant';
import { resolveMerchantLogoUrl } from '../../../../../services/settings';
import { getAuthSession } from '../../../../../services/auth';
import { useOwnDriverPosition } from '../../hooks/useOwnDriverPosition';
import { FALLBACK_DRIVER } from './constants';
import { toDelivery } from './helpers';
import type { MerchantBrand } from './types';

interface UseDeliveriesPaneData {
  deliveries: Delivery[];
  setDeliveries: React.Dispatch<React.SetStateAction<Delivery[]>>;
  deliveriesLoading: boolean;
  liveError: string | null;
  /** Re-reads the active deliveries now (also what the 20 s poll runs). */
  reload: () => Promise<void>;
  /** Applies an order returned by a status change to the lists at once. */
  applyOrder: (order: DriverOrder) => Delivery;
  customerNamesById: Record<string, string>;
  driverOrdersById: Record<string, DriverOrder>;
  merchantBrand: MerchantBrand;
  ownPosition: { lat: number; lng: number } | null;
  ownPositionIsLive: boolean;
  ownVehicleType: string | null;
  /** The signed-in driver's own profile photo — shown in the centre of
   *  their map pin (vehicle icon shrinks to the badge), matching how the
   *  merchant + customer maps render the same driver. */
  ownAvatarUrl: string | null;
}

export const useDeliveriesPaneData = (): UseDeliveriesPaneData => {
  // Start empty (with a loading flag for the first paint); never seeded with
  // sample orders.
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [deliveriesLoading, setDeliveriesLoading] = useState(true);
  const [liveError, setLiveError] = useState<string | null>(null);
  const hasLoadedOnceRef = useRef(false);

  /** Customer-name lookup keyed by the projected delivery id. The
   *  `Delivery` type (shared with the merchant view) doesn't carry the
   *  customer name, but the API row does - stash it here so the dropoff
   *  marker can show the recipient's initials/photo (e.g. "SH") instead
   *  of falling back to the address ("Hn" from "House no…"). */
  const [customerNamesById, setCustomerNamesById] = useState<Record<string, string>>({});

  /** Raw DriverOrder rows keyed by the projected delivery id (the
   *  `api-${id}` shape `toDelivery` uses). The ProofOfDeliveryModal
   *  needs the API-shaped order rather than the Delivery projection,
   *  so we stash the originals at fetch time and look them up when
   *  the driver taps "Complete delivery". */
  const [driverOrdersById, setDriverOrdersById] = useState<Record<string, DriverOrder>>({});

  /** Merchant brand (logo + display name) - fetched once from the public
   *  tenant-config endpoint. Mirrored from the merchant Deliveries map
   *  so the pickup pin shows the warehouse logo here too. */
  const [merchantBrand, setMerchantBrand] = useState<MerchantBrand>({ logoUrl: '', name: '' });
  useEffect(() => {
    const session = getAuthSession();
    const domain = session?.tenant?.domain;
    if (!domain) return;
    let cancelled = false;
    fetchTenantAuthConfig(domain)
      .then((cfg) => {
        if (cancelled) return;
        setMerchantBrand({
          logoUrl: resolveMerchantLogoUrl(cfg.logo_url) || '',
          name: cfg.tenant_name || session?.tenant?.name || '',
        });
      })
      .catch(() => { /* leave empty - fallback initials still render */ });
    return () => { cancelled = true; };
  }, []);

  // Pull the driver's real assignment list from the API - both on mount and
  // every 20s so freshly auto-assigned orders created on either the merchant
  // or customer side appear without a manual refresh. A failure preserves the
  // last successful list rather than blanking it out on a transient hiccup.
  //
  // useCallback has no deps because every value it touches (FALLBACK_DRIVER
  // and the setters) has a stable identity - earlier this depended on a
  // per-render object literal which made the effect re-run every render and
  // fired a fetch storm.
  const loadLive = useCallback(async () => {
    try {
      // Live runs only. This board is the working surface — assigned /
      // picked-up / on-the-way runs with the map and status actions. The
      // full record (delivered, failed, cancelled) lives on the Order
      // history page; loading it here too made the two surfaces read as
      // duplicates of each other.
      const orders = await fetchDriverOrders('active');
      setLiveError(null);
      const projected = orders.map((o) => toDelivery(o, FALLBACK_DRIVER));
      setDeliveries(projected);
      // Capture the customer name from each API row so the dropoff pin
      // can render the recipient's initials/photo. The projected
      // Delivery shape doesn't have this field - the lookup map is the
      // simplest plumbing without forking the shared type.
      const names: Record<string, string> = {};
      const ordersById: Record<string, DriverOrder> = {};
      orders.forEach((o, idx) => {
        const id = projected[idx]?.id;
        if (!id) return;
        if (o.customer?.name) names[id] = o.customer.name;
        ordersById[id] = o;
      });
      setCustomerNamesById(names);
      setDriverOrdersById(ordersById);
      hasLoadedOnceRef.current = true;
    } catch (err) {
      // A failed load shows the error state (with a retry) in dev and
      // production alike — never sample orders. A transient failure after a
      // good load keeps the last list on screen.
      setLiveError(err instanceof Error ? err.message : translate('driver.deliveries.loadFailedShort'));
    } finally {
      setDeliveriesLoading(false);
    }
  }, []);

  /** Folds an order the API just returned (a status change answers with the
   *  updated order, lifecycle stamps included) into the lists right away, so
   *  the timeline shows the new stamp without waiting for the next poll. Returns
   *  the refreshed Delivery for callers that keep their own selection copy. */
  const applyOrder = useCallback((order: DriverOrder): Delivery => {
    const id = `api-${order.id}`;
    const delivery = toDelivery(order, FALLBACK_DRIVER);
    setDeliveries((prev) => prev.map((d) => (d.id === id ? delivery : d)));
    // Merge, so list-only fields the status answer may omit (my rating, the
    // customer's review) are not wiped before the next poll restores them.
    setDriverOrdersById((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], ...order } } : prev));
    return delivery;
  }, []);

  useEffect(() => {
    void loadLive();
    const iv = setInterval(() => { void loadLive(); }, 20000);
    return () => clearInterval(iv);
  }, [loadLive]);

  /* The signed-in driver's own position + profile visuals for the map
   * pin — from the shared useOwnDriverPosition hook so this pane and the
   * dashboard-home Current delivery card resolve the SAME origin (live
   * GPS → home fallback) and show the same distance/ETA. */
  const own = useOwnDriverPosition();

  return {
    deliveries,
    setDeliveries,
    deliveriesLoading,
    liveError,
    reload: loadLive,
    applyOrder,
    customerNamesById,
    driverOrdersById,
    merchantBrand,
    ownPosition: own.position,
    ownPositionIsLive: own.isLive,
    ownVehicleType: own.vehicleType,
    ownAvatarUrl: own.avatarUrl,
  };
};
