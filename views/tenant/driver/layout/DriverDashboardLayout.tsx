import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslator } from '../../../../services/i18n';
import { startDriverLocationTracking, stopDriverLocationTracking } from '../../../../services/driverLocationTracker';
import IncomingCallListener from '../../calls/IncomingCallListener';
import OfflineBanner from '../system/OfflineBanner';
import DriverFlagBanner from '../system/DriverFlagBanner';
import {
  ACTOR_HOMES,
  AUTH_SESSION_UPDATED_EVENT,
  clearAuthSession,
  forcedPasswordChangeRedirect,
  getAuthSession,
  syncStoredAuthUser,
  type ActorType,
  type AuthUser,
} from '../../../../services/auth';
import { useDriverCompanyBrand } from '../hooks/useDriverCompanyBrand';
import { useDriverPresenceHeartbeat } from '../hooks/useDriverPresenceHeartbeat';
import { useDispatchUnreadCount } from '../hooks/useDispatchUnreadCount';
import { hydrateMerchantMapProvider } from '../../../../services/mapProviderStore';
import { fetchTenantTickets } from '../../../../services/support';
import {
  applyDashboardThemeToDom,
  DASHBOARD_THEME_EVENT,
  DASHBOARD_THEME_STORAGE_KEY,
  getDashboardThemeById,
  readStoredDashboardThemeId,
} from '../../../../utils/dashboardTheme';
import { useDarkMode } from '../../../../utils/dashboardDarkMode';
import { formatInMerchantTz } from '../../../../utils/date';
import { NOTIFICATIONS_POLL_MS, useLiveRefresh } from '../../../../utils/useLiveRefresh';
import EmailVerificationBanner from '../../../../components/common/EmailVerificationBanner';
import { RouteErrorBoundary } from '../../../../components/common/RouteErrorBoundary';

import type { UserInfo, AppNotification } from '../../../dashboard/layout/types';
import { Sidebar } from '../../../dashboard/layout/components/Sidebar';
import { useDriverOnboarding } from '../system/DriverOnboardingContext';
import { settingsAttentionLabel } from '../settings/attention';
import {
  acceptOffer,
  declineOffer,
  fetchActiveOffers,
  fetchDriverOrders,
  fetchDriverProfile,
  resolveDriverProfileAvatarUrl,
  type DriverOfferDeclineReason,
  type DriverOrder,
} from '../../../../services/driverApp';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../../../services/notifications';
import { SIDEBAR_COLLAPSED_KEY, type AssignmentToastShape } from './types';
import {
  apiNotifToAppNotif,
  buildDriverNavSections,
  driverOrderToToast,
  isDriverActivePath,
  resolveDriverPageTitle,
} from './helpers';
import { DriverHeaderBar } from './components/DriverHeaderBar';
import { AssignmentToast } from './components/AssignmentToast';
import { OfferModal } from './components/OfferModal';
import type { DriverOutletContext } from './outletContext';

const DriverDashboardLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslator();

  // Driver-only: start streaming geolocation to the API so ops-side auto-
  // dispatch has something to work with. Silently no-ops when permission is
  // denied - the proximity ranker treats unknown drivers as least-preferred.
  useEffect(() => {
    startDriverLocationTracking();
    return () => stopDriverLocationTracking();
  }, []);

  // A minute-by-minute presence beat, so an on-duty driver who is simply not
  // moving stays online — and one who loses internet still drops offline.
  useDriverPresenceHeartbeat();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
  });
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  // Notifications start empty and hold only what the notifications API
  // returns. (Older builds seeded a hard-coded mock list which made the bell
  // icon lie when the driver had no real activity.)
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  /** Authoritative unread total from the API. The bell can only ever hold the
   *  most recent 50 rows, so counting the loaded ones under-reports once a
   *  driver falls behind — same reason the merchant threads `unread_count`. */
  const [apiUnreadCount, setApiUnreadCount] = useState(0);
  const [dashboardThemeId, setDashboardThemeId] = useState(readStoredDashboardThemeId);
  const darkModeUserId = useMemo(() => getAuthSession()?.user?.id ?? null, []);
  const { isDarkMode, toggleDarkMode } = useDarkMode({ module: 'driver', userId: darkModeUserId });
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);
  // Topbar clock on the MERCHANT timezone (Settings → Business profile), not the
  // browser's — a driver reads pickup windows and ETAs on the merchant clock, so
  // showing their device time here would put the two minutes-to-late apart. The
  // zone is re-read every tick so a session sync lands within a minute.
  const formatTopbarTime = () => formatInMerchantTz(new Date(), { hour: '2-digit', minute: '2-digit' });
  const [currentTime, setCurrentTime] = useState(formatTopbarTime);

  const [assignmentToast, setAssignmentToast] = useState<AssignmentToastShape | null>(null);
  /** Order IDs we've already shown a toast for, so we don't keep re-toasting
   *  the same assignment on every poll cycle. Populated on first poll with
   *  the snapshot of orders the driver had at sign-in time. */
  const seenOrderIdsRef = useRef<Set<number> | null>(null);
  /** Orders currently OFFERED / broadcast to this driver, awaiting an
   *  accept/decline. Polled separately from the active-orders feed (offered
   *  orders never appear there). The first entry drives the OfferModal. */
  const [offers, setOffers] = useState<DriverOrder[]>([]);
  const [openTicketCount, setOpenTicketCount] = useState<number>(0);
  /** Active-delivery count for the "Deliveries" sidebar badge. Sourced
   *  from the same poller that drives assignment toasts, so the badge
   *  can never disagree with what the deliveries page renders. */
  const [activeDeliveryCount, setActiveDeliveryCount] = useState<number>(0);

  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);

  const activeDashboardTheme = useMemo(() => getDashboardThemeById(dashboardThemeId), [dashboardThemeId]);

  const { companyBrand, isCompanyLogoBroken, onLogoError } = useDriverCompanyBrand();
  const session = useMemo(() => getAuthSession(), []);
  const [driverAvatar, setDriverAvatar] = useState<string | null>(null);

  const avatarStorageKey = useMemo(
    () => `routeit_driver_avatar_${session?.user?.id ?? 'guest'}`,
    [session?.user?.id],
  );

  const loadAvatarFromStorage = useCallback(() => {
    if (typeof window === 'undefined') return;
    setDriverAvatar(localStorage.getItem(avatarStorageKey));
  }, [avatarStorageKey]);

  useEffect(() => {
    loadAvatarFromStorage();
    const onAvatarEvent = () => loadAvatarFromStorage();
    const onStorage = (e: StorageEvent) => {
      if (e.key === avatarStorageKey) loadAvatarFromStorage();
    };
    window.addEventListener('routeit-driver-avatar-updated', onAvatarEvent as EventListener);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('routeit-driver-avatar-updated', onAvatarEvent as EventListener);
      window.removeEventListener('storage', onStorage);
    };
  }, [avatarStorageKey, loadAvatarFromStorage]);

  // Sync the header avatar from the API on mount and on every navigation, so
  // fresh sessions show the photo without a settings visit and a photo the
  // merchant uploaded on the driver's behalf replaces the cached one without
  // waiting for a reload. The API answer always wins over the local cache.
  useEffect(() => {
    let cancelled = false;
    fetchDriverProfile()
      .then((d) => {
        if (cancelled) return;
        // Mirror the merchant dashboard: hydrate the tenant's map provider so
        // every map in the driver app (active-delivery tracking, dashboard)
        // renders the same provider the merchant configured — not the OSM
        // default the store falls back to before hydration.
        hydrateMerchantMapProvider(d.map_provider);
        // The header name comes from the stored auth user, which only
        // ever carries the global account name. The profile payload
        // applies the roster's precedence (this tenant's driver-row name
        // wins), so mirror it into the stored user when they differ —
        // otherwise a merchant-side rename never showed in the driver's
        // own header (items 36/37). Sessions are per-tenant-origin, so
        // this cannot bleed another merchant's name into this portal.
        const session = getAuthSession();
        if (d.name && session?.user && d.name !== session.user.name) {
          syncStoredAuthUser({ ...session.user, name: d.name });
        }
        const url = resolveDriverProfileAvatarUrl(d.avatar_url) || null;
        if (url) {
          localStorage.setItem(avatarStorageKey, url);
        } else {
          localStorage.removeItem(avatarStorageKey);
        }
        setDriverAvatar(url);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatarStorageKey, location.pathname]);

  useEffect(() => {
    const tick = () => setCurrentTime(formatTopbarTime());
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);

  // Temporary-password guard: a stored session whose user still carries
  // must_change_password is confined to the Security settings tab (the
  // change-password form) — every other portal page bounces there until
  // the password is changed. Login normally completes this via the
  // forced-change prompt; this catches sessions persisted before that
  // flow existed. The settings save clears the stored flag on success
  // (useDriverSettings), which releases the guard.
  useEffect(() => {
    const target = forcedPasswordChangeRedirect(getAuthSession()?.user, location.pathname);
    if (target) navigate(target, { replace: true });
  }, [location.pathname, navigate]);

  useEffect(() => {
    setSearchQuery(''); setShowSearchResults(false); setShowNotifications(false); setShowUserMenu(false); setIsSidebarOpen(false);
    // Land at the top of the new page instead of inheriting the previous
    // page's scroll offset — same reset the merchant shell does.
    mainScrollRef.current?.scrollTo({ top: 0, left: 0 });
    window.scrollTo({ top: 0, left: 0 });
  }, [location.pathname]);

  useEffect(() => {
    // The driver's photo comes from /driver/me (mirrored to localStorage by the
    // avatar effect above), not from the auth user record — so it is threaded in
    // here rather than read off `user.photo` like the merchant does.
    const buildUserInfo = (user: AuthUser | null | undefined): UserInfo => ({
      name: user?.name || 'Driver',
      email: user?.email || user?.phone || 'No email',
      roleLabel: 'Driver',
      avatarUrl: driverAvatar,
    });

    const s = getAuthSession();
    if (!s) { navigate('/driver/login'); return; }
    // Belt-and-suspenders cross-actor guard - primary enforcement is
    // the route-level ActorGuard in App.tsx; this catches any
    // out-of-route render.
    if (s.actorType !== 'tenant_driver') {
      navigate(ACTOR_HOMES[s.actorType as ActorType] ?? '/driver/login', { replace: true });
      return;
    }
    setUserInfo(buildUserInfo(s.user));

    // Refresh the header whenever the stored auth user changes — fired by a
    // profile save in Settings, or by another tab. Without this the topbar kept
    // showing the old name/email until a full reload.
    const handleSessionUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ user?: AuthUser }>).detail;
      const current = getAuthSession();
      if (!current) return;
      setUserInfo(buildUserInfo(detail?.user ?? current.user));
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'routeit_auth_user' || e.key === 'routeit_auth_token') {
        const fresh = getAuthSession();
        if (fresh) setUserInfo(buildUserInfo(fresh.user));
      }
    };
    window.addEventListener(AUTH_SESSION_UPDATED_EVENT, handleSessionUpdated as EventListener);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(AUTH_SESSION_UPDATED_EVENT, handleSessionUpdated as EventListener);
      window.removeEventListener('storage', handleStorage);
    };
  }, [navigate, driverAvatar]);

  useEffect(() => { localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(isSidebarCollapsed)); }, [isSidebarCollapsed]);

  /**
   * Notifications - same pattern as DashboardLayout. Real merchant
   * verification / rejection events come through here so the bell icon
   * mirrors what /driver/dashboard/notifications shows. New assignments and
   * offers are server rows too now, so the bell no longer adds a row of its
   * own for them — that would list every assignment twice.
   */
  const refreshNotifications = useCallback(async () => {
    try {
      const { notifications: rows, unread_count } = await fetchNotifications(50);
      setApiUnreadCount(unread_count);
      setNotifications(rows.map(apiNotifToAppNotif));
    } catch {
      // Silent - bell stays empty on transient failure; next tick retries.
    }
  }, []);

  useEffect(() => { void refreshNotifications(); }, [refreshNotifications]);

  // Poll while the tab is visible and re-read the moment the driver comes
  // back to it. At the old fixed 60s a new assignment's row could trail its
  // toast by a minute.
  useLiveRefresh(() => { void refreshNotifications(); }, NOTIFICATIONS_POLL_MS);

  // Re-pull the bell when the full-page notification centre marks rows read, so
  // the header badge drops immediately instead of waiting for the next tick.
  useEffect(() => {
    const onNotificationsChanged = () => { void refreshNotifications(); };
    window.addEventListener('routeit-notifications-changed', onNotificationsChanged);
    return () => window.removeEventListener('routeit-notifications-changed', onNotificationsChanged);
  }, [refreshNotifications]);

  useEffect(() => {
    const refresh = () => setDashboardThemeId(readStoredDashboardThemeId());
    const onEvent = () => refresh();
    const onStorage = (e: StorageEvent) => { if (e.key === DASHBOARD_THEME_STORAGE_KEY) refresh(); };
    window.addEventListener(DASHBOARD_THEME_EVENT, onEvent as EventListener);
    window.addEventListener('storage', onStorage);
    return () => { window.removeEventListener(DASHBOARD_THEME_EVENT, onEvent as EventListener); window.removeEventListener('storage', onStorage); };
  }, []);

  useEffect(() => { applyDashboardThemeToDom(dashboardThemeId); }, [dashboardThemeId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setShowNotifications(false);
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setShowUserMenu(false);
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowSearchResults(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleGlobalShortcuts = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); searchInputRef.current?.focus(); setShowSearchResults(true); return; }
      if (!isTyping && event.key === '/') { event.preventDefault(); searchInputRef.current?.focus(); setShowSearchResults(true); return; }
      if (!isTyping && event.key.toLowerCase() === 'n') { event.preventDefault(); setShowNotifications((prev) => !prev); setShowUserMenu(false); }
    };
    window.addEventListener('keydown', handleGlobalShortcuts);
    return () => window.removeEventListener('keydown', handleGlobalShortcuts);
  }, []);

  // Poll the real /driver/orders endpoint and surface a toast whenever a
  // brand-new order ID appears that wasn't there last cycle. The first
  // cycle just snapshots the existing IDs so signing in doesn't toast
  // every old assignment as if it were new.
  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const orders = await fetchDriverOrders('active');
        if (cancelled) return;
        // Keep the sidebar badge honest - `fetchDriverOrders('active')`
        // returns exactly the rows the Deliveries page renders, so the
        // count here matches what the driver will see when they click in.
        setActiveDeliveryCount(orders.length);
        const ids = new Set<number>(orders.map((o) => o.id));
        if (seenOrderIdsRef.current === null) {
          // First cycle - adopt the current set as the baseline and skip
          // toasting; everything here was already assigned before the
          // driver opened the app.
          seenOrderIdsRef.current = ids;
          return;
        }
        const newOrders = orders.filter((o) => !seenOrderIdsRef.current!.has(o.id));
        seenOrderIdsRef.current = ids;
        if (newOrders.length > 0) {
          // Show the most-recent new assignment in the toast; the rest
          // still show up in the Deliveries list on the next paint.
          const latest = newOrders[0];
          setAssignmentToast(driverOrderToToast(latest));
          // The server wrote a notification for this assignment. Fetch it now
          // so the bell shows it alongside the toast, not a poll later.
          void refreshNotifications();
        }
      } catch {
        /* silent - next cycle will retry */
      }
    };
    void tick();
    const iv = setInterval(tick, 20000);
    return () => { cancelled = true; clearInterval(iv); };
  }, [refreshNotifications]);

  // Poll active offers (offered / broadcast orders). These never show up in the
  // /driver/orders feed, so without this the web driver could never see or
  // respond to an offer — it would silently expire and re-dispatch.
  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const rows = await fetchActiveOffers();
        if (!cancelled) setOffers(rows);
      } catch {
        /* silent — retry next tick */
      }
    };
    void tick();
    const iv = setInterval(tick, 15000);
    return () => { cancelled = true; clearInterval(iv); };
  }, []);

  const handleAcceptOffer = useCallback(async () => {
    const offer = offers[0];
    if (!offer) return;
    // acceptOffer throws on 409 (already taken/expired); we let it propagate so
    // the modal surfaces "no longer available" and re-enables — the next offers
    // poll then clears the stale row. On success drop it and jump to the order.
    await acceptOffer(offer.id);
    // The accepted order now flows into the active-orders feed. Seed its id into
    // the seen-set so the assignment poller treats it as already known and does
    // NOT re-toast it as a 'New assignment'. Guard the first-cycle null case: if
    // the baseline snapshot hasn't been captured yet, the first poll adopts it.
    seenOrderIdsRef.current?.add(offer.id);
    setOffers((prev) => prev.filter((o) => o.id !== offer.id));
    navigate(`/driver/dashboard/deliveries?orderId=${encodeURIComponent(String(offer.id))}`);
  }, [offers, navigate]);

  const handleDeclineOffer = useCallback(async (reason: DriverOfferDeclineReason, notes?: string) => {
    const offer = offers[0];
    if (!offer) return;
    await declineOffer(offer.id, reason, notes);
    setOffers((prev) => prev.filter((o) => o.id !== offer.id));
  }, [offers]);

  const handleDismissOffer = useCallback(() => {
    const offer = offers[0];
    if (!offer) return;
    // Hide just this one; the next poll re-surfaces it if it's still live.
    setOffers((prev) => prev.filter((o) => o.id !== offer.id));
  }, [offers]);

  // Auto-dismiss toast after 8 seconds
  useEffect(() => {
    if (!assignmentToast) return;
    const t = setTimeout(() => setAssignmentToast(null), 8000);
    return () => clearTimeout(t);
  }, [assignmentToast]);

  // Track unresolved support ticket count for the Support nav badge.
  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      try {
        const result = await fetchTenantTickets({ per_page: 100 });
        if (cancelled) return;
        const unresolved = result.tickets.filter(
          (t) => t.status === 'open' || t.status === 'in_progress' || t.status === 'waiting_customer',
        ).length;
        setOpenTicketCount(unresolved);
      } catch {
        /* Silent fail - badge just stays at its previous value. */
      }
    };
    refresh();
    const onRefreshEvent = () => { refresh(); };
    window.addEventListener('routeit-driver-tickets-updated', onRefreshEvent as EventListener);
    return () => {
      cancelled = true;
      window.removeEventListener('routeit-driver-tickets-updated', onRefreshEvent as EventListener);
    };
  }, [location.pathname]);

  // Red dot on Settings when a tab inside it needs the driver (same rule as
  // the inner tab's dot). The onboarding profile is re-read after every
  // settings save, so the dot clears as soon as the driver resubmits.
  const { profile: onboardingProfile } = useDriverOnboarding();
  const settingsAttention = settingsAttentionLabel(onboardingProfile?.onboarding, onboardingProfile?.vehicle_status);
  const messagesUnreadCount = useDispatchUnreadCount();
  const navSections = buildDriverNavSections({ t, activeDeliveryCount, openTicketCount, messagesUnreadCount, settingsAttention });

  const isActivePath = (path: string) => isDriverActivePath(location.pathname, path);

  return (
    <div
      className={`dashboard-shell ${isDarkMode ? 'dark-mode' : ''} dashboard-density-cozy flex h-screen bg-[#f6f9ff] text-gray-900`}
      style={{ '--dash-accent': activeDashboardTheme.accent, '--dash-accent-strong': activeDashboardTheme.accentStrong, '--dash-accent-soft': activeDashboardTheme.accentSoft, '--dash-accent-rgb': activeDashboardTheme.accentRgb } as React.CSSProperties}
    >
      <IncomingCallListener />
      <DriverFlagBanner />
      <OfflineBanner />
      <Sidebar
        navSections={navSections}
        isActivePath={isActivePath}
        isSidebarOpen={isSidebarOpen}
        isSidebarCollapsed={isSidebarCollapsed}
        companyBrand={companyBrand}
        isCompanyLogoBroken={isCompanyLogoBroken}
        onLogoError={onLogoError}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        onClose={() => setIsSidebarOpen(false)}
        homePath="/driver/dashboard"
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <DriverHeaderBar
          pageTitle={resolveDriverPageTitle(location.pathname, t)}
          currentTime={currentTime}
          isDarkMode={isDarkMode}
          onToggleDarkMode={toggleDarkMode}
          onOpenSidebar={() => setIsSidebarOpen(true)}
          searchQuery={searchQuery}
          showSearchResults={showSearchResults}
          searchRef={searchRef}
          searchInputRef={searchInputRef}
          onSearchChange={setSearchQuery}
          onShowSearchResults={setShowSearchResults}
          notifications={notifications}
          unreadCount={apiUnreadCount}
          showNotifications={showNotifications}
          notifRef={notifRef}
          onToggleNotifications={() => {
            setShowNotifications((prev) => !prev);
            setShowUserMenu(false);
            if (!showNotifications) void refreshNotifications();
          }}
          onMarkAllRead={() => {
            setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
            setApiUnreadCount(0);
            void markAllNotificationsRead().catch(() => { void refreshNotifications(); });
          }}
          onMarkRead={(id) => {
            const wasUnread = notifications.some((n) => n.id === id && n.unread);
            setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)));
            if (wasUnread) setApiUnreadCount((c) => Math.max(0, c - 1));
            void markNotificationRead(id).catch(() => { void refreshNotifications(); });
          }}
          onCloseNotifications={() => setShowNotifications(false)}
          userInfo={userInfo}
          showUserMenu={showUserMenu}
          userMenuRef={userMenuRef}
          onToggleUserMenu={() => { setShowUserMenu((prev) => !prev); setShowNotifications(false); }}
          onCloseUserMenu={() => setShowUserMenu(false)}
          onLogout={() => { clearAuthSession(); navigate('/driver/login'); }}
        />

        <EmailVerificationBanner context="tenant" />

        <main ref={mainScrollRef} className="dashboard-content flex-1 overflow-y-auto bg-linear-to-b from-[#e8edf6] via-[#edf2fa] to-[#e6eef8] p-3 lg:p-4">
          {/* One broken driver view must not white-screen the whole portal —
              a driver mid-run has no way to recover from that. */}
          <RouteErrorBoundary>
            <Outlet context={{ offerActive: offers.length > 0 } satisfies DriverOutletContext} />
          </RouteErrorBoundary>
        </main>
      </div>

      {isSidebarOpen && (
        <button aria-label="Close sidebar overlay" className="fixed inset-0 z-40 bg-gray-900/30 backdrop-blur-[1px] lg:hidden" onClick={() => setIsSidebarOpen(false)} />
      )}

      {/* Assignment toast notification */}
      {assignmentToast && (
        <AssignmentToast
          toast={assignmentToast}
          onView={(id) => {
            setAssignmentToast(null);
            // Pass the real order id in a query param so the
            // Deliveries pane can pre-select that delivery on
            // mount instead of dumping the user on a generic list.
            navigate(`/driver/dashboard/deliveries?orderId=${encodeURIComponent(String(id))}`);
          }}
          onDismiss={() => setAssignmentToast(null)}
        />
      )}

      {/* Job-offer prompt — offered / broadcast orders the driver must accept
          or decline. Distinct from the assignment toast (which announces an
          already-assigned order). */}
      {offers.length > 0 && (
        <OfferModal
          offer={offers[0]}
          queueCount={offers.length}
          onAccept={handleAcceptOffer}
          onDecline={handleDeclineOffer}
          onDismiss={handleDismissOffer}
        />
      )}
    </div>
  );
};

export default DriverDashboardLayout;
