import React from 'react';
import { NOTIFICATION_PREFERENCE_ITEMS } from '../constants';
import type { CustomerPreferences } from '../types';
import ToggleSwitch from '../../../../../components/common/ToggleSwitch';

interface NotificationPreferencesSectionProps {
  preferences: CustomerPreferences;
  setPreferences: React.Dispatch<React.SetStateAction<CustomerPreferences>>;
  enabledPreferenceCount: number;
  prefsLoading: boolean;
  prefsSaving: boolean;
  prefsError: string;
  preferenceMessage: string;
  onSave: () => Promise<void>;
}

/** Inline notification-preferences panel for the customer profile's
 *  Notification tab. Replaces the old card-opens-a-modal pattern — the
 *  channel toggles live directly on the tab now, with a single Save
 *  button. Save semantics are unchanged: toggles mutate local state
 *  optimistically and only persist when the user clicks Save. */
const NotificationPreferencesSection: React.FC<NotificationPreferencesSectionProps> = ({
  preferences,
  setPreferences,
  enabledPreferenceCount,
  prefsLoading,
  prefsSaving,
  prefsError,
  preferenceMessage,
  onSave,
}) => (
  <section className="rounded-2xl border border-white/70 bg-white p-4 shadow-[0_20px_60px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900">
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V4a2 2 0 10-4 0v1.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
        </div>
        <div>
          <h3 className="text-sm font-black tracking-tight text-slate-900 dark:text-slate-100">Notification preferences</h3>
          <p className="text-[12px] text-slate-500 dark:text-slate-400">Choose how order and delivery alerts reach you.</p>
        </div>
      </div>
      <div className="flex items-center gap-2 sm:pt-0.5">
        {preferenceMessage && (
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">{preferenceMessage}</span>
        )}
        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">{enabledPreferenceCount} on</span>
      </div>
    </div>

    {prefsLoading && (
      <p className="mt-3 text-[11px] italic text-slate-500 dark:text-slate-400">Loading your preferences…</p>
    )}

    <div className="mt-3 grid gap-2 sm:grid-cols-2">
      {NOTIFICATION_PREFERENCE_ITEMS.map((item) => (
        <div key={item.key} className="flex items-start justify-between gap-2.5 rounded-xl border border-gray-100 bg-slate-50/70 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-800/60">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold text-slate-900 dark:text-slate-100">{item.title}</p>
            <p className="mt-0.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">{item.description}</p>
          </div>
          <ToggleSwitch
            checked={!!preferences[item.key]}
            onChange={(v) => setPreferences((prev) => ({ ...prev, [item.key]: v }))}
            label={item.title}
          />
        </div>
      ))}
    </div>

    {prefsError && (
      <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{prefsError}</p>
    )}

    <div className="mt-3 flex justify-end">
      <button
        type="button"
        onClick={() => { void onSave(); }}
        disabled={prefsSaving}
        className="rounded-xl px-3.5 py-2 text-[12px] font-semibold text-white disabled:opacity-60"
        style={{ backgroundColor: 'var(--dash-accent)' }}
      >
        {prefsSaving ? 'Saving…' : 'Save preferences'}
      </button>
    </div>
  </section>
);

export default NotificationPreferencesSection;
