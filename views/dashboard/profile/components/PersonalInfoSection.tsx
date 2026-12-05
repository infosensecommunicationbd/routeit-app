import React from 'react';
import { inputCls, labelCls, btnPrimary, sectionIcon, sectionTitle, feedbackOk, feedbackErr, checkIcon, helpText } from '../constants';
import { getMerchantTimezone, formatMerchantTime } from '../../../../utils/date';
import { AUTH_SESSION_UPDATED_EVENT } from '../../../../services/auth';
import { resolveTimezoneEntry, getUtcOffsetMinutes, formatUtcOffset } from '../../../../utils/regional';

export const PersonalInfoSection: React.FC<{
  fullName: string; setFullName: (v: string) => void;
  profileLoading: boolean;
  profileSaved: boolean;
  profileError: string;
  onSave: () => void;
}> = ({ fullName, setFullName, profileLoading, profileSaved, profileError, onSave }) => {
  // Timezone is shown read-only: it's owned and persisted by Settings > Business
  // profile, not by this form. It used to render editable Timezone + Language
  // selectors that were never included in the save payload, so "Saved
  // successfully" lied about persisting them.
  // Render the same friendly "(UTC-07:00) Los Angeles · 3:00 PM" label the
  // Business-profile picker shows (raw IANA ids like America/New_York were
  // also getting mangled by the sentence-case pass — "America/new york").
  // Re-read when the stored session updates (the dashboard boot sync may
  // land AFTER this section first renders — without this tick the row keeps
  // the stale login-time zone until a full reload).
  const [, setSessionTick] = React.useState(0);
  React.useEffect(() => {
    const onSessionUpdated = () => setSessionTick((t) => t + 1);
    window.addEventListener(AUTH_SESSION_UPDATED_EVENT, onSessionUpdated);
    return () => window.removeEventListener(AUTH_SESSION_UPDATED_EVENT, onSessionUpdated);
  }, []);
  const timezone = getMerchantTimezone();
  const tzEntry = resolveTimezoneEntry(timezone);
  const now = new Date();
  const tzLabel = `(${formatUtcOffset(getUtcOffsetMinutes(timezone, now))}) ${tzEntry?.name ?? timezone.replace(/_/g, ' ')}`;
  const tzTime = formatMerchantTime(now, timezone);

  const fullNameLooksLikeDomain = /@|\.[a-z]{2,}$/i.test(fullName.trim()) && !/\s/.test(fullName.trim());

  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="flex items-center gap-2.5 border-b border-gray-100 px-5 py-3">
        <div className={sectionIcon}>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" /></svg>
        </div>
        <h2 className={sectionTitle}>Personal information</h2>
      </div>

      <div className="p-5 space-y-4">
        <div>
          <label className={labelCls}>Full name</label>
          <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Enter your full name" className={inputCls} />
          {fullNameLooksLikeDomain && (
            <p className="mt-1 text-[11px] text-amber-600">This looks like a domain — enter your full name.</p>
          )}
        </div>

        <div>
          <label className={labelCls}>Timezone</label>
          <p className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-[12px] text-gray-700">
            {/* Only the zone name is exempt; the clock follows the house am/pm style. */}
            <span data-no-sentence-case="true">{tzLabel}</span>
            <span className="tabular-nums text-gray-500">{tzTime}</span>
          </p>
          <p className={`${helpText} mt-1`}>Managed in your business profile settings.</p>
        </div>

        <div className="flex items-center gap-3">
          <button onClick={onSave} disabled={profileLoading} className={btnPrimary}>{profileLoading ? 'Saving…' : 'Save changes'}</button>
          {profileSaved && <span className={feedbackOk}>{checkIcon} Saved successfully</span>}
          {profileError && <span className={feedbackErr}>{profileError}</span>}
        </div>
      </div>
    </div>
  );
};
