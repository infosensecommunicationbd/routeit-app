import React, { useState, useEffect } from 'react';
import { fetchOrders, Order } from '../../../services/orders';
import { fetchDrivers, fetchDriverStats, createDriver, uploadDriverAvatar, type ApiDriver, type ApiDriverStats } from '../../../services/drivers';
import { fetchMerchantTickets, createMerchantTicket, type ApiSupportTicket } from '../../../services/support';
import { fetchCustomerStats, type ApiCustomerStats } from '../../../services/customers';
import { fetchSecuritySummary, type SecuritySummary } from '../../../services/securityAlerts';
import type { SupportTicketCategory, SupportTicketPriority } from '../../../data/mockDashboardData';
import { computeDelta } from './constants';
import { formatMoney } from '../../../utils/money';
import { useMerchantBrand } from '../../../services/merchantBrand';
import { getMerchantTimezone, formatInMerchantTz } from '../../../utils/date';
import { QuickActions } from './components/QuickActions';
import { SetupProgressCard } from '../setupGuide/SetupProgressCard';
import { MetricCards } from './components/MetricCards';
import { PerformanceMetrics } from './components/PerformanceMetrics';
import { useNavigate } from 'react-router-dom';
import { RecentActivity } from './components/RecentActivity';
import { ActiveDrivers } from './components/ActiveDrivers';
import { RecentTickets } from './components/RecentTickets';
import { SystemAlerts } from './components/SystemAlerts';
import { AddDriverModal } from '../drivers/dialogs/AddDriverModal';
import { AddCustomerModal } from '../customers/dialogs/AddCustomerModal';
import { CreateTicketModal } from '../support/dialogs/CreateTicketModal';
import { useWindowFocusRefresh } from '../../../utils/useWindowFocusRefresh';
import { isDriverOnline } from '../../../services/driverStatus';
import { canAny } from '../../../services/team';
import { sumOrderRevenueCents } from '../../../utils/orderRevenue';

const DashboardHome: React.FC = () => {
  const navigate = useNavigate();

  // A staff role only receives the data its permissions allow — requesting the
  // rest returns 403 and would render as zeros. Each widget is fetched and
  // shown only when the session can see it.
  const canSeeOrders = canAny(['orders.view']);
  const canSeeDrivers = canAny(['drivers.view']);
  const canSeeCustomers = canAny(['customers.view']);
  const canSeeSupport = canAny(['support.view']);
  // Merchant currency + timezone: every amount renders in the configured
  // currency, and day-bucketed metrics (today's revenue / completed today)
  // are cut on the merchant-local calendar rather than the browser's.
  const { currency } = useMerchantBrand();

  /* ---- Real data from API ---- */
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [recentOrdersTotal, setRecentOrdersTotal] = useState(0);
  const [pendingOrders, setPendingOrders] = useState(0);
  const [activeDeliveryCount, setActiveDeliveryCount] = useState(0);
  const [deliveredOrders, setDeliveredOrders] = useState<Order[]>([]);
  const [weekOrders, setWeekOrders] = useState<Order[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);
  // Set when the order-metric fetch throws so the metrics region can show a
  // "couldn't load" banner instead of silently reading as $0 / 0.
  const [ordersError, setOrdersError] = useState(false);

  const [drivers, setDrivers] = useState<ApiDriver[]>([]);
  const [driverStats, setDriverStats] = useState<ApiDriverStats | null>(null);

  /* ---- Account-security snapshot (feeds the "System alerts" panel) ---- */
  const [security, setSecurity] = useState<SecuritySummary | null>(null);
  const [securityError, setSecurityError] = useState(false);
  const [isLoadingDrivers, setIsLoadingDrivers] = useState(true);

  const [tickets, setTickets] = useState<ApiSupportTicket[]>([]);
  const [isLoadingTickets, setIsLoadingTickets] = useState(true);

  const [customerStats, setCustomerStats] = useState<ApiCustomerStats | null>(null);

  const refreshDashboardOrders = async () => {
    // Page through created_at-desc orders until we've covered a time window,
    // then stop. The old single-page fetches (100 delivered / 200 total) meant
    // that once today+yesterday exceeded 100 delivered — or the last 14 days
    // exceeded 200 orders — the older tail fell off the page and the
    // "vs yesterday" / "order growth" deltas were computed from truncated data.
    const fetchOrdersSince = async (cutoffMs: number, status?: string): Promise<Order[]> => {
      const all: Order[] = [];
      const MAX_PAGES = 50; // 5000-row backstop
      for (let page = 1; page <= MAX_PAGES; page++) {
        const res = await fetchOrders({ status, per_page: 100, page, sort_by: 'created_at', sort_dir: 'desc' });
        all.push(...res.orders);
        const lastPage = res.pagination?.last_page ?? 1;
        const oldest = res.orders[res.orders.length - 1];
        // Stop once the last page is reached or the oldest row on this page is
        // already older than the window we need.
        if (page >= lastPage) break;
        if (oldest && new Date(oldest.created_at).getTime() < cutoffMs) break;
      }
      return all;
    };

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const yesterdayStartMs = startOfToday.getTime() - 86400000; // covers today + yesterday
    const twoWeeksAgoMs = Date.now() - 14 * 86400000;           // covers this + last week

    const [recentResult, pendingResult, deliveredList, assignedResult, pickedUpResult, inTransitResult, weekList] = await Promise.all([
      fetchOrders({ per_page: 5, sort_by: 'created_at', sort_dir: 'desc' }),
      fetchOrders({ status: 'pending', per_page: 1, exclude_store_pickup: true }),
      fetchOrdersSince(yesterdayStartMs, 'delivered'),
      fetchOrders({ status: 'assigned', per_page: 1, exclude_store_pickup: true }),
      fetchOrders({ status: 'picked_up', per_page: 1, exclude_store_pickup: true }),
      fetchOrders({ status: 'in_transit', per_page: 1, exclude_store_pickup: true }),
      fetchOrdersSince(twoWeeksAgoMs),
    ]);
    setRecentOrders(recentResult.orders);
    setRecentOrdersTotal(recentResult.pagination.total);
    setPendingOrders(pendingResult.pagination.total);
    setDeliveredOrders(deliveredList);
    // Both counts are DELIVERIES: store pickups (no delivery leg) are excluded
    // server-side, exactly as the Deliveries page's own list excludes them.
    // "Active deliveries" mirrors the Deliveries page's "Active" filter
    // (pending + assigned + picked_up + in_transit) so the card count matches
    // the list it deep-links to — not just in-transit.
    setActiveDeliveryCount(
      pendingResult.pagination.total +
      assignedResult.pagination.total +
      pickedUpResult.pagination.total +
      inTransitResult.pagination.total,
    );
    setWeekOrders(weekList);
  };

  // Load the support-tickets card. Extracted so the create-ticket popup can
  // refresh it after a successful submit without re-running the whole mount
  // effect.
  const loadTickets = () =>
    fetchMerchantTickets({ per_page: 20, sort_by: 'updated_at', sort_dir: 'desc' })
      .then(r => setTickets(r.tickets));

  /* ---- Add Driver modal state ---- */
  const [showAddDriver, setShowAddDriver] = useState(false);
  const [isSubmittingDriver, setIsSubmittingDriver] = useState(false);
  const [addDriverError, setAddDriverError] = useState<string | null>(null);

  const handleAddDriver = async (payload: Parameters<React.ComponentProps<typeof AddDriverModal>['onAddDriver']>[0]) => {
    setIsSubmittingDriver(true);
    setAddDriverError(null);
    try {
      const { driver } = await createDriver({
        first_name: payload.first_name,
        last_name: payload.last_name,
        email: payload.email,
        phone: payload.phone,
        password: payload.password,
        password_confirmation: payload.password_confirmation,
        vehicle_type: payload.vehicle_type,
        vehicle_model: payload.vehicle_model,
        vehicle_plate: payload.vehicle_plate,
        location_id: payload.location_id,
        home_address: payload.home_address,
        home_latitude: payload.home_latitude,
        home_longitude: payload.home_longitude,
        referral_code: payload.referral_code,
      });
      if (payload.photoFile) {
        try {
          await uploadDriverAvatar(driver.id, payload.photoFile);
        } catch (uploadErr) {
          console.error('Driver created but photo upload failed', uploadErr);
        }
      }
      setShowAddDriver(false);
      navigate('/dashboard/drivers');
    } catch (err) {
      setAddDriverError(err instanceof Error ? err.message : 'Failed to add driver');
    } finally {
      setIsSubmittingDriver(false);
    }
  };

  /* ---- Add Customer modal state ---- */
  const [showAddCustomer, setShowAddCustomer] = useState(false);

  /* ---- Add Support Ticket modal state ---- */
  const [showCreateTicket, setShowCreateTicket] = useState(false);
  const [ticketSubmitting, setTicketSubmitting] = useState(false);
  const [ticketDraft, setTicketDraft] = useState({
    subject: '',
    category: 'technical' as SupportTicketCategory,
    priority: 'medium' as SupportTicketPriority,
    source: 'customer' as 'customer' | 'driver' | 'admin' | 'staff' | 'system' | 'other',
    // Selected customer/driver for the "Ticket for" pick. Empty for
    // admin and general tickets, which name no party.
    aboutId: '',
    assignedTo: '' as string,
    orderRef: '',
    message: '',
    tags: [] as string[],
  });

  const createTicket = async () => {
    if (!ticketDraft.subject.trim() || !ticketDraft.message.trim() || ticketSubmitting) return;
    try {
      setTicketSubmitting(true);
      await createMerchantTicket({
        subject: ticketDraft.subject.trim(),
        message: ticketDraft.message.trim(),
        category: ticketDraft.category,
        priority: ticketDraft.priority,
        source: ticketDraft.source,
        assigned_to: ticketDraft.assignedTo || null,
        order_ref: ticketDraft.orderRef.trim() || null,
        tags: ticketDraft.tags,
      });
      setShowCreateTicket(false);
      setTicketDraft({ subject: '', category: 'technical', priority: 'medium', source: 'customer', aboutId: '', assignedTo: '', orderRef: '', message: '', tags: [] });
      // Refresh the Support tickets card so the new ticket shows without leaving
      // the dashboard. Modal stays open on failure so the draft isn't lost.
      await loadTickets().catch(err => console.error('Failed to refresh tickets', err));
    } catch (err) {
      console.error('Failed to create ticket', err);
    } finally {
      setTicketSubmitting(false);
    }
  };

  useEffect(() => {
    if (canSeeOrders) {
      refreshDashboardOrders()
        .then(() => setOrdersError(false))
        .catch(err => { console.error('Failed to load dashboard order metrics', err); setOrdersError(true); })
        .finally(() => setIsLoadingOrders(false));
    } else {
      setIsLoadingOrders(false);
    }

    if (!canSeeDrivers) {
      setIsLoadingDrivers(false);
    } else Promise.all([
      // exclude_suspended: a blocked/suspended driver must not appear in the
      // home active-driver list or on its map.
      fetchDrivers({ per_page: 50, sort_by: 'status', sort_dir: 'asc', exclude_suspended: true }).then(r => r.drivers).catch(err => {
        console.error('Failed to load drivers', err);
        return [] as ApiDriver[];
      }),
      fetchDriverStats().then(r => r.stats).catch(err => {
        console.error('Failed to load driver stats', err);
        return null;
      }),
    ]).then(([driverList, stats]) => {
      setDrivers(driverList);
      setDriverStats(stats);
    }).finally(() => setIsLoadingDrivers(false));

    if (canSeeSupport) {
      loadTickets()
        .catch(err => console.error('Failed to load support tickets', err))
        .finally(() => setIsLoadingTickets(false));
    } else {
      setIsLoadingTickets(false);
    }

    if (canSeeCustomers) {
      fetchCustomerStats()
        .then(r => setCustomerStats(r.stats))
        .catch(err => console.error('Failed to load customer stats', err));
    }

    // Account-security snapshot for the System alerts panel. On failure we
    // flag securityError so the panel says "couldn't load" rather than
    // rendering a falsely-reassuring "No active alerts".
    fetchSecuritySummary()
      .then(summary => { setSecurity(summary); setSecurityError(false); })
      .catch(err => { console.error('Failed to load security summary', err); setSecurityError(true); });
  }, []);

  // Home loads its order metrics once on mount, so an order created in
  // another tab (customer module) would never appear in Recent orders
  // without a hard refresh. Re-pull the order metrics whenever the tab
  // regains focus — silent, no loading spinner.
  useWindowFocusRefresh(() => {
    if (!canSeeOrders) return;
    refreshDashboardOrders()
      .then(() => setOrdersError(false))
      .catch(err => { console.error('Failed to refresh dashboard order metrics', err); setOrdersError(true); });
  });

  /* ---- Calculated metrics (all derived from real API data) ---- */
  // Bucket "today" / "yesterday" on the merchant's local calendar, not the
  // browser's — otherwise an order created just after local midnight lands in
  // the wrong day for anyone whose browser tz differs from the store's.
  const tz = getMerchantTimezone();
  const merchantDayKey = (v: string | number | Date) =>
    formatInMerchantTz(v, { year: 'numeric', month: '2-digit', day: '2-digit' }, tz);
  const todayKey = merchantDayKey(new Date());
  const yesterdayKey = merchantDayKey(new Date(Date.now() - 86400000));
  // Revenue = delivered orders net of refunds (utils/orderRevenue.ts, the same
  // rule the API applies).
  const totalRevenue = sumOrderRevenueCents(deliveredOrders.filter(o => merchantDayKey(o.created_at) === todayKey)) / 100;
  const yesterdayRevenue = sumOrderRevenueCents(deliveredOrders.filter(o => merchantDayKey(o.created_at) === yesterdayKey)) / 100;
  const completedToday = deliveredOrders.filter(o => merchantDayKey(o.created_at) === todayKey).length;
  const completedYesterday = deliveredOrders.filter(o => merchantDayKey(o.created_at) === yesterdayKey).length;
  const onlineDrivers = driverStats?.online ?? drivers.filter(d => isDriverOnline(d.status)).length;

  const revenueDelta = computeDelta(totalRevenue, yesterdayRevenue);
  const completedDelta = computeDelta(completedToday, completedYesterday);

  /* Avg delivery time — minutes from pickup (picked_up_at, falling back to
   * created_at) to delivery (delivered_at) for delivered orders. Matches the
   * backend's pickup→delivery duration; guards to a sane 0<dt<24h window. */
  const deliveryDurationsMin = deliveredOrders
    .map(o => {
      if (!o.delivered_at) return null;
      const start = o.picked_up_at ?? o.created_at;
      const dt = new Date(o.delivered_at).getTime() - new Date(start).getTime();
      return dt > 0 && dt < 24 * 60 * 60 * 1000 ? dt / 60000 : null;
    })
    .filter((v): v is number => v !== null);
  const avgDeliveryTime = deliveryDurationsMin.length
    ? +(deliveryDurationsMin.reduce((s, v) => s + v, 0) / deliveryDurationsMin.length).toFixed(1)
    : 0;

  /* Customer satisfaction — average rating across customers (fallback to driver rating if customer stats unavailable) */
  // `avg_rating` averages a column that defaults to 5.0, so a store nobody has
  // rated reads a flattering 5.0. When the API says how many customers are
  // actually rated (`rated_count`) and it is zero, there is no rating yet.
  const ratedCount = (customerStats as { rated_count?: number } | null)?.rated_count;
  const customerSatisfaction = ratedCount === 0 ? 0 : (customerStats?.avg_rating ?? driverStats?.avg_rating ?? 0);

  /* Driver efficiency — fleet on-time percentage */
  const driverEfficiency = driverStats?.avg_on_time ?? 0;

  /* Order growth — this 7-day window vs the previous 7-day window */
  const nowMs = Date.now();
  const sevenDaysMs = 7 * 86400000;
  const thisWeek = weekOrders.filter(o => nowMs - new Date(o.created_at).getTime() < sevenDaysMs).length;
  const lastWeek = weekOrders.filter(o => {
    const age = nowMs - new Date(o.created_at).getTime();
    return age >= sevenDaysMs && age < 2 * sevenDaysMs;
  }).length;
  const orderGrowthPercent = lastWeek === 0
    ? (thisWeek === 0 ? 0 : 100)
    : Math.round(((thisWeek - lastWeek) / lastWeek) * 100);

  const metrics = [
    {
      label: 'Active deliveries', value: activeDeliveryCount, change: '', changeUp: null, changeSuffix: '', sub: `${onlineDrivers} ${onlineDrivers === 1 ? 'driver' : 'drivers'} online`,
      gradient: 'from-blue-500/10 via-blue-500/5 to-transparent', iconBg: 'bg-blue-500', ringColor: 'ring-blue-500/20', link: '/dashboard/deliveries', state: { filter: 'active' },
      icon: (<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" /></svg>),
    },
    {
      label: 'Completed today', value: completedToday, change: completedDelta.text, changeUp: completedDelta.direction, changeSuffix: 'vs yesterday',
      gradient: 'from-violet-500/10 via-violet-500/5 to-transparent', iconBg: 'bg-violet-500', ringColor: 'ring-violet-500/20', link: '/dashboard/deliveries', state: { filter: 'delivered' },
      icon: (<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>),
    },
    {
      label: 'Pending deliveries', value: pendingOrders, change: '', changeUp: null, changeSuffix: '',
      gradient: 'from-blue-500/10 via-blue-500/5 to-transparent', iconBg: 'bg-blue-500', ringColor: 'ring-blue-500/20', link: '/dashboard/deliveries', state: { filter: 'pending' },
      icon: (<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>),
    },
    {
      label: "Today's revenue", value: formatMoney(totalRevenue, currency), change: revenueDelta.text, changeUp: revenueDelta.direction, changeSuffix: 'vs yesterday',
      gradient: 'from-emerald-500/10 via-emerald-500/5 to-transparent', iconBg: 'bg-emerald-500', ringColor: 'ring-emerald-500/20', link: '/dashboard/payments',
      icon: (<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>),
    },
  ];

  // When the order fetch failed the figures are unknown, not zero: show "—".
  const visibleMetrics = !canSeeOrders
    ? []
    : ordersError
      ? metrics.map(m => ({ ...m, value: '—', change: '', changeUp: null, sub: undefined }))
      : metrics;

  const allPerformanceMetrics = [
    { needs: canSeeOrders, label: 'Avg delivery time', value: avgDeliveryTime ? `${avgDeliveryTime}` : '-', unit: avgDeliveryTime ? 'min' : '', progress: Math.min(100, avgDeliveryTime ? Math.max(0, 100 - avgDeliveryTime) : 0), color: '#10b981', trackColor: '#d1fae5' },
    { needs: canSeeCustomers, label: 'Customer satisfaction', value: customerSatisfaction ? customerSatisfaction.toFixed(1) : '-', unit: customerSatisfaction ? '/ 5.0' : '', progress: customerSatisfaction ? (customerSatisfaction / 5) * 100 : 0, color: '#f59e0b', trackColor: '#fef3c7' },
    { needs: canSeeDrivers, label: 'Driver efficiency', value: driverEfficiency ? `${Math.round(driverEfficiency)}` : '-', unit: driverEfficiency ? '%' : '', progress: driverEfficiency ? Math.min(100, Math.max(0, driverEfficiency)) : 0, color: '#6366f1', trackColor: '#e0e7ff' },
    // Value shows the true signed growth %; progress is a separate 0-100 ring
    // fill (50% = flat) so the gauge never masquerades as the real figure.
    { needs: canSeeOrders, label: 'Order growth', value: weekOrders.length ? `${orderGrowthPercent >= 0 ? '+' : ''}${orderGrowthPercent}%` : '-', unit: '', progress: weekOrders.length ? Math.max(0, Math.min(100, 50 + orderGrowthPercent / 2)) : 0, color: '#06b6d4', trackColor: '#cffafe' },
  ];
  const performanceMetrics = allPerformanceMetrics
    .filter(m => m.needs)
    // Order-derived cards read "—" when the order fetch failed.
    .map(({ needs: _needs, ...m }) => (ordersError && (m.label === 'Avg delivery time' || m.label === 'Order growth')
      ? { ...m, value: '-', unit: '', progress: 0 }
      : m));

  return (
    <div className="dashboard-page min-h-screen">
      <QuickActions
        onNewOrder={() => navigate('/dashboard/orders/create-advanced')}
        onAddDriver={() => setShowAddDriver(true)}
        onAddCustomer={() => setShowAddCustomer(true)}
        onNewTicket={() => setShowCreateTicket(true)}
      />

      {/* Store setup progress: stays until every required step is done, then
          disappears. State and the guide itself live in SetupGuideProvider. */}
      <SetupProgressCard />

      {ordersError && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] font-medium text-amber-800">
          <span>Couldn't load metrics.</span>
          <button
            type="button"
            onClick={() => {
              refreshDashboardOrders()
                .then(() => setOrdersError(false))
                .catch(err => { console.error('Failed to load dashboard order metrics', err); setOrdersError(true); });
            }}
            className="shrink-0 rounded-lg border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
          >
            Try again
          </button>
        </div>
      )}

      {visibleMetrics.length > 0 && <MetricCards metrics={visibleMetrics} />}

      {performanceMetrics.length > 0 && <PerformanceMetrics metrics={performanceMetrics} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {canSeeOrders && (
          <RecentActivity
            orders={recentOrders}
            isLoading={isLoadingOrders}
            currency={currency}
            total={recentOrdersTotal}
          />
        )}

        {canSeeDrivers && <ActiveDrivers drivers={drivers} isLoading={isLoadingDrivers} />}

        {canSeeSupport && <RecentTickets tickets={tickets} isLoading={isLoadingTickets} />}
      </div>

      <div className="mt-6">
        <SystemAlerts
          orders={weekOrders}
          drivers={drivers}
          driverStats={driverStats}
          security={security}
          securityError={securityError}
        />
      </div>

      {showAddDriver && (
        <AddDriverModal
          onClose={() => setShowAddDriver(false)}
          onAddDriver={handleAddDriver}
          isSubmitting={isSubmittingDriver}
          submitError={addDriverError}
        />
      )}

      <AddCustomerModal showAddModal={showAddCustomer} setShowAddModal={setShowAddCustomer} />

      {showCreateTicket && (
        <CreateTicketModal
          draft={ticketDraft}
          setDraft={setTicketDraft}
          submitting={ticketSubmitting}
          onClose={() => setShowCreateTicket(false)}
          onSubmit={createTicket}
        />
      )}

    </div>
  );
};

export default DashboardHome;
