import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ACTOR_HOMES, AUTH_SESSION_UPDATED_EVENT, clearAuthSession, getAuthSession, type ActorType } from '../../../../services/auth';
import { fetchTenantAuthConfig, type TenantBranding } from '../../../../services/tenant';
import { applyTenantBranding, tenantBrandTheme } from '../../../../utils/tenantBranding';
import { resolveMerchantLogoUrl } from '../../../../services/settings';
import { hydrateMerchantMapProvider } from '../../../../services/mapProviderStore';
import { fetchMyCustomerOrders, normalizeOrderNumber } from '../../../../services/orders';
import { fetchNotifications, markNotificationRead, markAllNotificationsRead, type ApiNotification } from '../../../../services/notifications';
import { formatRelativeTime } from '../../../../utils/relativeTime';
import {
  CUSTOMER_AVATAR_UPDATED_EVENT,
  fetchOwnCustomerRecord,
  getStoredCustomerAvatarUrl,
  resolveAvatarUrl,
  setStoredCustomerAvatarUrl,
} from '../../../../services/customers';
import {
  applyDashboardThemeToDom,
  DASHBOARD_THEME_EVENT,
  DASHBOARD_THEME_STORAGE_KEY,
  getDashboardThemeById,
  readStoredDashboardThemeId,
} from '../../../../utils/dashboardTheme';
import { useDarkMode } from '../../../../utils/dashboardDarkMode';
import { NOTIFICATIONS_POLL_MS, useLiveRefresh } from '../../../../utils/useLiveRefresh';

import type { UserInfo, AppNotification, NavSection } from '../../../dashboard/layout/types';
import { Sidebar } from '../../../dashboard/layout/components/Sidebar';
import DarkModeToggle from '../../../../components/common/DarkModeToggle';
import HelpCenterButton from '../../../../components/common/HelpCenterButton';
import { NotificationsDropdown } from '../../../dashboard/layout/components/NotificationsDropdown';
import { UserMenu } from '../../../dashboard/layout/components/UserMenu';
import { CustomerHeaderSearch } from './CustomerHeaderSearch';
import { CUSTOMER_PAGE_TITLE_MAP } from './constants';
import { RouteErrorBoundary } from '../../../../components/common/RouteErrorBoundary';

const SIDEBAR_COLLAPSED_KEY = 'routeit_customer_sidebar_collapsed';
// Cache the tenant's loyalty on/off flag so the Points nav item shows/hides
// instantly on repeat loads (no flash) — refreshed from /auth/me each mount.
const POINTS_ENABLED_CACHE_KEY = 'routeit_customer_points_enabled';

const CustomerDashboardLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  /* ---- UI state ---- */
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
  });
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  // Notifications start empty — only real events should populate this list.
  // (Older builds seeded a hard-coded mock list which made the bell icon and
  // dropdown lie when the customer had no real activity.)
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  /** Authoritative unread total from the API. The bell only holds the newest
   *  50 rows, so counting the unread ones among them says "nothing new" as
   *  soon as the unread rows sit further down — same reason the merchant and
   *  driver layouts thread `unread_count`. */
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  /** Active-order count for the "My orders" sidebar badge. Sourced from the
   *  same endpoint the orders page uses, so the badge can never disagree
   *  with the table. Active = anything not delivered/cancelled/failed. */
  const [activeOrderCount, setActiveOrderCount] = useState<number>(0);
  /** Whether this store runs a rewards program. Seeded from a cache so
   *  the Points nav item doesn't flash, then refreshed from /auth/me. Default
   *  false = hidden until we know the merchant turned it on. */
  const [pointsEnabled, setPointsEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try { return window.localStorage.getItem(POINTS_ENABLED_CACHE_KEY) === 'true'; } catch { return false; }
  });
  const [dashboardThemeId, setDashboardThemeId] = useState(readStoredDashboardThemeId);
  const darkModeUserId = useMemo(() => getAuthSession()?.user?.id ?? null, []);
  const { isDarkMode, toggleDarkMode } = useDarkMode({ module: 'customer', userId: darkModeUserId });
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);

  /* ---- Refs ---- */
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  /* ---- Derived ---- */
  // White-label: once tenant-config arrives, the merchant's primary colour
  // wins over the preset. The API already resolved it against their plan, so
  // an unentitled merchant's colour is the Routeit blue and nothing changes.
  const [branding, setBranding] = useState<TenantBranding | null>(null);
  const brandTheme = useMemo(() => tenantBrandTheme(branding), [branding]);
  const activeDashboardTheme = useMemo(
    () => brandTheme ?? getDashboardThemeById(dashboardThemeId),
    [brandTheme, dashboardThemeId],
  );

  const session = useMemo(() => getAuthSession(), []);
  const tenantDomain = session?.tenant?.domain || '';
  const [companyBrand, setCompanyBrand] = useState<{ logoUrl: string; companyName: string }>({
    logoUrl: '',
    companyName: session?.tenant?.name || '',
  });
  const [isCompanyLogoBroken, setIsCompanyLogoBroken] = useState(false);
  const [customerAvatar, setCustomerAvatar] = useState<string | null>(null);

  // The customer avatar lives on the `customers` table, not on the user
  // record, so it doesn't ride along on the auth session. We subscribe
  // to the shared `CUSTOMER_AVATAR_UPDATED_EVENT` broadcast by the
  // profile-view upload/delete handlers (and cross-tab `storage`
  // mutations) and re-read through `getStoredCustomerAvatarUrl` —
  // single source of truth for the header + order-detail map.
  const avatarStorageKey = useMemo(
    () => `routeit_customer_avatar_${session?.user?.id ?? 'guest'}`,
    [session?.user?.id],
  );

  const refreshAvatar = useCallback(() => {
    setCustomerAvatar(getStoredCustomerAvatarUrl());
  }, []);

  useEffect(() => {
    refreshAvatar();
    const onAvatarEvent = () => refreshAvatar();
    const onStorage = (e: StorageEvent) => {
      if (e.key === avatarStorageKey) refreshAvatar();
    };
    window.addEventListener(CUSTOMER_AVATAR_UPDATED_EVENT, onAvatarEvent as EventListener);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CUSTOMER_AVATAR_UPDATED_EVENT, onAvatarEvent as EventListener);
      window.removeEventListener('storage', onStorage);
    };
  }, [avatarStorageKey, refreshAvatar]);

  // Topbar notification bell — mirror the merchant DashboardLayout wiring so
  // the customer bell reflects real backend notifications instead of staying
  // permanently empty. Maps API rows to the shared AppNotification shape,
  // fetches on mount, then keeps itself current (see the live refresh below),
  // and refreshes when the bell opens. Non-blocking: any failure is swallowed
  // and the next tick retries.
  const apiNotifToAppNotif = (n: ApiNotification): AppNotification => ({
    id: n.id,
    message: n.title,
    time: formatRelativeTime(n.created_at),
    unread: n.unread,
    type: n.type as AppNotification['type'],
    link: n.link,
    payload: n.payload,
  });

  const refreshNotifications = useCallback(async () => {
    try {
      const { notifications: apiList, unread_count } = await fetchNotifications(50);
      setNotifications(apiList.map(apiNotifToAppNotif));
      setUnreadNotifications(unread_count);
    } catch {
      // Silent — bell stays as-is on transient failure; next tick retries.
    }
  }, []);

  useEffect(() => {
    if (!userInfo) return;
    void refreshNotifications();
  }, [userInfo, refreshNotifications]);

  // Poll while the tab is visible and re-read the moment the customer comes
  // back to it. The old fixed 60s timer left "Driver assigned" unseen for up
  // to a minute, and longer after a spell in a background tab.
  useLiveRefresh(() => { void refreshNotifications(); }, NOTIFICATIONS_POLL_MS, !!userInfo);

  // Re-pull the bell when the full-page notification center marks rows read,
  // so the header badge drops straight away instead of on the next poll tick.
  useEffect(() => {
    const onNotificationsChanged = () => { void refreshNotifications(); };
    window.addEventListener('routeit-notifications-changed', onNotificationsChanged);
    return () => window.removeEventListener('routeit-notifications-changed', onNotificationsChanged);
  }, [refreshNotifications]);

  // One-shot avatar hydration: if the localStorage cache is empty
  // (fresh login, cleared storage) pull the customer record from
  // `/auth/me` so the header + map dropoff pin have something to
  // render before the user ever visits the Profile page. Skipped
  // when the cache is already warm.
  useEffect(() => {
    let cancelled = false;
    // One `/auth/me` read per mount seeds two things: the header avatar (only
    // when the cache is cold) and the tenant's map provider. Hydrating the
    // provider keeps the storefront's maps (order-details tracking, address
    // previews) on the provider the merchant configured instead of the OSM
    // default the store falls back to before hydration — mirroring the
    // merchant DashboardLayout.
    fetchOwnCustomerRecord()
      .then(({ customer, mapProvider, pointsEnabled: pe }) => {
        if (cancelled) return;
        hydrateMerchantMapProvider(mapProvider);
        setPointsEnabled(pe);
        try { window.localStorage.setItem(POINTS_ENABLED_CACHE_KEY, pe ? 'true' : 'false'); } catch { /* ignore quota / privacy-mode */ }
        if (customer && !getStoredCustomerAvatarUrl()) {
          setStoredCustomerAvatarUrl(resolveAvatarUrl(customer.avatar_url) || null);
        }
      })
      .catch(() => { /* non-fatal — avatar stays as initials, maps fall back to OSM */ });
    return () => { cancelled = true; };
    // Re-run only when the signed-in user changes so account-switch
    // re-seeds against the new key.
  }, [session?.user?.id]);

  // Fetch the merchant brand (logo + name) from the public tenant-config endpoint
  useEffect(() => {
    if (!tenantDomain) return;
    let cancelled = false;
    fetchTenantAuthConfig(tenantDomain)
      .then((cfg) => {
        if (cancelled) return;
        setCompanyBrand({
          logoUrl: resolveMerchantLogoUrl(cfg.logo_url) || '',
          companyName: cfg.branding?.portal_name || cfg.tenant_name || session?.tenant?.name || '',
        });
        setIsCompanyLogoBroken(false);
        setBranding(cfg.branding ?? null);
        applyTenantBranding(cfg);
      })
      .catch(() => {
        /* leave defaults in place */
      });
    return () => {
      cancelled = true;
    };
  }, [tenantDomain, session?.tenant?.name]);

  const getPageTitle = () => {
    const fromMap = CUSTOMER_PAGE_TITLE_MAP[location.pathname];
    if (fromMap) return fromMap;
    // The driver profile route ends in the driver's numeric id, not a name.
    if (/^\/customer\/dashboard\/drivers\/[^/]+\/?$/.test(location.pathname)) return 'Driver profile';
    const rawSegment = location.pathname.split('/').pop();
    if (!rawSegment) return 'Overview';
    // The order-detail route's last segment is the URL-encoded order number
    // (e.g. "%23alex-0017"). Decode it and normalise the tenant prefix so the
    // header reads "#ALEX-0017" instead of the raw encoded/lowercased form.
    let segment = rawSegment;
    try { segment = decodeURIComponent(rawSegment); } catch { /* keep raw on malformed input */ }
    segment = normalizeOrderNumber(segment);
    return segment.charAt(0).toUpperCase() + segment.slice(1);
  };

  /* ---- Effects ---- */
  useEffect(() => {
    setSearchQuery('');
    setShowSearchResults(false);
    setShowNotifications(false);
    setShowUserMenu(false);
    setIsSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const syncUserInfo = () => {
      const s = getAuthSession();
      if (!s) { navigate('/customer/login'); return; }
      // Belt-and-suspenders cross-actor guard — primary enforcement is
      // the route-level ActorGuard in App.tsx; this catches any
      // out-of-route render.
      if (s.actorType !== 'tenant_customer') {
        navigate(ACTOR_HOMES[s.actorType as ActorType] ?? '/customer/login', { replace: true });
        return;
      }
      setUserInfo({
        name: s.user?.name || 'Customer',
        email: s.user?.email || s.user?.phone || 'No email',
        roleLabel: 'Customer',
        avatarUrl: customerAvatar,
      });
    };

    syncUserInfo();
    window.addEventListener(AUTH_SESSION_UPDATED_EVENT, syncUserInfo as EventListener);
    return () => window.removeEventListener(AUTH_SESSION_UPDATED_EVENT, syncUserInfo as EventListener);
  }, [navigate, customerAvatar]);

  useEffect(() => { localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(isSidebarCollapsed)); }, [isSidebarCollapsed]);

  useEffect(() => {
    const refresh = () => setDashboardThemeId(readStoredDashboardThemeId());
    const onEvent = () => refresh();
    const onStorage = (e: StorageEvent) => { if (e.key === DASHBOARD_THEME_STORAGE_KEY) refresh(); };
    window.addEventListener(DASHBOARD_THEME_EVENT, onEvent as EventListener);
    window.addEventListener('storage', onStorage);
    return () => { window.removeEventListener(DASHBOARD_THEME_EVENT, onEvent as EventListener); window.removeEventListener('storage', onStorage); };
  }, []);

  // The preset is only pushed onto the shell while no brand colour has
  // arrived — that helper writes the preset's variables straight onto the
  // element and would overwrite the merchant's colour set by the style prop.
  useEffect(() => {
    if (!brandTheme) applyDashboardThemeToDom(dashboardThemeId);
  }, [dashboardThemeId, brandTheme]);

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

  /* ---- Active orders count for the sidebar badge ---- */
  // Pull the same `/customer/orders` list the orders page renders; count
  // anything that isn't terminal (delivered / cancelled / failed). Refresh
  // when the route changes so the badge stays accurate after the customer
  // creates or cancels an order from the orders page.
  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      try {
        const { orders } = await fetchMyCustomerOrders({ per_page: 100 });
        if (cancelled) return;
        const active = orders.filter((o) => {
          const s = String(o.status);
          return s !== 'delivered' && s !== 'cancelled' && s !== 'failed';
        }).length;
        setActiveOrderCount(active);
      } catch {
        /* Silent — leave the previous count in place; the user likely
         *  isn't logged in yet or the endpoint is briefly unavailable. */
      }
    };
    refresh();
  }, [location.pathname]);

  /* ---- Nav sections ---- */
  const navSections: NavSection[] = [
    {
      title: 'Main',
      items: [
        { path: '/customer/dashboard', label: 'Dashboard', icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 12l9-9 9 9M5 10v10a1 1 0 001 1h3m10-11v10a1 1 0 01-1 1h-3m-6 0h6" /></svg> },
        { path: '/customer/dashboard/orders', label: 'My orders', badge: activeOrderCount || undefined, icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg> },
        { path: '/customer/dashboard/addresses', label: 'Addresses', icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg> },
        // Points only appears when the merchant has the loyalty program on.
        ...(pointsEnabled ? [{ path: '/customer/dashboard/rewards', label: 'Rewards', icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.196-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118L2.07 10.79c-.783-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg> }] : []),
      ],
    },
    {
      title: 'Help',
      items: [
        { path: '/customer/dashboard/support', label: 'Support', icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M8 10h8M8 14h5m-9 6l3.11-3.11a2 2 0 011.414-.586H19a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2h.586a2 2 0 011.414.586L10 20z" /></svg> },
      ],
    },
  ];

  const isActivePath = (path: string) => {
    if (path === '/customer/dashboard') return location.pathname === path;
    return location.pathname.startsWith(path);
  };

  return (
    <div
      className={`dashboard-shell ${isDarkMode ? 'dark-mode' : ''} dashboard-density-cozy flex h-screen bg-[#f6f9ff] text-gray-900`}
      style={{ '--dash-accent': activeDashboardTheme.accent, '--dash-accent-strong': activeDashboardTheme.accentStrong, '--dash-accent-soft': activeDashboardTheme.accentSoft, '--dash-accent-rgb': activeDashboardTheme.accentRgb } as React.CSSProperties}
    >
      <Sidebar
        navSections={navSections}
        isActivePath={isActivePath}
        isSidebarOpen={isSidebarOpen}
        isSidebarCollapsed={isSidebarCollapsed}
        companyBrand={companyBrand}
        isCompanyLogoBroken={isCompanyLogoBroken}
        onLogoError={() => setIsCompanyLogoBroken(true)}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        onClose={() => setIsSidebarOpen(false)}
        homePath="/customer/dashboard"
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="sticky top-0 z-30 border-b border-gray-200/80 bg-white/90 backdrop-blur">
          <div className="flex h-14 items-center gap-3 px-3 lg:px-4">
            <div className="flex min-w-0 shrink-0 items-center gap-2">
              <button onClick={() => setIsSidebarOpen(true)} className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 lg:hidden" aria-label="Open sidebar">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 6h16M4 12h16M4 18h16" /></svg>
              </button>
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-gray-900 tracking-tight truncate">{getPageTitle()}</h1>
              </div>
            </div>

            <CustomerHeaderSearch
              searchQuery={searchQuery}
              showSearchResults={showSearchResults}
              searchRef={searchRef}
              searchInputRef={searchInputRef}
              onSearchChange={setSearchQuery}
              onShowResults={setShowSearchResults}
              pointsEnabled={pointsEnabled}
            />

            <div className="flex shrink-0 items-center gap-1">
              <HelpCenterButton />

              <DarkModeToggle isDarkMode={isDarkMode} onToggle={toggleDarkMode} />

              <NotificationsDropdown
                notifications={notifications}
                unreadCount={unreadNotifications}
                showNotifications={showNotifications}
                notifRef={notifRef}
                onToggle={() => { if (!showNotifications) void refreshNotifications(); setShowNotifications((prev) => !prev); setShowUserMenu(false); }}
                onMarkAllRead={() => {
                  // Optimistic — clear every row locally so the bell badge
                  // drops immediately, then persist. On failure the next
                  // refresh tick reconciles.
                  setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
                  setUnreadNotifications(0);
                  void markAllNotificationsRead().catch(() => { void refreshNotifications(); });
                }}
                onMarkRead={(id) => {
                  const wasUnread = notifications.some((n) => n.id === id && n.unread);
                  setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)));
                  if (wasUnread) setUnreadNotifications((c) => Math.max(0, c - 1));
                  void markNotificationRead(id).catch(() => { void refreshNotifications(); });
                }}
                onClose={() => setShowNotifications(false)}
                viewAllPath="/customer/dashboard/notifications"
              />

              <UserMenu
                userInfo={userInfo}
                showUserMenu={showUserMenu}
                userMenuRef={userMenuRef}
                onToggle={() => { setShowUserMenu((prev) => !prev); setShowNotifications(false); }}
                onClose={() => setShowUserMenu(false)}
                onLogout={() => { clearAuthSession(); navigate('/customer/login'); }}
                profilePath="/customer/dashboard/profile"
                billingPath="/customer/dashboard/wallet"
                billingLabel="My wallet"
                billingIcon={
                  <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2h14a2 2 0 002-2v-1m-4-4a2 2 0 100 4h4v-4h-4z" /></svg>
                }
              />
            </div>
          </div>
        </header>

        <main className="dashboard-content flex-1 overflow-y-auto bg-linear-to-b from-[#e8edf6] via-[#edf2fa] to-[#e6eef8] p-3 lg:p-4">
          <RouteErrorBoundary>
            <Outlet />
          </RouteErrorBoundary>
        </main>
      </div>

      {isSidebarOpen && (
        <button
          aria-label="Close sidebar overlay"
          className="fixed inset-0 z-40 bg-gray-900/30 backdrop-blur-[1px] lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
    </div>
  );
};

export default CustomerDashboardLayout;
