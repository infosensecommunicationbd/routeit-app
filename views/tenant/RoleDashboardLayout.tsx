import React, { useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { clearAuthSession, getAuthSession } from '../../services/auth';
import EmailVerificationBanner from '../../components/common/EmailVerificationBanner';

export interface RoleNavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
}

interface RoleDashboardLayoutProps {
  basePath: string;
  roleLabel: string;
  accentFrom: string;
  accentTo: string;
  navItems: RoleNavItem[];
}

const RoleDashboardLayout: React.FC<RoleDashboardLayoutProps> = ({
  basePath,
  roleLabel,
  accentFrom,
  accentTo,
  navItems,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const session = useMemo(() => getAuthSession(), []);
  const tenantName = session?.tenant?.name || 'Portal';
  const userName = session?.user?.name || 'User';
  const userContact = session?.user?.email || session?.user?.phone || '';

  useEffect(() => {
    if (!session) {
      navigate(`${basePath.split('/dashboard')[0]}/login`, { replace: true });
    }
  }, [session, navigate, basePath]);

  useEffect(() => {
    setIsSidebarOpen(false);
    setShowUserMenu(false);
  }, [location.pathname]);

  const isActive = (path: string) => {
    if (path === basePath) return location.pathname === basePath;
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  const handleLogout = () => {
    clearAuthSession();
    const loginPrefix = basePath.split('/dashboard')[0];
    navigate(`${loginPrefix}/login`, { replace: true });
  };

  const currentItem = navItems.find((item) => isActive(item.path));
  const pageTitle = currentItem?.label || 'Dashboard';

  if (!session) return null;

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Mobile overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 transform border-r border-slate-200 bg-white transition-transform duration-300 lg:relative lg:translate-x-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl text-sm font-black text-white shadow-sm"
              style={{ background: `linear-gradient(135deg, ${accentFrom}, ${accentTo})` }}
            >
              {tenantName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">{tenantName}</p>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">{roleLabel} portal</p>
            </div>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {navItems.map((item) => {
              const active = isActive(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className={`flex h-5 w-5 items-center justify-center ${active ? 'text-white' : 'text-slate-400'}`}>
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-slate-200 px-3 py-3">
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-red-50 hover:text-red-600"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 lg:hidden"
              aria-label="Open menu"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">{roleLabel}</p>
              <h1 className="text-lg font-bold text-slate-900">{pageTitle}</h1>
            </div>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowUserMenu((prev) => !prev)}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left transition hover:border-slate-300"
            >
              <div
                className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-black text-white"
                style={{ background: `linear-gradient(135deg, ${accentFrom}, ${accentTo})` }}
              >
                {userName.charAt(0).toUpperCase()}
              </div>
              <div className="hidden min-w-0 md:block">
                <p className="truncate text-xs font-bold text-slate-900">{userName}</p>
                <p className="truncate text-[10px] font-medium text-slate-500">{userContact}</p>
              </div>
            </button>
            {showUserMenu && (
              <div className="absolute right-0 top-12 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                <Link
                  to={`${basePath}/profile`}
                  className="block px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  onClick={() => setShowUserMenu(false)}
                >
                  My profile
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="block w-full px-4 py-2.5 text-left text-sm font-semibold text-red-600 transition hover:bg-red-50"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </header>

        <EmailVerificationBanner context="tenant" />

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default RoleDashboardLayout;
