import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import AccountMenu from '../components/common/AccountMenu';
import SiteLanguageMenu from '../components/common/SiteLanguageMenu';
import { Logo } from '../components/landing/Header';

/**
 * Stripped-down shell for the public support pages (/help-center/support
 * and the guest magic-link thread). No marketing nav, no footer, no AI
 * chat widget — just the Routeit logo linked home, so the support
 * conversation is the whole focus and content can run full-width.
 */
const SupportLayout: React.FC = () => (
  <div className="min-h-screen bg-white">
    <header className="border-b border-slate-100">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center" aria-label="Routeit home">
            <Logo className="h-9" />
          </Link>
          <span className="h-5 w-px bg-slate-200" aria-hidden="true" />
          <span className="text-sm font-semibold text-slate-500">Support</span>
        </div>
        <div className="flex items-center gap-3">
          <SiteLanguageMenu />
          <AccountMenu className="flex" />
        </div>
      </div>
    </header>
    <main>
      <Outlet />
    </main>
  </div>
);

export default SupportLayout;
