import React from 'react';
import { Link } from 'react-router-dom';
import type { UserInfo } from '../types';
import ProfileAvatar from '../../../../components/common/ProfileAvatar';

export const UserMenu: React.FC<{
  userInfo: UserInfo | null;
  showUserMenu: boolean;
  userMenuRef: React.RefObject<HTMLDivElement | null>;
  onToggle: () => void;
  onClose: () => void;
  onLogout: () => void;
  /**
   * Required so a wrong-portal default can't sneak through prop
   * drilling. Every caller passes its own portal-scoped path.
   */
  profilePath: string;
  /** Same rationale as profilePath. */
  billingPath: string;
  billingLabel?: string;
  billingIcon?: React.ReactNode;
  /**
   * Shown under the member's name, above the links. The merchant dashboard
   * puts its store setup progress here; other portals pass nothing.
   */
  extra?: React.ReactNode;
}> = ({ userInfo, showUserMenu, userMenuRef, onToggle, onClose, onLogout, profilePath, billingPath, billingLabel = 'Billing', billingIcon, extra }) => (
  <div className="relative" ref={userMenuRef}>
    <button
      onClick={onToggle}
      aria-label="Account menu"
      aria-haspopup="menu"
      aria-expanded={showUserMenu}
      className="ml-1 flex items-center gap-2 rounded-xl p-1.5 transition-colors hover:bg-gray-100"
    >
      <ProfileAvatar
        name={userInfo?.name || 'User'}
        avatar={userInfo?.avatarUrl}
        ring
        className="!h-9 !w-9 text-xs shadow-sm"
      />
      <div className="hidden text-left md:block">
        {/* User display names are proper nouns — exempt from the global
            sentence-case normalizer so "Heverti Darti" isn't lowered to
            "Heverti darti" (see docs/DEVELOPMENT_RULES.md, preserved capitalization). */}
        <p className="text-sm font-semibold leading-tight text-slate-700" data-no-sentence-case="true">{userInfo?.name || 'Loading…'}</p>
        <p className="text-[11px] leading-tight text-slate-400">{userInfo?.roleLabel || 'Merchant'}</p>
      </div>
      <svg className="hidden h-4 w-4 text-gray-400 md:block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    </button>

    {showUserMenu && (
      <div className="absolute right-0 mt-1 w-64 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl">
        <div className="border-b border-gray-100 px-4 py-3">
          <p className="text-sm font-semibold text-gray-900" data-no-sentence-case="true">{userInfo?.name}</p>
          <p className="text-xs text-gray-500">{userInfo?.email}</p>
        </div>
        {extra}
        <div className="py-1">
          <Link to={profilePath} onClick={onClose} className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 transition-colors hover:bg-gray-50">
            <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
            My profile
          </Link>
          <Link to={billingPath} onClick={onClose} className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 transition-colors hover:bg-gray-50">
            {billingIcon ?? (
              <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
            )}
            {billingLabel}
          </Link>
        </div>
        <div className="border-t border-gray-100 px-4 py-3">
          <button
            onClick={onLogout}
            className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Sign out
          </button>
        </div>
      </div>
    )}
  </div>
);
