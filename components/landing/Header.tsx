import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { featureCatalog } from '../../data/featureCatalog';
import AccountMenu from '../common/AccountMenu';
import SiteLanguageMenu from '../common/SiteLanguageMenu';
import {
  AUTH_SESSION_UPDATED_EVENT,
  clearAuthSession,
  getAuthSession,
  type AuthUser,
} from '../../services/auth';

interface HeaderProps {
  isScrolled: boolean;
}

export const Logo: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <img
    src="/assets/Main_logo.png"
    alt="Routeit logo"
    className={className}
  />
);

const builtForItems = [
  {
    id: 'ecommerce-retail',
    label: 'Ecommerce & retail',
    desc: 'Execute same-day fulfillment with centralized oversight and branch controls.',
    route: '/use-cases/ecommerce-retail',
    icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z" /></svg>,
  },
  {
    id: 'qcommerce-groceries',
    label: 'Qcommerce & groceries',
    desc: 'Synchronize handoffs and dispatch with product integrity safeguards.',
    route: '/use-cases/qcommerce-groceries',
    icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M3 15h18M3 11h18a1 1 0 011 1v4a1 1 0 01-1 1H3a1 1 0 01-1-1v-4a1 1 0 011-1zM8 11V7a4 4 0 118 0v4" /></svg>,
  },
  {
    id: 'courier',
    label: 'Courier',
    desc: 'Orchestrate fleet operations with SLA compliance and zonal balancing.',
    route: '/use-cases/courier',
    icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><rect x="1" y="3" width="15" height="13" rx="2" /><path d="M16 8h4l3 3v5h-7V8z" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></svg>,
  },
  {
    id: 'ride',
    label: 'Ride',
    desc: 'On-demand order pairing with real-time geospatial matching.',
    route: '/use-cases/ride',
    icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M3 13l2-5a2 2 0 011.87-1.26h10.26A2 2 0 0119 8l2 5" /><path d="M5 13h14v4a2 2 0 01-2 2h-1a2 2 0 01-2-2v-1H10v1a2 2 0 01-2 2H7a2 2 0 01-2-2v-4z" /><circle cx="7.5" cy="14.5" r="1.5" /><circle cx="16.5" cy="14.5" r="1.5" /></svg>,
  },
  {
    id: 'healthcare-life-science',
    label: 'Healthcare & life science',
    desc: 'Chain-of-custody tracking for sensitive medical deliveries.',
    route: '/use-cases/healthcare-life-science',
    icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M12 21s-7-4.35-7-10a4 4 0 017-2.65A4 4 0 0119 11c0 5.65-7 10-7 10z" /><path d="M12 8v6M9 11h6" /></svg>,
  },
  {
    id: 'industrial-transportation',
    label: 'Industrial transportation',
    desc: 'Material-to-labor synchronization with geofenced delivery timing.',
    route: '/use-cases/industrial-transportation',
    icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M1 7h13v9H1z" /><path d="M14 10h4l3 3v3h-7z" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></svg>,
  },
  {
    id: 'route-optimization',
    label: 'Route optimization',
    desc: 'Intelligent multi-stop routing with dynamic recalibration.',
    route: '/use-cases/route-optimization',
    icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>,
  },
];

const DropdownTrigger: React.FC<{
  id: string;
  label: string;
  activeDropdown: string | null;
  setActiveDropdown: (id: string | null) => void;
  children: React.ReactNode;
  containerClassName?: string;
  dropdownClassName?: string;
}> = ({
  id,
  label,
  activeDropdown,
  setActiveDropdown,
  children,
  containerClassName = 'relative',
  dropdownClassName = 'left-1/2 -translate-x-1/2',
}) => (
  <div
    onMouseEnter={() => setActiveDropdown(id)}
    onMouseLeave={() => setActiveDropdown(null)}
    className={containerClassName}
  >
    <button className={`text-sm font-semibold flex items-center gap-1.5 py-2 transition-colors ${activeDropdown === id ? 'text-[#2548AB]' : 'text-slate-600 hover:text-[#2548AB]'}`}>
      {label}
      <svg className={`w-4 h-4 transition-transform ${activeDropdown === id ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" /></svg>
    </button>

    {activeDropdown === id && (
      <div className={`absolute top-full mt-0 pt-4 animate-in fade-in slide-in-from-top-2 duration-300 z-50 ${dropdownClassName}`}>
        {children}
      </div>
    )}
  </div>
);

const Header: React.FC<HeaderProps> = ({ isScrolled }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [isHidden, setIsHidden] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => getAuthSession()?.user ?? null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const lastScrollY = useRef(0);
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

  const handleLogout = () => {
    clearAuthSession();
    setAuthUser(null);
    setIsMenuOpen(false);
    navigate('/');
  };

  const userInitial = (authUser?.name || authUser?.email || 'U').charAt(0).toUpperCase();
  const userPhoto = authUser?.photo || null;
  const userDisplayName = authUser?.name || 'Account';
  const userDisplayEmail = authUser?.email || authUser?.phone || '';

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY < 100) {
        setIsHidden(false);
        lastScrollY.current = currentScrollY;
        return;
      }
      if (currentScrollY > lastScrollY.current && !isMenuOpen) setIsHidden(true);
      else setIsHidden(false);
      lastScrollY.current = currentScrollY;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isMenuOpen]);

  const navLinks = [
    { label: 'Pricing', to: '/pricing' },
    { label: 'Partners', to: '/partners' },
  ];

  return (
    <header className={`fixed top-0 left-0 right-0 z-[100] transition-all duration-500 ease-in-out ${isScrolled ? 'py-3' : 'py-4'} ${isHidden ? '-translate-y-full' : 'translate-y-0'}`}>
      <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 transition-all duration-500 ${isScrolled ? 'max-w-6xl' : ''}`}>
        <div className={`flex items-center justify-between transition-all duration-500 rounded-[15px] py-3 lg:grid lg:grid-cols-[auto_1fr_auto] ${isScrolled ? 'px-6 glass-effect shadow-[0_20px_40px_rgba(0,0,0,0.06)] border border-white/60' : 'px-0 bg-transparent'}`}>
          <Link to="/" className="flex items-center group">
            <Logo className="h-12 group-hover:scale-110 transition-transform duration-300" />
          </Link>

          <nav className="hidden lg:flex items-center justify-center space-x-7 relative">
            <DropdownTrigger
              id="built-for"
              label="Services"
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              containerClassName="static"
            >
              <div className="w-[780px] bg-white rounded-[18px] shadow-[0_40px_80px_rgba(0,0,0,0.12)] border border-slate-100 p-5">
                <div className="grid grid-cols-3 gap-3">
                  {builtForItems.map((item) => (
                    <Link
                      key={item.id}
                      to={item.route}
                      onClick={() => setActiveDropdown(null)}
                      className="group flex items-start gap-3 p-3 rounded-[15px] hover:bg-slate-50 transition-all border border-transparent hover:border-slate-100"
                    >
                      <div className="w-9 h-9 bg-slate-50 text-slate-400 rounded-[12px] flex items-center justify-center group-hover:bg-white group-hover:text-[#00C966] group-hover:shadow-[0_10px_20px_rgba(0,201,102,0.12)] transition-all duration-300 flex-shrink-0">
                        {item.icon}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900 text-sm group-hover:text-[#2548AB] transition-colors">{item.label}</p>
                        <p className="text-xs text-slate-400 mt-0.5 font-medium leading-relaxed">{item.desc}</p>
                      </div>
                    </Link>
                  ))}
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100">
                  <Link
                    to="/services"
                    onClick={() => setActiveDropdown(null)}
                    className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.14em] text-[#00B7D1] hover:text-[#2548AB] transition-colors"
                  >
                    View all services
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </Link>
                </div>
              </div>
            </DropdownTrigger>

            <DropdownTrigger
              id="features"
              label="Features"
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              containerClassName="static"
            >
              <div className="w-[780px] bg-white rounded-[18px] shadow-[0_40px_80px_rgba(0,0,0,0.12)] border border-slate-100 p-5">
                <div className="grid grid-cols-3 gap-3">
                  {featureCatalog.map((item) => (
                    <Link
                      key={item.id}
                      to={`/features/${item.id}`}
                      onClick={() => setActiveDropdown(null)}
                      className="group flex items-start gap-3 p-3 rounded-[15px] hover:bg-slate-50 transition-all border border-transparent hover:border-slate-100"
                    >
                      <div className="w-9 h-9 bg-slate-50 text-slate-400 rounded-[12px] flex items-center justify-center group-hover:bg-white group-hover:text-[#00C966] group-hover:shadow-[0_10px_20px_rgba(0,201,102,0.12)] transition-all duration-300 flex-shrink-0">
                        {item.icon}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900 text-sm group-hover:text-[#2548AB] transition-colors">{item.title}</p>
                        <p className="text-xs text-slate-400 mt-0.5 font-medium leading-relaxed">{item.summary}</p>
                      </div>
                    </Link>
                  ))}
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100">
                  <Link
                    to="/features"
                    onClick={() => setActiveDropdown(null)}
                    className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.14em] text-[#00B7D1] hover:text-[#2548AB] transition-colors"
                  >
                    View all features
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </Link>
                </div>
              </div>
            </DropdownTrigger>

            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`text-sm font-semibold transition-colors ${pathname === link.to ? 'text-[#2548AB]' : 'text-slate-600 hover:text-[#2548AB]'}`}
              >
                {link.label}
              </Link>
            ))}

            <DropdownTrigger id="learn" label="Learn" activeDropdown={activeDropdown} setActiveDropdown={setActiveDropdown}>
              <div className="w-[300px] bg-white rounded-[18px] shadow-[0_40px_80px_rgba(0,0,0,0.12)] border border-slate-100 p-4">
                <div className="space-y-1">
                  <Link
                    to="/integrations"
                    onClick={() => setActiveDropdown(null)}
                    className="flex items-center justify-between py-3 px-3 rounded-[12px] hover:bg-slate-50 transition-colors text-sm font-semibold text-slate-700 hover:text-[#2548AB]"
                  >
                    Integrations
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
                  </Link>
                  <Link
                    to="/case-studies"
                    onClick={() => setActiveDropdown(null)}
                    className="flex items-center justify-between py-3 px-3 rounded-[12px] hover:bg-slate-50 transition-colors text-sm font-semibold text-slate-700 hover:text-[#2548AB]"
                  >
                    Example scenarios
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
                  </Link>
                  <Link
                    to="/help-center"
                    onClick={() => setActiveDropdown(null)}
                    className="flex items-center justify-between py-3 px-3 rounded-[12px] hover:bg-slate-50 transition-colors text-sm font-semibold text-slate-700 hover:text-[#2548AB]"
                  >
                    Help center
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
                  </Link>
                  <Link
                    to="/learn/blog"
                    onClick={() => setActiveDropdown(null)}
                    className="flex items-center justify-between py-3 px-3 rounded-[12px] hover:bg-slate-50 transition-colors text-sm font-semibold text-slate-700 hover:text-[#2548AB]"
                  >
                    Blog
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
                  </Link>
                  <Link
                    to="/learn/faq"
                    onClick={() => setActiveDropdown(null)}
                    className="flex items-center justify-between py-3 px-3 rounded-[12px] hover:bg-slate-50 transition-colors text-sm font-semibold text-slate-700 hover:text-[#2548AB]"
                  >
                    FAQ
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
                  </Link>
                  <Link
                    to="/api"
                    onClick={() => setActiveDropdown(null)}
                    className="flex items-center justify-between py-3 px-3 rounded-[12px] hover:bg-slate-50 transition-colors text-sm font-semibold text-slate-700 hover:text-[#2548AB]"
                  >
                    API
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
                  </Link>
                </div>
              </div>
            </DropdownTrigger>

            <Link
              to="/track"
              className={`text-sm font-semibold transition-colors ${pathname === '/track' ? 'text-[#2548AB]' : 'text-slate-600 hover:text-[#2548AB]'}`}
            >
              Track
            </Link>
          </nav>

          {/* Top right: the site language, then the account links (or the menu button on small screens). */}
          <div className="flex items-center gap-3 lg:gap-4">
          <SiteLanguageMenu />

          <AccountMenu className="hidden lg:flex" />

          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="lg:hidden w-10 h-10 flex items-center justify-center rounded-[15px] hover:bg-slate-100 transition-all"
            aria-label="Toggle menu"
          >
            {isMenuOpen ? (
              <svg className="w-6 h-6 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-6 h-6 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
          </div>
        </div>

        {isMenuOpen && (
          <div className="lg:hidden absolute top-full left-0 right-0 mt-2 mx-4 bg-white rounded-[15px] shadow-[0_40px_80px_rgba(0,0,0,0.12)] border border-slate-100 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="p-6 space-y-2">
              <div className="pb-4 mb-4 border-b border-slate-100">
                <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3">Services</p>
                <div className="space-y-1">
                  {builtForItems.map((item) => (
                    <Link
                      key={item.id}
                      to={item.route}
                      onClick={() => setIsMenuOpen(false)}
                      className="flex items-center gap-3 py-2 text-slate-600 hover:text-[#2548AB] transition-colors"
                    >
                      <span className="text-slate-400">{item.icon}</span>
                      <span className="text-sm font-bold">{item.label}</span>
                    </Link>
                  ))}
                </div>
              </div>

              {navLinks.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setIsMenuOpen(false)}
                  className="block py-3 font-semibold text-slate-600 hover:text-[#2548AB] transition-colors"
                >
                  {link.label}
                </Link>
              ))}

              <Link to="/features" onClick={() => setIsMenuOpen(false)} className="block py-3 font-semibold text-slate-600 hover:text-[#2548AB] transition-colors">Features</Link>
              <Link to="/integrations" onClick={() => setIsMenuOpen(false)} className="block py-3 font-semibold text-slate-600 hover:text-[#2548AB] transition-colors">Integrations</Link>
              <Link to="/case-studies" onClick={() => setIsMenuOpen(false)} className="block py-3 font-semibold text-slate-600 hover:text-[#2548AB] transition-colors">Example scenarios</Link>
              <Link to="/help-center" onClick={() => setIsMenuOpen(false)} className="block py-3 font-semibold text-slate-600 hover:text-[#2548AB] transition-colors">Help center</Link>
              <Link to="/learn/blog" onClick={() => setIsMenuOpen(false)} className="block py-3 font-semibold text-slate-600 hover:text-[#2548AB] transition-colors">Blog</Link>
              <Link to="/learn/faq" onClick={() => setIsMenuOpen(false)} className="block py-3 font-semibold text-slate-600 hover:text-[#2548AB] transition-colors">FAQ</Link>
              <Link to="/api" onClick={() => setIsMenuOpen(false)} className="block py-3 font-semibold text-slate-600 hover:text-[#2548AB] transition-colors">API</Link>
              <Link to="/track" onClick={() => setIsMenuOpen(false)} className="block py-3 font-semibold text-slate-600 hover:text-[#2548AB] transition-colors">Track</Link>

              <div className="pt-4 mt-4 border-t border-slate-100 space-y-3">
                <a href="tel:+15550000000" className="btn-ui btn-ui-md w-full rounded-[15px] border border-slate-200 text-slate-700 font-semibold">
                  Sales +1 (555) 000-0000
                </a>
                {!isLoggedIn && (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setIsMenuOpen(false)}
                      className="btn-ui btn-ui-md w-full border border-slate-200 text-slate-700 px-6 rounded-[15px] font-semibold"
                    >
                      Sign in
                    </Link>
                    <Link
                      to={dashboardUrl}
                      onClick={() => setIsMenuOpen(false)}
                      className="btn-ui btn-ui-lg w-full bg-brand-gradient text-white px-6 rounded-[15px] font-bold shadow-lg active:scale-95 transition-all"
                    >
                      Sign up
                    </Link>
                  </>
                )}
                {isLoggedIn && (
                  <>
                    <div className="flex items-center gap-3 rounded-[15px] border border-slate-100 bg-slate-50 px-3 py-2">
                      <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-brand-gradient text-sm font-bold text-white ring-2 ring-white shadow-sm">
                        {userPhoto ? (
                          <img src={userPhoto} alt={userDisplayName} className="h-full w-full object-cover" />
                        ) : (
                          <span>{userInitial}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{userDisplayName}</p>
                        {userDisplayEmail && (
                          <p className="text-xs text-slate-500 truncate">{userDisplayEmail}</p>
                        )}
                      </div>
                    </div>
                    {isExternalDashboard ? (
                      <a
                        href={dashboardUrl}
                        onClick={() => setIsMenuOpen(false)}
                        className="btn-ui btn-ui-lg w-full bg-brand-gradient text-white px-6 rounded-[15px] font-bold shadow-lg active:scale-95 transition-all"
                      >
                        Dashboard
                      </a>
                    ) : (
                      <Link
                        to={dashboardUrl}
                        onClick={() => setIsMenuOpen(false)}
                        className="btn-ui btn-ui-lg w-full bg-brand-gradient text-white px-6 rounded-[15px] font-bold shadow-lg active:scale-95 transition-all"
                      >
                        Dashboard
                      </Link>
                    )}
                    <button
                      onClick={handleLogout}
                      className="btn-ui btn-ui-md w-full border border-red-200 text-red-600 px-6 rounded-[15px] font-semibold hover:bg-red-50 transition-colors"
                    >
                      Sign out
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
