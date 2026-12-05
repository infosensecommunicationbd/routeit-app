import React from 'react';
import type { AppNotification, UserInfo } from '../../../../dashboard/layout/types';
import { NotificationsDropdown } from '../../../../dashboard/layout/components/NotificationsDropdown';
import { UserMenu } from '../../../../dashboard/layout/components/UserMenu';
import { DriverHeaderSearch } from '../DriverHeaderSearch';
import DarkModeToggle from '../../../../../components/common/DarkModeToggle';
import HelpCenterButton from '../../../../../components/common/HelpCenterButton';
import DriverPresenceToggle from '../../system/DriverPresenceToggle';
import { useTranslator } from '../../../../../services/i18n';
import { HamburgerIcon } from './DriverNavIcons';

interface DriverHeaderBarProps {
  pageTitle: string;
  /** Pre-formatted clock on the merchant's timezone — the same reference the
   *  driver's pickup windows and ETAs are quoted in. */
  currentTime: string;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenSidebar: () => void;

  searchQuery: string;
  showSearchResults: boolean;
  searchRef: React.RefObject<HTMLDivElement | null>;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onSearchChange: (value: string) => void;
  onShowSearchResults: (next: boolean) => void;

  notifications: AppNotification[];
  /** Authoritative unread total (server rows + client-injected assignments). */
  unreadCount: number;
  showNotifications: boolean;
  notifRef: React.RefObject<HTMLDivElement | null>;
  onToggleNotifications: () => void;
  onMarkAllRead: () => void;
  onMarkRead: (id: number) => void;
  onCloseNotifications: () => void;

  userInfo: UserInfo | null;
  showUserMenu: boolean;
  userMenuRef: React.RefObject<HTMLDivElement | null>;
  onToggleUserMenu: () => void;
  onCloseUserMenu: () => void;
  onLogout: () => void;
}

export const DriverHeaderBar: React.FC<DriverHeaderBarProps> = ({
  pageTitle,
  currentTime,
  isDarkMode,
  onToggleDarkMode,
  onOpenSidebar,
  searchQuery,
  showSearchResults,
  searchRef,
  searchInputRef,
  onSearchChange,
  onShowSearchResults,
  notifications,
  unreadCount,
  showNotifications,
  notifRef,
  onToggleNotifications,
  onMarkAllRead,
  onMarkRead,
  onCloseNotifications,
  userInfo,
  showUserMenu,
  userMenuRef,
  onToggleUserMenu,
  onCloseUserMenu,
  onLogout,
}) => {
  const { t } = useTranslator();
  return (
  <header className="sticky top-0 z-30 border-b border-gray-200/80 bg-white/90 backdrop-blur">
    <div className="flex h-14 items-center gap-2 px-3 sm:gap-3 lg:px-4">
      {/* On a phone the title gives way (it truncates) so the presence switch,
          the bell and the account menu always stay on screen. */}
      <div className="flex min-w-0 shrink items-center gap-2 sm:shrink-0">
        <button onClick={onOpenSidebar} className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 lg:hidden" aria-label={t('driver.layout.openSidebar')}>
          <HamburgerIcon />
        </button>
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-gray-900 tracking-tight truncate">{pageTitle}</h1>
        </div>
      </div>

      <DriverHeaderSearch searchQuery={searchQuery} showSearchResults={showSearchResults} searchRef={searchRef} searchInputRef={searchInputRef} onSearchChange={onSearchChange} onShowResults={onShowSearchResults} />

      <div className="ml-auto flex shrink-0 items-center gap-1">
        {/* Duty status lives in the chrome, not on one page: a driver ending a
            shift from Earnings or Settings shouldn't have to navigate home to
            find the switch.
            Self-contained (it reads presence from the driver profile context)
            so the header keeps no extra props for it. */}
        <DriverPresenceToggle className="mr-1" />

        {/* Help, the theme switch and the clock drop out below `sm`: they do not
            fit beside the presence switch on a phone (theme lives in Settings →
            Appearance). */}
        <div className="hidden items-center gap-1 sm:flex">
          <HelpCenterButton />
          <DarkModeToggle isDarkMode={isDarkMode} onToggle={onToggleDarkMode} />
        </div>

        <span className="hidden px-2 text-sm font-medium text-gray-600 dark:text-gray-300 tabular-nums sm:inline">{currentTime}</span>

        <NotificationsDropdown
          notifications={notifications}
          unreadCount={unreadCount}
          showNotifications={showNotifications}
          notifRef={notifRef}
          onToggle={onToggleNotifications}
          onMarkAllRead={onMarkAllRead}
          onMarkRead={onMarkRead}
          onClose={onCloseNotifications}
          viewAllPath="/driver/dashboard/notifications"
        />

        {/* `billingPath` lands on Earnings, so the label has to say Earnings —
            the default "Billing" reads as a merchant invoice screen. */}
        <UserMenu
          userInfo={userInfo}
          showUserMenu={showUserMenu}
          userMenuRef={userMenuRef}
          onToggle={onToggleUserMenu}
          onClose={onCloseUserMenu}
          onLogout={onLogout}
          profilePath="/driver/dashboard/settings?tab=profile"
          billingPath="/driver/dashboard/earnings"
          billingLabel={t('driver.nav.earnings')}
          billingIcon={
            <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          }
        />
      </div>
    </div>
  </header>
  );
};
