import React from 'react';
import { Link } from 'react-router-dom';
import type { NavSection } from '../types';

export const Sidebar: React.FC<{
  navSections: NavSection[];
  isActivePath: (path: string) => boolean;
  isSidebarOpen: boolean;
  isSidebarCollapsed: boolean;
  companyBrand: { logoUrl: string; companyName: string };
  isCompanyLogoBroken: boolean;
  onLogoError: () => void;
  onToggleCollapse: () => void;
  onClose: () => void;
  homePath?: string;
  /** Where the "Upload your logo" nudge points, for shells whose user can
   *  actually change the logo. Omit it — as the driver and customer portals do
   *  — and the nudge isn't rendered at all: their users don't own the
   *  merchant's branding, and the settings page it leads to is behind the
   *  merchant actor guard, which bounces them to the merchant login and reads
   *  as being logged out. */
  logoUploadPath?: string;
  /** Extra account entries (profile, billing…) shown at the foot of the phone menu. */
  accountLinks?: Array<{ label: string; path: string }>;
  /** When given, the phone menu ends with a Sign out button. */
  onSignOut?: () => void;
}> = ({
  navSections, isActivePath, isSidebarOpen, isSidebarCollapsed,
  companyBrand, isCompanyLogoBroken, onLogoError, onToggleCollapse, onClose,
  homePath = '/dashboard',
  logoUploadPath,
  accountLinks,
  onSignOut,
}) => {
  const hasLogo = !!(companyBrand.logoUrl && !isCompanyLogoBroken);

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 w-[240px] transform border-r border-gray-200/90 bg-linear-to-b from-white to-gray-50/90 shadow-[0_8px_30px_rgba(15,23,42,0.06)] backdrop-blur transition-transform duration-300 ease-out lg:relative ${
        isSidebarCollapsed ? 'lg:w-[80px]' : 'lg:w-[240px]'
      } ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
    >
      <div className="flex h-full flex-col">
        <div className={`flex border-b border-gray-200/90 ${isSidebarCollapsed ? 'h-14 items-center justify-center px-2' : 'min-h-14 items-start justify-between px-3 py-2'}`}>
          {!isSidebarCollapsed && (
            <div className="flex min-w-0 flex-col gap-0.5 py-0.5">
              <Link
                to={homePath}
                onClick={onClose}
                className="flex min-w-0 items-center gap-2"
              >
                {hasLogo ? (
                  <img
                    src={companyBrand.logoUrl}
                    alt={`${companyBrand.companyName || 'Company'} logo`}
                    className="h-8 w-8 shrink-0 rounded-lg bg-white object-contain border border-gray-200/70"
                    onError={onLogoError}
                  />
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-[#2548AB] to-[#4b7cf3] text-[11px] font-bold text-white shadow-sm">
                    {companyBrand.companyName ? (
                      companyBrand.companyName.trim().charAt(0).toUpperCase()
                    ) : (
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
                      </svg>
                    )}
                  </div>
                )}
                <span className="truncate text-[13px] font-semibold text-gray-800" data-no-sentence-case="true">
                  {companyBrand.companyName || 'My business'}
                </span>
              </Link>
              {!hasLogo && logoUploadPath && (
                <Link
                  to={logoUploadPath}
                  onClick={onClose}
                  className="pl-10 text-[11px] text-gray-400 hover:text-[#2548AB] transition-colors"
                >
                  Upload your logo
                </Link>
              )}
            </div>
          )}

          <div className={`flex items-center gap-1 ${isSidebarCollapsed ? 'w-full justify-center' : 'shrink-0 self-start pt-1'}`}>
            <button
              onClick={onToggleCollapse}
              className="hidden rounded-lg border border-gray-200 bg-white p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 lg:inline-flex"
              title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <svg className={`h-4 w-4 transition-transform ${isSidebarCollapsed ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
              </svg>
            </button>

            <button
              onClick={onClose}
              className="rounded-lg p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 lg:hidden"
              aria-label="Close sidebar"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 [scrollbar-color:#cbd5e1_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300/80 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-1.5">
          {navSections.map((section) => (
            <div key={section.title} className="mb-4">
              {!isSidebarCollapsed ? (
                <p className="mb-2 px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-400">{section.title}</p>
              ) : (
                <div className="mx-auto mb-2.5 mt-1 w-6 border-t border-gray-200" />
              )}
              <div className={`space-y-1 ${isSidebarCollapsed ? 'px-2' : 'px-3'}`}>
                {section.items.map((item) => {
                  const isActive = isActivePath(item.path);
                  if (item.locked) {
                    // Rendered as a non-interactive row rather than hidden:
                    // seeing the padlock explains why the page is missing.
                    return (
                      <div
                        key={item.path}
                        title={item.lockedHint ?? item.label}
                        aria-disabled="true"
                        className={`dashboard-nav-item group relative flex cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2 text-[13px] text-gray-300 ${
                          isSidebarCollapsed ? 'dashboard-nav-item-collapsed justify-center px-2' : ''
                        }`}
                      >
                        <span className="dashboard-nav-icon shrink-0 opacity-50">{item.icon}</span>
                        {!isSidebarCollapsed && (
                          <>
                            <span className="dashboard-nav-label font-semibold">{item.label}</span>
                            <svg className="ml-auto h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                            </svg>
                          </>
                        )}
                      </div>
                    );
                  }
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={onClose}
                      title={isSidebarCollapsed ? item.label : undefined}
                      className={`dashboard-nav-item group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] transition-all duration-200 ${
                        isSidebarCollapsed ? 'dashboard-nav-item-collapsed justify-center px-2' : ''
                      } ${
                        isActive
                          ? 'dashboard-nav-active'
                          : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900'
                      }`}
                    >
                      <span className="dashboard-nav-icon shrink-0 transition-all duration-200">{item.icon}</span>
                      {!isSidebarCollapsed && (
                        <>
                          <span className="dashboard-nav-label font-semibold">{item.label}</span>
                          {item.badge ? (
                            <span className={`ml-auto rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${isActive ? 'bg-white/25 text-white' : 'dashboard-accent-badge text-white'}`}>
                              {item.badge}
                            </span>
                          ) : item.alert ? (
                            <span
                              role="img"
                              aria-label={item.alertLabel ?? 'Needs attention'}
                              title={item.alertLabel}
                              className="ml-auto inline-block h-2 w-2 shrink-0 rounded-full bg-rose-500 ring-2 ring-white/70"
                            />
                          ) : null}
                        </>
                      )}
                      {isSidebarCollapsed && item.badge ? (
                        <span className="dashboard-accent-badge absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full text-[11px] font-bold text-white">
                          {item.badge}
                        </span>
                      ) : isSidebarCollapsed && item.alert ? (
                        <span
                          role="img"
                          aria-label={item.alertLabel ?? 'Needs attention'}
                          className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white"
                        />
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Phone-only account block: the header collapses below `lg`, so the
            entries the avatar menu carries are repeated here. */}
        {!!(accountLinks?.length || onSignOut) && (
          <div className="border-t border-gray-200/90 px-3 py-3 lg:hidden">
            {accountLinks?.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={onClose}
                className="block rounded-xl px-3 py-2 text-[13px] font-semibold text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              >
                {link.label}
              </Link>
            ))}
            {onSignOut && (
              <button
                type="button"
                onClick={() => { onClose(); onSignOut(); }}
                className="block w-full rounded-xl px-3 py-2 text-left text-[13px] font-semibold text-red-600 hover:bg-red-50"
              >
                Sign out
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
