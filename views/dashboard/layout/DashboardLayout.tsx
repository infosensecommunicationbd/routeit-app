import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ACTOR_HOMES, AUTH_SESSION_UPDATED_EVENT, clearAuthSession, getAuthSession, refreshTenantSessionPermissions, type ActorType, type AuthUser } from '../../../services/auth';
import { fetchMerchantSettings, resolveMerchantLogoUrl } from '../../../services/settings';
import { hydrateMerchantMapProvider } from '../../../services/mapProviderStore';
import { fetchMerchantTickets } from '../../../services/support';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type ApiNotification,
} from '../../../services/notifications';
import { formatRelativeTime } from '../../../utils/relativeTime';
import { getMerchantTimezone, formatMerchantTime } from '../../../utils/date';
import {
  applyDashboardThemeToDom,
  DASHBOARD_THEME_EVENT,
  DASHBOARD_THEME_STORAGE_KEY,
  getDashboardThemeById,
  readStoredDashboardThemeId,
} from '../../../utils/dashboardTheme';
import { useDarkMode } from '../../../utils/dashboardDarkMode';

import type { UserInfo, AppNotification, NavSection } from './types';
import { COMPANY_LOGO_STORAGE_KEY, COMPANY_NAME_STORAGE_KEY, readCompanyBrand, getDashboardPageTitle, OPEN_SUPPORT_TICKET_STATUSES } from './constants';
import { canAccessDashboardPath, canAccessNavPath, firstAllowedDashboardPath, NAV_LOCKED_HINT, usePermissionsVersion } from './permissions';

import EmailVerificationBanner from '../../../components/common/EmailVerificationBanner';
import SubscriptionAccessBanner from '../../../components/common/SubscriptionAccessBanner';
import ImpersonationBanner from '../../../components/common/ImpersonationBanner';
import { readImpersonationState } from '../../../services/impersonation';
import { RouteErrorBoundary } from '../../../components/common/RouteErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { HeaderSearch } from './components/HeaderSearch';
import { NotificationsDropdown } from './components/NotificationsDropdown';
import { UserMenu } from './components/UserMenu';
import { BranchSwitcher } from './components/BranchSwitcher';
import DarkModeToggle from '../../../components/common/DarkModeToggle';
import HelpCenterButton from '../../../components/common/HelpCenterButton';
import PlanDaysChip from '../../../components/common/PlanDaysChip';
import { SetupGuideProvider } from '../setupGuide/SetupGuideContext';
import { SetupMenuEntry } from '../setupGuide/SetupMenuEntry';

const DashboardLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  /* ---- UI state ---- */
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('routeit_dashboard_sidebar_collapsed') === 'true';
  });
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [dashboardThemeId, setDashboardThemeId] = useState(readStoredDashboardThemeId);
  const darkModeUserId = useMemo(() => getAuthSession()?.user?.id ?? null, []);
  const { isDarkMode, toggleDarkMode } = useDarkMode({ module: 'merchant', userId: darkModeUserId });
  const [companyBrand, setCompanyBrand] = useState(readCompanyBrand);
  const [isCompanyLogoBroken, setIsCompanyLogoBroken] = useState(false);
  const [isCompactMode, setIsCompactMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('routeit_dashboard_density') === 'compact';
  });
  // Topbar clock ticks in the MERCHANT timezone (Settings → Business profile),
  // not the browser's — the whole dashboard renders on the merchant clock.
  // The zone is re-read on every tick so a session sync (e.g. the merchant
  // just changed it) takes effect within a minute without a reload.
  const formatTopbarTime = () => formatMerchantTime(new Date(), getMerchantTimezone());
  const [currentTime, setCurrentTime] = useState(formatTopbarTime);
  const [openSupportTickets, setOpenSupportTickets] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);

  /* ---- Refs ---- */
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);

  /* ---- Derived ---- */
  const activeDashboardTheme = useMemo(() => getDashboardThemeById(dashboardThemeId), [dashboardThemeId]);
  const notificationPresentation = location.pathname.startsWith('/dashboard/deliveries') ? 'overlay' : 'popover';

  const getPageTitle = () => getDashboardPageTitle(location.pathname);

  /* ---- Effects ---- */
  useEffect(() => {
    const tick = () => setCurrentTime(formatTopbarTime());
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setSearchQuery('');
    setShowSearchResults(false);
    setShowNotifications(false);
    setShowUserMenu(false);
    setIsSidebarOpen(false);
    mainScrollRef.current?.scrollTo({ top: 0, left: 0 });
    window.scrollTo({ top: 0, left: 0 });
  }, [location.pathname]);

  useEffect(() => {
    const buildUserInfo = (user: AuthUser | null | undefined, actorType: string) => {
      let roleLabel = 'Merchant';
      if (actorType.startsWith('tenant_')) {
        roleLabel = actorType.replace('tenant_', '').replace(/^\w/, (c: string) => c.toUpperCase());
      } else if (actorType === 'platform_admin') {
        roleLabel = 'Admin';
      }
      // Staff sessions carry the member's REAL role (dispatcher, custom
      // roles…) — show that instead of the generic actor label. The owner
      // keeps the familiar "Merchant".
      const staffRole = getAuthSession()?.staffRole;
      if (staffRole && staffRole !== 'owner') {
        roleLabel = staffRole.replace(/[_-]+/g, ' ').replace(/^\w/, (c: string) => c.toUpperCase());
      }
      return {
        name: user?.name || 'User',
        email: user?.email || user?.phone || 'No email',
        roleLabel,
        avatarUrl: user?.photo || null,
      };
    };

    const session = getAuthSession();
    if (!session) {
      // Remember the page that was asked for so sign-in can return to it.
      const wanted = `${window.location.pathname}${window.location.search}`;
      navigate(wanted.startsWith('/dashboard') ? `/login?next=${encodeURIComponent(wanted)}` : '/login');
      return;
    }
    // Belt-and-suspenders: route-level ActorGuard already enforces this,
    // but if the layout is ever rendered outside the guarded route tree
    // (storybook, tests, future refactor) keep the cross-actor leak
    // closed. Bouncing to the wrong-actor's home matches the silent
    // redirect UX picked in the actor-scope plan.
    if (!['tenant_merchant', 'merchant_owner'].includes(session.actorType)) {
      navigate(ACTOR_HOMES[session.actorType as ActorType] ?? '/login', { replace: true });
      return;
    }
    setUserInfo(buildUserInfo(session.user, session.actorType || ''));

    // Refresh the header whenever the stored auth user changes — fired by
    // profile save/photo upload so the top-bar avatar and name stay in sync.
    const handleSessionUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ user?: AuthUser }>).detail;
      const current = getAuthSession();
      if (!current) return;
      const mergedUser = detail?.user ?? current.user;
      setUserInfo(buildUserInfo(mergedUser, current.actorType || ''));
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'routeit_auth_user' || e.key === 'routeit_auth_token') {
        const fresh = getAuthSession();
        if (fresh) setUserInfo(buildUserInfo(fresh.user, fresh.actorType || ''));
      }
    };
    window.addEventListener(AUTH_SESSION_UPDATED_EVENT, handleSessionUpdated as EventListener);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(AUTH_SESSION_UPDATED_EVENT, handleSessionUpdated as EventListener);
      window.removeEventListener('storage', handleStorage);
    };
  }, [navigate]);

  useEffect(() => { localStorage.setItem('routeit_dashboard_sidebar_collapsed', String(isSidebarCollapsed)); }, [isSidebarCollapsed]);
  useEffect(() => { localStorage.setItem('routeit_dashboard_density', isCompactMode ? 'compact' : 'cozy'); }, [isCompactMode]);

  /**
   * Notifications — fetch on mount + every 60s so the bell badge stays
   * roughly live without polling aggressively. Also refresh whenever the
   * user opens the dropdown so a new doc-upload notification doesn't sit
   * for a minute before showing up.
   */
  const apiNotifToAppNotif = (n: ApiNotification): AppNotification => ({
    id: n.id,
    message: n.title,
    time: formatRelativeTime(n.created_at),
    unread: n.unread,
    // Cast through unknown — backend is the source of truth for the type
    // string and the component dropdown falls back to a generic icon for
    // anything it doesn't recognise. Body lives in payload, exposed to
    // anyone who needs it.
    type: n.type as AppNotification['type'],
    link: n.link,
    payload: n.payload,
  });

  const refreshNotifications = React.useCallback(async () => {
    try {
      const { notifications: apiList, unread_count } = await fetchNotifications(50);
      setNotifications(apiList.map(apiNotifToAppNotif));
      setUnreadNotifications(unread_count);
    } catch {
      // Silent — bell stays empty on transient failure rather than
      // showing a scary error in the topbar; next refresh tick will retry.
    }
  }, []);

  useEffect(() => {
    if (!userInfo) return;
    void refreshNotifications();
    const id = setInterval(() => { void refreshNotifications(); }, 60_000);
    return () => clearInterval(id);
  }, [userInfo, refreshNotifications]);

  // Re-pull the bell when the full-page notification center marks rows read,
  // so the header badge reflects the change immediately instead of waiting
  // for the next 60s poll tick.
  useEffect(() => {
    const onNotificationsChanged = () => { void refreshNotifications(); };
    window.addEventListener('routeit-notifications-changed', onNotificationsChanged);
    return () => window.removeEventListener('routeit-notifications-changed', onNotificationsChanged);
  }, [refreshNotifications]);

  /**
   * Sidebar support badge — count the merchant's still-open tickets from the
   * real support API (previously derived from a mock list). Refreshed on
   * mount and whenever the route changes so closing a ticket on the Support
   * page drops the badge when the user navigates away.
   */
  useEffect(() => {
    if (!userInfo) return;
    let cancelled = false;
    fetchMerchantTickets({ per_page: 100 })
      .then(({ tickets }) => {
        if (cancelled) return;
        setOpenSupportTickets(
          tickets.filter((t) => OPEN_SUPPORT_TICKET_STATUSES.includes(t.status)).length,
        );
      })
      .catch(() => { /* leave the badge as-is on a transient failure */ });
    return () => { cancelled = true; };
  }, [userInfo, location.pathname]);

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
    const refresh = () => setCompanyBrand(readCompanyBrand());
    const onEvent = () => refresh();
    const onStorage = (e: StorageEvent) => { if (e.key === COMPANY_LOGO_STORAGE_KEY || e.key === COMPANY_NAME_STORAGE_KEY) refresh(); };
    window.addEventListener('routeit-company-brand-updated', onEvent as EventListener);
    window.addEventListener('storage', onStorage);
    return () => { window.removeEventListener('routeit-company-brand-updated', onEvent as EventListener); window.removeEventListener('storage', onStorage); };
  }, []);

  // Sync the merchant brand from the API so a page refresh shows the latest logo/name
  // regardless of what's cached in localStorage.
  useEffect(() => {
    const session = getAuthSession();
    if (!session?.token) return;

    let cancelled = false;
    fetchMerchantSettings()
      .then((data) => {
        if (cancelled) return;
        const absoluteLogo = resolveMerchantLogoUrl(data.profile.logo_url) || '';
        const name = data.profile.business_name || '';
        localStorage.setItem(COMPANY_LOGO_STORAGE_KEY, absoluteLogo);
        localStorage.setItem(COMPANY_NAME_STORAGE_KEY, name);
        setCompanyBrand(readCompanyBrand());
        window.dispatchEvent(new Event('routeit-company-brand-updated'));
        // Sync the cached map provider preference with the authoritative
        // tenant record so every map across the dashboard renders the
        // merchant's saved choice — even if they navigate straight to
        // Orders or Deliveries without ever opening Settings.
        if (data.map_settings?.map_provider) {
          hydrateMerchantMapProvider(data.map_settings.map_provider);
        }
      })
      .catch(() => { /* leave cached brand in place on failure */ });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => { setIsCompanyLogoBroken(false); }, [companyBrand.logoUrl]);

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
      if (!isTyping && event.key.toLowerCase() === 'n') { event.preventDefault(); setShowNotifications(prev => !prev); setShowUserMenu(false); }
    };
    window.addEventListener('keydown', handleGlobalShortcuts);
    return () => window.removeEventListener('keydown', handleGlobalShortcuts);
  }, []);

  /* ---- Permission gating (staff roles) ---- */
  // Staff members signed in with a limited role get pages outside their
  // permission set rendered as locked sidebar rows (padlock + hint), and a
  // direct URL hit on a gated page bounces to their first allowed section.
  // Owners carry the full catalog → nothing locks for them.
  //
  // The session's permission list is only written at login, so it goes
  // stale (or is absent entirely on pre-feature sessions) — and absent
  // reads as "allow everything". Hydrate it from the server on mount and
  // whenever the tab regains focus; the AUTH_SESSION_UPDATED_EVENT it
  // fires bumps `permissionsVersion`, re-rendering the locks and
  // re-running the route guard below.
  const permissionsVersion = usePermissionsVersion();
  useEffect(() => {
    void refreshTenantSessionPermissions();
    const onFocus = () => { void refreshTenantSessionPermissions(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const [accessNotice, setAccessNotice] = useState(false);
  useEffect(() => {
    if (!canAccessDashboardPath(location.pathname)) {
      navigate(firstAllowedDashboardPath(), { replace: true });
      // A bounce that follows a permission refresh means the role changed
      // under the member — say so instead of moving them silently.
      if (permissionsVersion > 0) setAccessNotice(true);
    }
  }, [location.pathname, permissionsVersion, navigate]);
  useEffect(() => {
    if (!accessNotice) return;
    const id = setTimeout(() => setAccessNotice(false), 7000);
    return () => clearTimeout(id);
  }, [accessNotice]);

  const lockByPermission = (sections: NavSection[]): NavSection[] =>
    sections.map((section) => ({
      ...section,
      items: section.items.map((item) =>
        canAccessNavPath(item.path)
          ? item
          : { ...item, locked: true, lockedHint: NAV_LOCKED_HINT },
      ),
    }));

  /* ---- Nav sections ---- */
  const navSections: NavSection[] = lockByPermission([
    {
      title: 'Main',
      items: [
        { path: '/dashboard', label: 'Dashboard', icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10-2a1 1 0 011-1h4a1 1 0 011 1v6a1 1 0 01-1 1h-4a1 1 0 01-1-1v-6z" /></svg> },
        { path: '/dashboard/orders', label: 'Orders', icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg> },
        { path: '/dashboard/deliveries', label: 'Deliveries', icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" /></svg> },
      ],
    },
    {
      title: 'Operations',
      items: [
        { path: '/dashboard/drivers', label: 'Drivers', icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg> },
        { path: '/dashboard/driver-payouts', label: 'Driver payouts', icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> },
        { path: '/dashboard/customers', label: 'Customers', icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg> },
        { path: '/dashboard/inventory', label: 'Inventory', icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M20 7L12 3 4 7m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg> },
        { path: '/dashboard/print', label: 'Print', icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg> },
      ],
    },
    {
      title: 'Insights',
      items: [
        { path: '/dashboard/analytics', label: 'Analytics', icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg> },
        { path: '/dashboard/support', label: 'Support', badge: openSupportTickets > 0 ? openSupportTickets : undefined, icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M8 10h8M8 14h5m-9 6l3.11-3.11a2 2 0 011.414-.586H19a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2h.586a2 2 0 011.414.586L10 20z" /></svg> },
        { path: '/dashboard/settings', label: 'Settings', icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg> },
      ],
    },
  ]);

  const isActivePath = (path: string) => {
    if (path === '/dashboard') return location.pathname === path;
    return location.pathname.startsWith(path);
  };

  return (
    <div
      className={`dashboard-shell ${isDarkMode ? 'dark-mode' : ''} ${isCompactMode ? 'dashboard-density-compact' : 'dashboard-density-cozy'} flex h-screen bg-[#f6f9ff] text-gray-900`}
      style={{ '--dash-accent': activeDashboardTheme.accent, '--dash-accent-strong': activeDashboardTheme.accentStrong, '--dash-accent-soft': activeDashboardTheme.accentSoft, '--dash-accent-rgb': activeDashboardTheme.accentRgb } as React.CSSProperties}
    >
      {/* Store setup guide: loads progress once for the whole dashboard and
          owns the welcome screen and the step-by-step dialog. */}
      <SetupGuideProvider>
      <Sidebar
        navSections={navSections}
        isActivePath={isActivePath}
        isSidebarOpen={isSidebarOpen}
        isSidebarCollapsed={isSidebarCollapsed}
        companyBrand={companyBrand}
        isCompanyLogoBroken={isCompanyLogoBroken}
        onLogoError={() => setIsCompanyLogoBroken(true)}
        onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
        onClose={() => setIsSidebarOpen(false)}
        // Merchant shell only — the driver and customer portals share this
        // sidebar but their users can't change the merchant's branding.
        logoUploadPath="/dashboard/settings"
        accountLinks={[
          { label: 'My profile', path: '/dashboard/profile' },
          { label: 'Payments', path: '/dashboard/payments' },
          { label: 'Notifications', path: '/dashboard/notifications' },
        ]}
        onSignOut={() => { clearAuthSession(); navigate('/login'); }}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="sticky top-0 z-30 border-b border-gray-200/80 bg-white/90 backdrop-blur">
          <div className="flex h-14 items-center gap-3 px-1 lg:px-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none sm:shrink-0">
              <button onClick={() => setIsSidebarOpen(true)} className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 lg:hidden" aria-label="Open sidebar">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 6h16M4 12h16M4 18h16" /></svg>
              </button>
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-gray-900 tracking-tight truncate">{getPageTitle()}</h1>
              </div>
            </div>

            <HeaderSearch
              searchQuery={searchQuery}
              showSearchResults={showSearchResults}
              searchRef={searchRef}
              searchInputRef={searchInputRef}
              onSearchChange={setSearchQuery}
              onShowResults={setShowSearchResults}
            />

            <div className="flex shrink-0 items-center gap-1">
              {/* The chip sets its own `inline-flex`, which outranks a `hidden`
                  passed in beside it, so the breakpoint lives on a wrapper
                  (`contents` keeps the wrapper out of the header's layout). */}
              <div className="hidden md:contents"><PlanDaysChip className="mr-1" /></div>

              <div className="hidden md:block"><HelpCenterButton /></div>

              <DarkModeToggle isDarkMode={isDarkMode} onToggle={toggleDarkMode} />

              <span className="hidden px-2 text-sm font-medium text-gray-600 dark:text-gray-300 tabular-nums md:inline">{currentTime}</span>

              <BranchSwitcher />

              <NotificationsDropdown
                notifications={notifications}
                unreadCount={unreadNotifications}
                showNotifications={showNotifications}
                notifRef={notifRef}
                presentation={notificationPresentation}
                viewAllPath="/dashboard/notifications"
                onToggle={() => {
                  setShowNotifications(prev => !prev);
                  setShowUserMenu(false);
                  // Refresh on open so the bell catches new rows without
                  // waiting for the next 60s tick.
                  if (!showNotifications) void refreshNotifications();
                }}
                onMarkAllRead={() => {
                  // Optimistic — flip every row read locally so the bell
                  // badge drops to zero immediately, then sync. If the
                  // request fails the next refresh tick reconciles.
                  setNotifications(prev => prev.map(n => ({ ...n, unread: false })));
                  setUnreadNotifications(0);
                  void markAllNotificationsRead().catch(() => { void refreshNotifications(); });
                }}
                onMarkRead={(id) => {
                  const wasUnread = notifications.some(n => n.id === id && n.unread);
                  setNotifications(prev => prev.map(n => n.id === id ? { ...n, unread: false } : n));
                  if (wasUnread) setUnreadNotifications(c => Math.max(0, c - 1));
                  void markNotificationRead(id).catch(() => { void refreshNotifications(); });
                }}
                onClose={() => setShowNotifications(false)}
              />

              <UserMenu
                userInfo={userInfo}
                showUserMenu={showUserMenu}
                userMenuRef={userMenuRef}
                profilePath="/dashboard/profile"
                billingPath="/dashboard/payments"
                billingLabel="Payments"
                // Store setup progress lives in this menu, under the name,
                // so the way back into the guide is on every page.
                extra={<SetupMenuEntry onNavigate={() => setShowUserMenu(false)} />}
                onToggle={() => { setShowUserMenu(prev => !prev); setShowNotifications(false); }}
                onClose={() => setShowUserMenu(false)}
                onLogout={() => { clearAuthSession(); navigate('/login'); }}
              />
            </div>
          </div>
        </header>

        {/* Loud and not dismissible: an admin who forgets which account a
            tab belongs to is the risk this exists to prevent. */}
        <ImpersonationBanner state={readImpersonationState()} />
        <EmailVerificationBanner context="tenant" />
        {accessNotice && (
          <div role="status" className="mx-1 mt-3 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 lg:mx-2">
            <span>Your access was updated. You were moved to a page your role can open.</span>
            <button type="button" onClick={() => setAccessNotice(false)} className="font-semibold hover:underline">Dismiss</button>
          </div>
        )}

        {/* A lapsed subscription is told once, at the top of every page,
            rather than discovered when a Create button returns a 402. Renders
            nothing at all for a healthy plan or a merchant on none. */}
        <SubscriptionAccessBanner className="mx-1 mt-3 lg:mx-2" />

        <main ref={mainScrollRef} className="dashboard-content flex-1 overflow-y-auto bg-linear-to-b from-[#e8edf6] via-[#edf2fa] to-[#e6eef8] px-1 py-3 lg:px-2 lg:py-4">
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
      </SetupGuideProvider>
    </div>
  );
};

export default DashboardLayout;
