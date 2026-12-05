import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getAuthSession } from '../../../services/auth';
import {
  fetchDriverActiveOrders,
  fetchDriverEarningsSummary,
  fetchDriverOrders,
  fetchDriverProfile,
  updateDriverPreferences,
  type DriverEarningsSummary,
  type DriverOrder,
  type DriverOrderStatus,
  type DriverProfile,
} from '../../../services/driverApp';
import { fetchDriverReferralInfo, type DriverReferralInfo } from '../../../services/referrals';
import HeaderStats from './deliveries/pane/components/HeaderStats';
import { type EarningsRange, type Achievement, type ActivityItem, type ActivityType } from './dashboardHome/data/driverDashboardMock';
import { firstNameOf } from './dashboardHome/shared/format';
import { pickCurrentDriverOrder } from './dashboardHome/pickCurrentOrder';
import { useLiveRefresh } from '../../../utils/useLiveRefresh';
import { withSingleHash } from '../../../utils/orderNumber';
import { useDriverOutletContext } from './layout/outletContext';

import { GreetingHero } from './dashboardHome/components/GreetingHero';
import { StatCardsRow } from './dashboardHome/components/StatCardsRow';
import { EarningsOverviewCard } from './dashboardHome/components/EarningsOverviewCard';
import { PendingPayoutCard } from './dashboardHome/components/PendingPayoutCard';
import { CurrentDeliveryTracker } from './dashboardHome/components/CurrentDeliveryTracker';
import { DriverScoreCard } from './dashboardHome/components/DriverScoreCard';
import { TodaysGoalCard } from './dashboardHome/components/TodaysGoalCard';
import { UpcomingDeliveriesCard } from './dashboardHome/components/UpcomingDeliveriesCard';
import { RecentActivityCard } from './dashboardHome/components/RecentActivityCard';
import { AchievementsCard } from './dashboardHome/components/AchievementsCard';
import { ReferEarnCard } from './dashboardHome/components/ReferEarnCard';
import { QuickActionsCard } from './dashboardHome/components/QuickActionsCard';
import { OnboardingChecklist } from '../../../components/common/OnboardingChecklist';
import { useTranslator } from '../../../services/i18n';
import { useOnboardingChecklist } from '../../../components/common/useOnboardingChecklist';
import { GuidedTour } from '../../../components/common/GuidedTour';
import { useDriverOnboarding } from './system/DriverOnboardingContext';
import {
  driverOnboardingSteps,
  DRIVER_ONBOARDING_STORAGE_KEY,
  driverTourSteps,
  DRIVER_TOUR_ANCHORS,
  hasSeenDriverTour,
  markDriverTourSeen,
} from './dashboardHome/onboardingSteps';

const ACTIVE_DRIVER_STATUSES: readonly DriverOrderStatus[] = ['assigned', 'picked_up', 'in_transit'];

/** How often the home page re-reads the active deliveries — the same pace the
 *  layout's assignment poller and the Deliveries page keep, so the "Current
 *  delivery" card moves on with them instead of showing the stage it had when
 *  the page was opened. */
const ACTIVE_ORDERS_POLL_MS = 20000;

type Translate = (key: string, params?: Record<string, string | number>) => string;

function relativeTime(t: Translate, iso: string | null | undefined): string {
  if (!iso) return t('driver.time.recently');
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diffMs / 60000);
  if (mins < 2) return t('driver.time.justNow');
  if (mins < 60) return t(`driver.time.minutesAgo.${mins !== 1 ? 'other' : 'one'}`, { count: mins });
  const hours = Math.round(mins / 60);
  if (hours < 24) return t(`driver.time.hoursAgo.${hours !== 1 ? 'other' : 'one'}`, { count: hours });
  const days = Math.round(hours / 24);
  return t(`driver.time.daysAgo.${days !== 1 ? 'other' : 'one'}`, { count: days });
}

// Dictionary keys (driver.home.activity.*), resolved when the row is built.
const STATUS_MSG: Record<string, string> = {
  delivered:  'driver.home.activity.delivered',
  picked_up:  'driver.home.activity.pickedUp',
  in_transit: 'driver.home.activity.inTransit',
  assigned:   'driver.home.activity.assigned',
  cancelled:  'driver.home.activity.cancelled',
  failed:     'driver.home.activity.failed',
};

const STATUS_TYPE: Record<string, ActivityType> = {
  delivered:  'delivery',
  picked_up:  'delivery',
  in_transit: 'delivery',
  assigned:   'order',
  cancelled:  'delivery',
  failed:     'delivery',
};

const DriverDashboardHome: React.FC = () => {
  const { t } = useTranslator();
  const [range, setRange] = useState<EarningsRange>('week');
  const [summary, setSummary] = useState<DriverEarningsSummary | null>(null);
  const [summaryReady, setSummaryReady] = useState(false);
  const [activeOrders, setActiveOrders] = useState<DriverOrder[]>([]);
  /** The server's pick for "the current delivery" among the active orders;
   *  null when it sent none (nothing active, or an older API). */
  const [currentOrderId, setCurrentOrderId] = useState<number | null>(null);
  const [todayOrders, setTodayOrders] = useState<DriverOrder[]>([]);
  const [profile, setProfile] = useState<DriverProfile | null>(null);
  const [profileReady, setProfileReady] = useState(false);
  const [referralInfo, setReferralInfo] = useState<DriverReferralInfo | null>(null);
  const [loadError, setLoadError] = useState(false);

  const sessionName = useMemo(() => getAuthSession()?.user?.name ?? null, []);

  const mountedRef = useRef(true);
  // Reset on every mount: under React StrictMode (dev) the effect runs
  // mount → cleanup → mount, and a cleanup-only effect would leave the ref
  // false forever, silently dropping every setState below.
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // Active deliveries + which of them is the current one. On its own so the
  // live refresh below can re-read just this, without re-running the whole
  // dashboard load. A failed read leaves the cards showing what they had.
  const loadActiveOrders = useCallback(async () => {
    try {
      const { orders, currentOrderId: serverPick } = await fetchDriverActiveOrders();
      if (!mountedRef.current) return;
      setActiveOrders(orders.filter((o) => ACTIVE_DRIVER_STATUSES.includes(o.status)));
      setCurrentOrderId(serverPick);
    } catch {
      /* silent — the next refresh retries */
    }
  }, []);

  // The earnings summary + profile drive the headline numbers and the score, so
  // a failure there renders $0 / 0% / "Needs work" — indistinguishable from a
  // real zero day. Track those two and surface a retry banner instead of a
  // silently-false zero. Orders + referral failures degrade to honest empty
  // states, so they stay silent.
  const loadDashboard = useCallback(async () => {
    if (mountedRef.current) setLoadError(false);
    let coreFailed = false;
    await Promise.all([
      fetchDriverEarningsSummary()
        .then((s) => { if (mountedRef.current) setSummary(s); })
        .catch(() => { coreFailed = true; })
        .finally(() => { if (mountedRef.current) setSummaryReady(true); }),
      fetchDriverProfile()
        .then((p) => { if (mountedRef.current) setProfile(p); })
        .catch(() => { coreFailed = true; })
        .finally(() => { if (mountedRef.current) setProfileReady(true); }),
      loadActiveOrders(),
      fetchDriverOrders('today')
        .then((orders) => { if (mountedRef.current) setTodayOrders(orders); })
        .catch(() => {}),
      fetchDriverReferralInfo()
        .then((r) => { if (mountedRef.current) setReferralInfo(r); })
        .catch(() => {}),
    ]);
    if (coreFailed && mountedRef.current) setLoadError(true);
  }, [loadActiveOrders]);

  useEffect(() => { void loadDashboard(); }, [loadDashboard]);

  // The active orders were read once on mount, so the "Current delivery" card
  // stayed on "Assigned" after the driver picked the order up from the app,
  // and never noticed a new assignment. Re-read them while the tab is visible
  // and again the moment the driver comes back to it.
  useLiveRefresh(() => { void loadActiveOrders(); }, ACTIVE_ORDERS_POLL_MS);

  const firstName = firstNameOf(sessionName) || firstNameOf(profile?.name) || undefined;

  const todayEarnings   = summary?.earned_today    ?? 0;
  // Order-derived figures from the profile's `performance` block — the same
  // computation the merchant's driver detail reads. Each rate is null until
  // there is something to measure, so the cards show "—" instead of the
  // drivers-table seed defaults (5.0 / 100 / 100). A payload that predates the
  // block falls back to the legacy numbers, gated on real delivery history.
  const performance     = profile?.performance ?? null;
  const lifetime        = performance?.completed_deliveries ?? profile?.completed_deliveries ?? 0;
  const hasHistory      = lifetime > 0;
  const legacyMetric    = (value: number | undefined): number | null =>
    hasHistory && typeof value === 'number' ? value : null;
  const onTimeRate      = performance ? performance.on_time_rate : legacyMetric(profile?.on_time_rate);
  const acceptanceRate  = performance ? performance.acceptance_rate : legacyMetric(profile?.acceptance_rate);
  const rating          = performance ? performance.rating : legacyMetric(profile?.rating);
  const reviewsTotal    = performance?.reviews_total ?? null;
  const onTimeSample    = performance?.on_time_sample ?? null;
  const acceptanceSample = performance?.acceptance_sample ?? null;

  const earningsTotal = useMemo(() => {
    if (!summary) return 0;
    switch (range) {
      case 'today': return summary.earned_today;
      case 'week':  return summary.earned_week;
      case 'month': return summary.earned_month;
      case 'all':   return summary.earned_lifetime;
    }
  }, [summary, range]);

  const headerStats = useMemo(() => ({
    totalToday: todayOrders.length,
    active:     activeOrders.length,
    // Use the summary's delivered-today count (keyed off delivered_at) so this
    // agrees with the "Today's deliveries" card. The created-today order list
    // would miss an order delivered today but created yesterday.
    completed:  summary?.deliveries_today ?? todayOrders.filter((o) => o.status === 'delivered').length,
    // Failed only — a cancelled order was called off, not a delivery this
    // driver failed, and counting it here made the tile read as their fault.
    failed:     todayOrders.filter((o) => o.status === 'failed').length,
  }), [todayOrders, activeOrders, summary]);

  // Driver score - the average of whichever real metrics exist yet.
  // customerSatisfaction = rating (0–5) normalised to 0–100. A metric with no
  // data is left out rather than counted as 0 or 100; with none at all the
  // card shows its "New driver" state.
  const customerSatisfaction = rating != null ? Math.round(rating * 20) : null;
  const scoreInputs = [acceptanceRate, onTimeRate, customerSatisfaction].filter((v): v is number => v != null);
  const hasScore = profileReady && scoreInputs.length > 0;
  const driverScore = hasScore
    ? Math.round(scoreInputs.reduce((sum, v) => sum + v, 0) / scoreInputs.length)
    : 0;
  const driverScoreStatus =
    driverScore >= 90 ? t('driver.home.score.excellent') :
    driverScore >= 75 ? t('driver.home.score.good') :
    driverScore >= 60 ? t('driver.home.score.fair') : t('driver.home.score.needsWork');

  // Achievements - only those that can be derived from real profile data.
  const achievements = useMemo((): Achievement[] => [
    {
      id: 'first-100', label: t('driver.home.achievement.first100'), icon: 'truck',
      target: 100, unlocked: lifetime >= 100,
    },
    {
      id: '100-on-time', label: t('driver.home.achievement.onTime100'), icon: 'clock',
      target: 100, unlocked: lifetime >= 100 && (onTimeRate ?? 0) >= 90,
    },
    {
      id: 'top-rated', label: t('driver.home.achievement.topRated'), icon: 'star',
      // `rating` is null until a real review exists, so a zero-review driver
      // can't unlock this off the 5.0 column default.
      target: 0, unlocked: rating != null && rating >= 4.5,
    },
  ], [lifetime, onTimeRate, rating, t]);

  // Recent activity - derived from today's real orders; sorted newest first.
  const recentActivity = useMemo((): ActivityItem[] => {
    const seen = new Set<number>();
    const combined = [...activeOrders, ...todayOrders].filter((o) => {
      if (seen.has(o.id)) return false;
      seen.add(o.id);
      return true;
    });
    // Time each entry by the timestamp of the status it describes (delivered_at,
    // in_transit_at, picked_up_at) rather than created_at — otherwise a just-
    // picked-up order created days ago shows "3 days ago".
    const statusTime = (o: typeof combined[number]): string | null =>
      o.status === 'delivered'  ? (o.delivered_at  ?? o.created_at) :
      o.status === 'in_transit' ? (o.in_transit_at ?? o.created_at) :
      o.status === 'picked_up'  ? (o.picked_up_at  ?? o.created_at) :
      o.created_at;
    return combined
      .sort((a, b) =>
        new Date(statusTime(b) ?? 0).getTime() - new Date(statusTime(a) ?? 0).getTime(),
      )
      .slice(0, 6)
      .map((o) => ({
        id:      String(o.id),
        type:    (STATUS_TYPE[o.status] ?? 'order') as ActivityType,
        message: `${t(STATUS_MSG[o.status] ?? 'driver.home.activity.updated')} · ${withSingleHash(o.order_number) || `#${o.id}`}`,
        time:    relativeTime(t, statusTime(o)),
      }));
  }, [activeOrders, todayOrders, t]);

  // The delivery under way — the server's pick, since the list arrives newest
  // first and its first row is merely the latest assignment. The local rule
  // covers an API that sends no pick (and a pick that is no longer in the
  // list).
  const currentOrder = useMemo(
    () => activeOrders.find((o) => o.id === currentOrderId) ?? pickCurrentDriverOrder(activeOrders),
    [activeOrders, currentOrderId],
  );

  // Getting-started auto-detection — everything comes from the already-loaded
  // driver profile, so no extra fetch. Vehicle+documents key off the same tab.
  const autoCompletedOnboarding = useMemo(() => {
    const done: string[] = [];
    if (profile?.avatar_url && profile?.phone) done.push('profile');
    if (profile?.vehicle_type && profile?.vehicle_plate) done.push('vehicle');
    if (profile?.vehicle_status === 'verified') done.push('documents');
    // A saved payout account is one of the profile's own onboarding
    // requirements (key `bank_account`), so the payout step ticks off it.
    if (profile?.onboarding?.requirements?.some((r) => r.key === 'bank_account' && r.done)) done.push('payout');
    if ((profile?.completed_deliveries ?? 0) > 0) done.push('delivery');
    return done;
  }, [profile]);
  const onboarding = useOnboardingChecklist({
    storageKey: DRIVER_ONBOARDING_STORAGE_KEY,
    totalSteps: driverOnboardingSteps.length,
    autoCompleted: autoCompletedOnboarding,
    ready: profileReady,
  });

  // First-run walkthrough. It waits for `profileReady` so the cards it points
  // at (and the checklist, which only renders once the profile has loaded) are
  // actually on the page — the tour drops any step whose anchor is missing.
  // It opens by itself once per ACCOUNT: the profile's `onboarding_completed_at`
  // carries the dismissal across devices, with the per-account localStorage key
  // as the same-browser backup. It never auto-opens on a phone-width screen
  // (the card would sit over the checklist), and it steps aside whenever a
  // delivery offer is showing — an incoming offer always wins.
  const { offerActive } = useDriverOutletContext();
  const sessionUserId = useMemo(() => getAuthSession()?.user?.id ?? null, []);
  // The suspended / under-review screens and the verification lock sit over this
  // page, so a tour card must never open beneath (or on top of) them.
  const { locked: verificationLocked, profile: gateProfile } = useDriverOnboarding();
  const tourBlocked = verificationLocked || Boolean(gateProfile?.is_suspended) || Boolean(gateProfile?.is_flagged);
  const [tourOpen, setTourOpen] = useState(false);
  const tourAutoOpenedRef = useRef(false);
  useEffect(() => {
    if (!profileReady || tourBlocked || tourAutoOpenedRef.current) return;
    tourAutoOpenedRef.current = true;
    const isPhone = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
    const seenElsewhere = Boolean(profile?.onboarding_completed_at);
    if (!isPhone && !seenElsewhere && !hasSeenDriverTour(sessionUserId)) setTourOpen(true);
  }, [profileReady, tourBlocked, profile, sessionUserId]);

  const closeTour = useCallback(() => {
    markDriverTourSeen(sessionUserId);
    setTourOpen(false);
    // Remember it on the account so another device does not start it again.
    // Best effort: the local flag above already stops it on this browser.
    if (!profile?.onboarding_completed_at) {
      void updateDriverPreferences({ onboarding_completed: true }).catch(() => {});
    }
  }, [profile?.onboarding_completed_at, sessionUserId]);

  return (
    <div className="dashboard-page space-y-4 pb-8">
      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-[12px] text-red-700 dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-300">
          <span>{t('driver.home.loadError')}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { void loadDashboard(); }}
              className="rounded-lg border border-red-200 bg-white px-3 py-1 font-semibold text-red-700 transition-colors hover:bg-red-100 dark:border-red-900/50 dark:bg-slate-800 dark:text-red-300 dark:hover:bg-red-950/60"
            >
              {t('common.retry')}
            </button>
            <button
              type="button"
              onClick={() => setLoadError(false)}
              className="font-semibold text-red-500 transition-colors hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
            >
              {t('common.dismiss')}
            </button>
          </div>
        </div>
      )}
      <GreetingHero
        name={firstName}
        zones={profile?.zones}
        status={profile?.status}
        // Keep the page's own copy of the profile in step with the pill, so
        // anything else reading `profile.status` doesn't lag behind the toggle.
        onPresenceChange={(status) => setProfile((prev) => (prev ? { ...prev, status } : prev))}
      />

      {/* Getting started — mirrors the merchant onboarding card. Auto-ticks
          profile/vehicle/documents/first delivery from the driver profile. */}
      {onboarding.show && (
        <div id={DRIVER_TOUR_ANCHORS.checklist}>
          <OnboardingChecklist
            title="Getting started"
            subtitle="Complete these steps to set up your account"
            steps={driverOnboardingSteps}
            expanded={onboarding.expanded}
            completedSteps={onboarding.completedSteps}
            onToggleExpanded={onboarding.toggleExpanded}
            onToggleStep={onboarding.toggleStep}
            onDismiss={onboarding.dismiss}
            className=""
          />
        </div>
      )}

      {/* Replay for the first-run walkthrough — it auto-opens once per browser,
          so this is the only way back to it afterwards. */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setTourOpen(true)}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2548AB] transition-colors hover:text-[#1e3d8f] dark:text-blue-300 dark:hover:text-blue-200"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {t('driver.home.tour')}
        </button>
      </div>

      <HeaderStats headerStats={headerStats} />

      <div id={DRIVER_TOUR_ANCHORS.stats}>
        <StatCardsRow
          currencyCode={summary?.currency}
          todayEarnings={todayEarnings}
          weekEarnings={summary?.earned_week ?? 0}
          onTimeRate={onTimeRate}
          onTimeSample={onTimeSample}
          acceptanceRate={acceptanceRate}
          acceptanceSample={acceptanceSample}
          rating={rating}
          reviewsTotal={reviewsTotal}
          lifetimeDeliveries={lifetime}
          hasHistory={hasHistory}
          earningsLoading={!summaryReady}
          metricsLoading={!profileReady}
        />
      </div>

      <div id={DRIVER_TOUR_ANCHORS.delivery} className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <CurrentDeliveryTracker order={currentOrder} />
        <PendingPayoutCard
          pending={summary?.pending_payout ?? 0}
          paidLifetime={summary?.paid_lifetime ?? 0}
          currencyCode={summary?.currency}
          loading={!summaryReady}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <UpcomingDeliveriesCard orders={activeOrders} />
        <DriverScoreCard
          score={driverScore}
          status={driverScoreStatus}
          acceptance={acceptanceRate}
          onTime={onTimeRate}
          customerSatisfaction={customerSatisfaction}
          hasHistory={hasScore}
        />
      </div>

      <div id={DRIVER_TOUR_ANCHORS.earnings} className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <EarningsOverviewCard
          total={earningsTotal}
          hasTotal={summaryReady}
          currencyCode={summary?.currency}
          range={range}
          onRangeChange={setRange}
        />
        <RecentActivityCard items={recentActivity} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TodaysGoalCard completed={summary?.deliveries_today ?? 0} />
        <AchievementsCard achievements={achievements} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ReferEarnCard referralInfo={referralInfo} />
        <QuickActionsCard />
      </div>

      <GuidedTour
        steps={driverTourSteps}
        open={tourOpen && !offerActive && !tourBlocked}
        onClose={closeTour}
        label="Driver dashboard tour"
      />
    </div>
  );
};

export default DriverDashboardHome;
