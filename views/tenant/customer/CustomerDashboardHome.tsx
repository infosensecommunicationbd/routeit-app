import React, { useEffect, useMemo, useState } from 'react';
import { getAuthSession } from '../../../services/auth';
import { fetchAddresses, type ApiAddress } from '../../../services/addresses';
import { fetchMyCustomerOrders } from '../../../services/orders';
import { fetchOwnCustomerRecord, type ApiCustomer } from '../../../services/customers';
import { OnboardingChecklist } from '../../../components/common/OnboardingChecklist';
import { useOnboardingChecklist } from '../../../components/common/useOnboardingChecklist';
import { buildCustomerOnboardingSteps, CUSTOMER_ONBOARDING_STORAGE_KEY } from './dashboardHome/onboardingSteps';
import { mockCustomerOrders, type CustomerOrder } from './orderData';
import { apiOrderToLocal, buildActivity } from './dashboardHome/helpers';
import { formatMoney } from '../../../utils/money';
import { useMerchantBrand } from '../../../services/merchantBrand';
import { apiCustomerOrderToRouteEtaOrder, apiCustomerOrdersToRouteEtaDrivers } from './orders/helpers';
import { useOrderRouteEta, type RouteEtaDriver, type RouteEtaOrder } from '../../../utils/useOrderRouteEta';
import { formatRouteDuration } from '../../../utils/formatRouteSummary';
import type { QuickStat } from './dashboardHome/types';
import { GreetingHero } from './dashboardHome/components/GreetingHero';
import { QuickStatsGrid } from './dashboardHome/components/QuickStatsGrid';
import { ActiveOrdersPanel } from './dashboardHome/components/ActiveOrdersPanel';
import { RecentActivityPanel } from './dashboardHome/components/RecentActivityPanel';
import { PromoBanner } from './dashboardHome/components/PromoBanner';
import { OffersTeaser } from './dashboardHome/components/OffersTeaser';
import EmptyState from '../../../components/common/EmptyState';


const CustomerDashboardHome: React.FC = () => {
  const [savedAddresses, setSavedAddresses] = useState<ApiAddress[]>([]);
  const [addressesLoaded, setAddressesLoaded] = useState(false);
  // Distinct from addressesLoaded (success-only, drives the "-" stat): this
  // settles on success OR failure so the onboarding `ready` gate never hangs
  // when the addresses fetch fails — the card must still appear.
  const [addressesSettled, setAddressesSettled] = useState(false);

  const customerName = useMemo(() => {
    const session = getAuthSession();
    const fullName = session?.user?.name || 'there';
    return fullName.split(' ')[0];
  }, []);

  // Merchant's configured currency — the SAME source the merchant surfaces and
  // the create-order wizard read, so money on the customer home renders in the
  // tenant currency instead of a hardcoded USD.
  const { currency } = useMerchantBrand();

  useEffect(() => {
    let cancelled = false;
    fetchAddresses()
      .then(({ addresses }) => {
        if (!cancelled) {
          setSavedAddresses(addresses);
          setAddressesLoaded(true);
        }
      })
      .catch(() => {
        // Leave `addressesLoaded` false on failure so the stat keeps showing
        // "-" (unknown) rather than a false "0" — don't claim the customer
        // has zero saved addresses when the fetch never resolved.
      })
      .finally(() => {
        if (!cancelled) setAddressesSettled(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* Customer order history — pulls real data from /customer/orders so the
   * active-orders strip, activity feed, and spend metric reflect this
   * customer. In development only, falls back to the seed when the API is
   * unreachable so the dashboard never renders blank; in production a
   * failed load surfaces an error/retry card instead of fabricated stats. */
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [routeEtaOrders, setRouteEtaOrders] = useState<RouteEtaOrder[]>([]);
  const [routeEtaDrivers, setRouteEtaDrivers] = useState<RouteEtaDriver[]>([]);
  /* True when the customer has more lifetime orders than the single page
   * we fetch here, so the page-derived Delivered/Total spent figures are a
   * lower bound. Used to append a "showing recent 100" qualifier to those
   * tiles instead of presenting a silently truncated total. */
  const [ordersCapped, setOrdersCapped] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [ordersSettled, setOrdersSettled] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setOrdersError(null);
    fetchMyCustomerOrders({ per_page: 100 })
      .then(({ orders: rows, pagination }) => {
        if (!cancelled) {
          setOrders(rows.map(apiOrderToLocal));
          // Coordinate projections for the shared route/ETA hook — the
          // ActiveOrdersPanel ETA stat reads the enriched value below.
          setRouteEtaOrders(rows.map(apiCustomerOrderToRouteEtaOrder));
          // Assigned drivers' live coords (in-flight orders) so the ETA stat
          // reflects the combined driver→pickup→dropoff journey, matching the
          // merchant/dispatcher/driver surfaces.
          setRouteEtaDrivers(apiCustomerOrdersToRouteEtaDrivers(rows));
          setOrdersCapped(pagination.total > rows.length);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (import.meta.env.DEV) {
          setOrders(mockCustomerOrders);
        } else {
          setOrdersError(err instanceof Error ? err.message : 'Failed to load your orders.');
        }
      })
      .finally(() => { if (!cancelled) setOrdersSettled(true); });
    return () => { cancelled = true; };
  }, [reloadKey]);

  /* Customer record — drives onboarding auto-detection (profile completeness)
   * and gates the loyalty "rewards" step behind the tenant's program. Best-
   * effort: a failed load just leaves those steps unticked / the step hidden. */
  const [customerRecord, setCustomerRecord] = useState<ApiCustomer | null>(null);
  const [pointsEnabled, setPointsEnabled] = useState(false);
  const [recordLoaded, setRecordLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetchOwnCustomerRecord()
      .then(({ customer, pointsEnabled: pe }) => {
        if (cancelled) return;
        setCustomerRecord(customer);
        setPointsEnabled(pe);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setRecordLoaded(true); });
    return () => { cancelled = true; };
  }, []);

  const metrics = useMemo(() => {
    const active = orders.filter((o) =>
      !['delivered', 'cancelled', 'failed'].includes(o.status),
    );
    const delivered = orders.filter((o) => o.status === 'delivered');
    const totalSpent = delivered.reduce((sum, o) => sum + o.total, 0);
    return { active: active.length, delivered: delivered.length, totalSpent };
  }, [orders]);

  // Live route ETA from the SAME shared hook every other list surface
  // uses (merchant table, dispatcher board, driver app, customer orders
  // list) — the ActiveOrdersPanel ETA stat was previously a dead field
  // that always rendered '-'.
  const routeInfoById = useOrderRouteEta(routeEtaOrders, routeEtaDrivers);

  const activeOrders = useMemo(
    () =>
      orders
        .filter((o) => !['delivered', 'cancelled', 'failed'].includes(o.status))
        .map((o) => {
          const info = routeInfoById[String(o.id)];
          if (!info || !(info.eta > 0)) return o;
          return { ...o, eta: formatRouteDuration(info.eta), etaMinutes: Math.round(info.eta) };
        })
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    // routeInfoById must be a dependency — without it the ETA stat stays
    // frozen on the instant haversine fallback and never upgrades to the
    // road-snapped value once OSRM resolves.
    [orders, routeInfoById],
  );

  const activity = useMemo(() => buildActivity(orders), [orders]);

  const quickStats: QuickStat[] = [
    {
      label: 'Active orders',
      // Gate on the orders-settled flag so the tile shows "-" during the
      // initial load instead of a false "0" (mirrors the saved-addresses "-").
      value: ordersSettled ? metrics.active.toString() : '-',
      sub: ordersSettled ? (metrics.active > 0 ? 'In progress' : 'Nothing in flight') : 'Loading…',
      iconBg: 'bg-blue-500',
      ringColor: 'ring-blue-500/20',
      to: '/customer/dashboard/orders?filter=active',
      icon: (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
      ),
    },
    {
      label: 'Total orders',
      // Server-authoritative lifetime count (customers.total_orders) — the
      // SAME aggregate the merchant's customer page shows, so the two modules
      // can never disagree. Falls back to counting the loaded page (capped at
      // 100) only if the record fetch failed.
      value: customerRecord
        ? String(customerRecord.total_orders)
        : recordLoaded && ordersSettled ? String(orders.length) : '-',
      sub: customerRecord
        ? 'All time'
        : recordLoaded && ordersSettled ? (ordersCapped ? 'Showing recent 100' : 'All time') : 'Loading…',
      iconBg: 'bg-emerald-500',
      ringColor: 'ring-emerald-500/20',
      to: '/customer/dashboard/orders',
      icon: (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M5 13l4 4L19 7" /></svg>
      ),
    },
    {
      label: 'Saved addresses',
      value: addressesLoaded ? savedAddresses.length.toString() : '-',
      sub: 'Manage delivery spots',
      iconBg: 'bg-violet-500',
      ringColor: 'ring-violet-500/20',
      to: '/customer/dashboard/addresses',
      icon: (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
      ),
    },
    {
      label: 'Total spent',
      // Server aggregate (customers.total_spent) — matches the merchant's
      // customer page figure exactly; client sum over the loaded page is
      // only a fallback when the record fetch failed.
      value: customerRecord
        ? formatMoney(Number(customerRecord.total_spent) || 0, currency)
        : recordLoaded && ordersSettled ? formatMoney(metrics.totalSpent, currency) : '-',
      sub: customerRecord
        ? `${customerRecord.total_orders} ${customerRecord.total_orders === 1 ? 'order' : 'orders'} all time`
        : recordLoaded && ordersSettled
          ? (ordersCapped
            ? `${metrics.delivered} completed orders (recent 100)`
            : `${metrics.delivered} completed orders`)
          : 'Loading…',
      iconBg: 'bg-orange-500',
      ringColor: 'ring-orange-500/20',
      to: '/customer/dashboard/orders?filter=delivered',
      icon: (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
      ),
    },
  ];

  /* ---- Onboarding checklist ---- */
  const onboardingSteps = useMemo(
    () => buildCustomerOnboardingSteps({ pointsEnabled }),
    [pointsEnabled],
  );
  const autoCompletedOnboarding = useMemo(() => {
    const done: string[] = [];
    if (customerRecord?.avatar_url && customerRecord?.phone) done.push('profile');
    if (addressesLoaded && savedAddresses.length > 0) done.push('address');
    // Only an order the customer placed themselves completes this step: an
    // order the store created for them also shows in their list now, and it
    // is not "their first order through the portal".
    if (orders.some((o) => !o.placedByStore)) done.push('order');
    return done;
  }, [customerRecord, addressesLoaded, savedAddresses, orders]);
  const onboarding = useOnboardingChecklist({
    storageKey: CUSTOMER_ONBOARDING_STORAGE_KEY,
    totalSteps: onboardingSteps.length,
    autoCompleted: autoCompletedOnboarding,
    ready: addressesSettled && recordLoaded && ordersSettled,
  });

  return (
    <div className="dashboard-page min-h-screen space-y-6">
      {/* Hero promo banner — purple gradient hero strip at the very
          top of the dashboard (mirrors the marketing-hero pattern).
          Rotates through tenant announcements with side arrows + dot
          indicators. Falls back to compile-time defaults when no
          tenant slides are configured. */}
      <PromoBanner />

      {/* Greeting + quick actions — the subline reports the live active-order
          count, so hold the hero until orders settle rather than flashing a
          false "you're all caught up" while the fetch is still in flight. */}
      {ordersSettled && (
        <GreetingHero customerName={customerName} activeCount={metrics.active} />
      )}

      {/* Getting started — mirrors the merchant onboarding card. Auto-ticks
          profile/address/order from real data; hidden once dismissed or done. */}
      {onboarding.show && (
        <OnboardingChecklist
          title="Getting started"
          subtitle="Complete these steps to set up your account"
          steps={onboardingSteps}
          expanded={onboarding.expanded}
          completedSteps={onboarding.completedSteps}
          onToggleExpanded={onboarding.toggleExpanded}
          onToggleStep={onboarding.toggleStep}
          onDismiss={onboarding.dismiss}
          className=""
        />
      )}

      {ordersError ? (
        /* A failed order load must not render zeroed stats / empty panels as
           if everything were fine — show an explicit error + retry instead. */
        <div className="rounded-2xl border border-gray-100 bg-white p-12 shadow-sm">
          <EmptyState message="Couldn't load your orders" hint={ordersError} />
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f]"
            >
              Try again
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Metric cards */}
          <QuickStatsGrid stats={quickStats} />

          {/* Loyalty offers — self-gating; renders nothing when the program is
              off or there are no advertised codes. */}
          <OffersTeaser />

          {/* Active orders + Recent activity */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <ActiveOrdersPanel activeOrders={activeOrders} currency={currency} loading={!ordersSettled} />
            <RecentActivityPanel activity={activity} loading={!ordersSettled} />
          </div>
        </>
      )}
    </div>
  );
};

export default CustomerDashboardHome;
