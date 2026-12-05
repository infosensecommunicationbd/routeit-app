import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useDarkMode } from '../../utils/dashboardDarkMode';
import { helpCenterHref } from '../../components/common/HelpCenterButton';
import { fetchAdminOpenPlatformTicketCount } from '../../services/platformSupport';
import { fetchPendingPlanRequestCount } from '../../services/platformBilling';
import { adminCanAny, adminRole } from '../../services/platformAdmin';
import AdminGlobalSearch from './components/AdminGlobalSearch';
import AdminRouteGuard from './components/AdminRouteGuard';
import { ADMIN_NAV, isNavItemActive, type AdminNavItem } from './navigation';
import { useIntegrationVisibility } from '../../utils/useIntegrationVisibility';

/** Human label for the console role shown under the admin's name. */
const ROLE_LABELS: Record<string, string> = {
  platform_super_admin: 'Super admin',
  platform_finance: 'Finance',
  platform_support: 'Support agent',
  platform_content: 'Content editor',
};

interface NavLinkProps {
  item: AdminNavItem;
  isActive: boolean;
  badgeCount: number;
}

const AdminNavLink: React.FC<NavLinkProps> = ({ item, isActive, badgeCount }) => (
  <Link
    to={item.to}
    aria-current={isActive ? 'page' : undefined}
    className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
      isActive ? 'bg-slate-100 text-slate-900' : 'text-slate-200 hover:bg-slate-800'
    }`}
  >
    <span>{item.label}</span>
    {badgeCount > 0 && (
      <span className="rounded-full bg-cyan-500 px-2 py-0.5 text-[11px] font-black text-white">
        {badgeCount}
      </span>
    )}
  </Link>
);

const AdminLayout: React.FC = () => {
  const location = useLocation();
  const token = localStorage.getItem('routeit_auth_token');
  const actorType = localStorage.getItem('routeit_auth_actor_type');
  const darkModeUserId = useMemo(() => {
    try {
      return (JSON.parse(localStorage.getItem('routeit_auth_user') || '{}') as { id?: number }).id ?? null;
    } catch {
      return null;
    }
  }, []);
  // Admin has no toggle UI; it just reflects its own scoped preference (seeded
  // once from the legacy global key via the migration in readScopedDarkMode).
  const { isDarkMode } = useDarkMode({ module: 'admin', userId: darkModeUserId });

  const userName = useMemo(() => {
    const raw = localStorage.getItem('routeit_auth_user');

    if (!raw) {
      return 'Admin';
    }

    try {
      const parsed = JSON.parse(raw) as { name?: string };
      return parsed.name || 'Admin';
    } catch {
      return 'Admin';
    }
  }, []);

  const roleLabel = useMemo(() => {
    const role = adminRole();
    return role ? ROLE_LABELS[role] ?? role : null;
  }, []);

  useEffect(() => {
    if (!token || actorType !== 'platform_admin') {
      window.location.assign('/admin/login');
    }
  }, [actorType, token]);

  // Open-ticket badge for the Support tickets nav entry. Refreshed on route
  // change like the merchant inbox badge; failures leave the last known count
  // in place. Skipped entirely for admins who cannot see tickets — the request
  // would 403 and the badge would never render anyway.
  const [openTickets, setOpenTickets] = useState(0);
  const canSeeTickets = adminCanAny(['platform.support.view']);
  const canSearch = adminCanAny(['platform.merchants.view']);
  useEffect(() => {
    if (!token || actorType !== 'platform_admin' || !canSeeTickets) return;
    fetchAdminOpenPlatformTicketCount()
      .then(setOpenTickets)
      .catch(() => {});
  }, [actorType, token, location.pathname, canSeeTickets]);

  // Merchants waiting on a plan decision. Same shape as the ticket badge.
  const [pendingPlanRequests, setPendingPlanRequests] = useState(0);
  const canSeeBilling = adminCanAny(['platform.billing.view']);
  useEffect(() => {
    if (!token || actorType !== 'platform_admin' || !canSeeBilling) return;
    fetchPendingPlanRequestCount()
      .then(setPendingPlanRequests)
      .catch(() => {});
  }, [actorType, token, location.pathname, canSeeBilling]);

  // Drop entries this admin cannot use, then drop any group left empty — a
  // heading over nothing reads as a broken page rather than a hidden one.
  // Entries tied to an integration switch also wait for that switch to be on.
  const { isVisible: isSwitchOn } = useIntegrationVisibility();
  const visibleGroups = useMemo(
    () =>
      ADMIN_NAV.map((group) => ({
        ...group,
        items: group.items.filter(
          (item) => adminCanAny(item.permissions ?? []) && (!item.switchKey || isSwitchOn(item.switchKey)),
        ),
      })).filter((group) => group.items.length > 0),
    // Permissions come from localStorage and only change across a full page
    // load (login, logout, role change + refresh); the switches change when
    // the shared reader reloads, which gives `isSwitchOn` a new identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isSwitchOn],
  );

  // Off-canvas drawer below `lg`: closes on navigation and Escape, and moves
  // focus into the sidebar when it opens. Desktop ignores all of it.
  const [drawerOpen, setDrawerOpen] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    if (!drawerOpen) return;
    sidebarRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const logout = () => {
    localStorage.removeItem('routeit_auth_token');
    localStorage.removeItem('routeit_auth_user');
    localStorage.removeItem('routeit_auth_actor_type');
    localStorage.removeItem('routeit_auth_tenant');
    localStorage.removeItem('routeit_auth_permissions');
    localStorage.removeItem('routeit_auth_platform_role');
    window.location.assign('/admin/login');
  };

  return (
    <div className={`admin-shell ${isDarkMode ? 'dark-mode' : ''} min-h-screen bg-slate-100 text-slate-900`}>
      <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[260px_1fr]">
        {drawerOpen && (
          <button
            type="button"
            aria-label="Close menu"
            tabIndex={-1}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          />
        )}
        <aside
          id="admin-sidebar"
          ref={sidebarRef}
          tabIndex={-1}
          className={`z-40 flex flex-col overflow-y-auto border-r border-slate-200 bg-slate-900 p-5 text-slate-100 outline-none max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:w-[260px] max-lg:max-w-[85vw] max-lg:transition-transform ${
            drawerOpen ? 'max-lg:translate-x-0' : 'max-lg:invisible max-lg:-translate-x-full'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">Routeit</p>
              <h1 className="mt-2 text-2xl font-bold">Admin panel</h1>
            </div>
            <a
              href={helpCenterHref()}
              target="_blank"
              rel="noreferrer"
              aria-label="Help center"
              title="Help center"
              className="mt-1 shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.99-1.45 1.827v.75m-.179 2.481h.008v.008H12v-.008z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </a>
          </div>

          <nav className="mt-8 flex-1 space-y-5">
            {visibleGroups.map((group, index) => (
              <div key={group.title ?? `group-${index}`} className="space-y-1.5">
                {group.title && (
                  <p className="px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    {group.title}
                  </p>
                )}
                {group.items.map((item) => (
                  <AdminNavLink
                    key={item.to}
                    item={item}
                    isActive={isNavItemActive(item, location.pathname)}
                    badgeCount={
                      item.badge === 'openTickets'
                        ? openTickets
                        : item.badge === 'pendingPlanRequests'
                          ? pendingPlanRequests
                          : 0
                    }
                  />
                ))}
              </div>
            ))}
          </nav>

          <div className="mt-8 rounded-lg border border-slate-700 bg-slate-800 p-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Logged in as</p>
            <p className="mt-1 text-sm font-semibold text-white">{userName}</p>
            {roleLabel && <p className="text-[11px] font-medium text-slate-400">{roleLabel}</p>}
            <button
              type="button"
              onClick={logout}
              className="mt-4 w-full rounded-lg border border-slate-600 px-3 py-2 text-xs font-black uppercase tracking-wider text-slate-200 transition hover:border-slate-400 hover:text-white"
            >
              Sign out
            </button>
          </div>
        </aside>

        <section className="flex min-w-0 flex-col">
          <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-2.5 lg:hidden">
            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              aria-controls="admin-sidebar"
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg p-2 text-slate-700 transition hover:bg-slate-100"
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <span className="text-base font-bold text-slate-900">Admin panel</span>
          </div>
          {/* Console-wide search bar. Only rendered for admins who can look
              merchants up at all — for anyone else it would 403 on use. */}
          {canSearch && (
            <div className="border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6">
              <AdminGlobalSearch />
            </div>
          )}
          <div className="min-w-0 flex-1 p-4 sm:p-6">
            <AdminRouteGuard />
          </div>
        </section>
      </div>
    </div>
  );
};

export default AdminLayout;
