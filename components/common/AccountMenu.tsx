import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AUTH_SESSION_UPDATED_EVENT,
  clearAuthSession,
  getAuthSession,
  type AuthUser,
} from '../../services/auth';

/**
 * The shared top-right account cluster: the sales phone line, and either
 * Login + Sign up (logged out) or the avatar + profile dropdown
 * (Dashboard / Log out) when signed in. Extracted from the landing
 * `Header` so the marketing header and the stripped `SupportLayout` share
 * exactly one implementation. Self-contained: it tracks the auth session,
 * resolves the correct dashboard URL per actor, and handles logout.
 *
 * `className` sets the root's display/visibility — callers pass
 * `hidden lg:flex` (desktop-only, as in Header) or `flex` (always shown,
 * as in the support bar).
 */
const AccountMenu: React.FC<{ className?: string }> = ({ className = 'flex' }) => {
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => getAuthSession()?.user ?? null);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();
  const isLoggedIn = Boolean(authUser);

  const dashboardUrl = (() => {
    if (!isLoggedIn) return '/signup';
    const actorType = localStorage.getItem('routeit_auth_actor_type') || '';
    if (actorType === 'platform_admin') return '/admin';
    if (actorType.startsWith('tenant_')) {
      const role = actorType.replace('tenant_', '');
      if (role === 'driver') return '/driver/dashboard';
      if (role === 'customer') return '/customer/dashboard';
    }
    try {
      const tenantRaw = localStorage.getItem('routeit_auth_tenant');
      if (tenantRaw) {
        const tenant = JSON.parse(tenantRaw);
        if (tenant?.domain) return `${window.location.protocol}//${tenant.domain}/dashboard`;
      }
    } catch {}
    return '/dashboard';
  })();
  const isExternalDashboard = dashboardUrl.startsWith('http');

  useEffect(() => {
    const sync = () => setAuthUser(getAuthSession()?.user ?? null);
    const onSessionUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ user?: AuthUser }>).detail;
      if (detail?.user) setAuthUser(detail.user);
      else sync();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'routeit_auth_user' || e.key === 'routeit_auth_token') sync();
    };
    window.addEventListener(AUTH_SESSION_UPDATED_EVENT, onSessionUpdate as EventListener);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(AUTH_SESSION_UPDATED_EVENT, onSessionUpdate as EventListener);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    if (!isProfileMenuOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isProfileMenuOpen]);

  const handleLogout = () => {
    clearAuthSession();
    setAuthUser(null);
    setIsProfileMenuOpen(false);
    navigate('/');
  };

  const userInitial = (authUser?.name || authUser?.email || 'U').charAt(0).toUpperCase();
  const userPhoto = authUser?.photo || null;
  const userDisplayName = authUser?.name || 'Account';
  const userDisplayEmail = authUser?.email || authUser?.phone || '';

  return (
    <div className={`items-center gap-4 ${className}`}>
      <a href="tel:+15550000000" className="hidden text-sm font-semibold text-[#00A86B] transition-colors hover:text-[#00C966] sm:block">
        Sales +1 (555) 000-0000
      </a>
      {!isLoggedIn && (
        <Link to="/login" className="text-sm font-semibold text-slate-800 transition-colors hover:text-[#2548AB]">
          Sign in
        </Link>
      )}
      {isLoggedIn ? (
        <div className="relative" ref={profileMenuRef}>
          <button
            onClick={() => setIsProfileMenuOpen((prev) => !prev)}
            className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-brand-gradient text-sm font-bold text-white shadow-[0_10px_30px_rgba(37,72,171,0.2)] ring-2 ring-white transition-transform active:scale-95"
            aria-label="Open account menu"
            aria-haspopup="menu"
            aria-expanded={isProfileMenuOpen}
          >
            {userPhoto ? (
              <img src={userPhoto} alt={userDisplayName} className="h-full w-full object-cover" />
            ) : (
              <span>{userInitial}</span>
            )}
          </button>

          {isProfileMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-full z-50 mt-3 w-64 overflow-hidden rounded-[15px] border border-slate-100 bg-white shadow-[0_40px_80px_rgba(0,0,0,0.12)] duration-200 animate-in fade-in slide-in-from-top-2"
            >
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="truncate text-sm font-semibold text-slate-900">{userDisplayName}</p>
                {userDisplayEmail && (
                  <p className="truncate text-xs text-slate-500">{userDisplayEmail}</p>
                )}
              </div>
              <div className="py-1">
                {isExternalDashboard ? (
                  <a
                    href={dashboardUrl}
                    role="menuitem"
                    onClick={() => setIsProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-[#2548AB]"
                  >
                    <svg className="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 5a1 1 0 011-1h4a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10-2a1 1 0 011-1h4a1 1 0 011 1v6a1 1 0 01-1 1h-4a1 1 0 01-1-1v-6z" /></svg>
                    Dashboard
                  </a>
                ) : (
                  <Link
                    to={dashboardUrl}
                    role="menuitem"
                    onClick={() => setIsProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-[#2548AB]"
                  >
                    <svg className="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 5a1 1 0 011-1h4a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10-2a1 1 0 011-1h4a1 1 0 011 1v6a1 1 0 01-1 1h-4a1 1 0 01-1-1v-6z" /></svg>
                    Dashboard
                  </Link>
                )}
              </div>
              <div className="border-t border-slate-100 py-1">
                <button
                  onClick={handleLogout}
                  role="menuitem"
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <Link to={dashboardUrl} className="btn-ui btn-ui-md rounded-[15px] bg-brand-gradient px-6 text-sm font-bold text-white shadow-[0_10px_30px_rgba(37,72,171,0.2)] active:scale-95">
          Sign up
        </Link>
      )}
    </div>
  );
};

export default AccountMenu;
