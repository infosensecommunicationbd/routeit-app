import React from 'react';
import { useTranslator } from '../../../../../services/i18n';
import { merchantGreeting } from '../../../../../utils/date';
import DriverPresenceToggle from '../../system/DriverPresenceToggle';

const GREETING_KEYS: Record<string, string> = {
  'Good morning': 'driver.greeting.morning',
  'Good afternoon': 'driver.greeting.afternoon',
  'Good evening': 'driver.greeting.evening',
};

/** Top-of-page greeting. Header bar (page title, toggle, avatar) is owned by
 *  the layout; this is the in-body welcome line. `zones` are the driver's
 *  merchant-assigned delivery zones, surfaced here so the driver can see at a
 *  glance which area they're covering today.
 *
 *  The presence pill is the shared `DriverPresenceToggle` — the same control
 *  the layout header and Settings > Availability render, so a driver's duty
 *  status reads and flips identically wherever they meet it. */
export const GreetingHero: React.FC<{
  name?: string;
  zones?: string[];
  status?: string | null;
  /** Lets the page re-read presence after the driver flips it. Omit to keep
   *  the pill display-only. */
  onPresenceChange?: (status: string) => void;
}> = ({ name, zones, status, onPresenceChange }) => {
  const { t } = useTranslator();
  // merchantGreeting() picks the time-of-day wording; the dictionary says it.
  const greeting = t(GREETING_KEYS[merchantGreeting()] ?? 'driver.greeting.morning');
  const assignedZones = (zones ?? []).filter(Boolean);
  return (
    // One row, not three stacked ones: the greeting sat above a subtitle above
    // a zone strip, which pushed the real content a third of a screen down and
    // left the whole right-hand side empty. Zones move into that empty space
    // and the block collapses to a single line on any width that fits it.
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h2 className="text-xl font-bold tracking-tight text-gray-900">
          {/* The driver's name is a proper noun — wrap it so the global
              sentence-case normalizer doesn't lower "Marny" to "marny". */}
          {greeting}{name ? <>, <span data-no-sentence-case="true">{name}</span></> : ''} <span aria-hidden="true">👋</span>
        </h2>
        <DriverPresenceToggle status={status} onStatusChange={onPresenceChange} />
        <p className="text-[13px] text-gray-500">{t('driver.home.ready')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-500">
          <svg className="h-3.5 w-3.5 text-[#2548AB]" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 21s-7-6.5-7-12a7 7 0 1 1 14 0c0 5.5-7 12-7 12z" />
            <circle cx="12" cy="9" r="2.5" fill="none" />
          </svg>
          {t(assignedZones.length === 1 ? 'driver.home.zoneOne' : 'driver.home.zoneMany')}
        </span>
        {assignedZones.length > 0 ? (
          assignedZones.map((zone) => (
            <span key={zone} className="inline-flex items-center rounded-full bg-[#2548AB]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#2548AB]">
              {zone}
            </span>
          ))
        ) : (
          <span className="text-[11px] text-gray-400">{t('driver.home.noZone')}</span>
        )}
      </div>
    </div>
  );
};

export default GreetingHero;
