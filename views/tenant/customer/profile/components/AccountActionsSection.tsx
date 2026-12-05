import React from 'react';
import type { ApiCustomer } from '../../../../../services/customers';
import { cardBaseClass } from '../constants';

export type AccountActionCardKey = 'password' | 'notifications' | 'instructions' | 'delete';

interface AccountActionsSectionProps {
  customerRecord: ApiCustomer | null;
  enabledPreferenceCount: number;
  preferenceMessage: string;
  onOpenPassword: () => void;
  onOpenNotifications: () => void;
  onOpenInstructions: () => void;
  onOpenDelete: () => void;
  /** Which action cards to render. Omit to show all four (legacy
   *  single-section behaviour). When a subset is passed, the section
   *  heading + description are suppressed so the parent's tab chrome
   *  carries the labelling instead. Grid columns adapt to the count. */
  cards?: AccountActionCardKey[];
  /** Optional override for the section heading + description.
   *  Defaults to the original "Account / Manage security..." copy
   *  when `cards` is omitted; ignored when a subset is requested. */
  heading?: string;
  description?: string;
}

const ALL_CARDS: AccountActionCardKey[] = ['password', 'notifications', 'instructions', 'delete'];

const AccountActionsSection: React.FC<AccountActionsSectionProps> = ({
  customerRecord,
  enabledPreferenceCount,
  preferenceMessage,
  onOpenPassword,
  onOpenNotifications,
  onOpenInstructions,
  onOpenDelete,
  cards,
  heading,
  description,
}) => {
  const visible = cards ?? ALL_CARDS;
  const isFiltered = visible !== ALL_CARDS;
  const gridClass = (() => {
    if (visible.length === 1) return 'mt-3 grid gap-2.5';
    if (visible.length === 2) return 'mt-3 grid gap-2.5 sm:grid-cols-2';
    if (visible.length === 3) return 'mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3';
    return 'mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4';
  })();
  return (
    <section className="rounded-2xl border border-white/70 bg-white p-4 shadow-[0_20px_60px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900">
      {!isFiltered ? (
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-black tracking-tight text-slate-900 dark:text-slate-100">{heading ?? 'Account'}</h3>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">{description ?? 'Manage security, notifications, and destructive actions.'}</p>
          </div>
          {preferenceMessage && <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">{preferenceMessage}</span>}
        </div>
      ) : (
        // When the parent passed a filtered card list it owns the
        // section labelling (via tab chrome) — render only the toast.
        preferenceMessage && (
          <div className="flex justify-end">
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">{preferenceMessage}</span>
          </div>
        )
      )}

      <div className={gridClass}>
        {visible.includes('password') && (
          <button type="button" onClick={onOpenPassword} className={`${cardBaseClass} border-gray-200 hover:border-[#2548AB]/25 dark:border-slate-700 dark:hover:border-blue-400/30`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2548AB]/10 text-[#2548AB] dark:bg-[#2548AB]/25 dark:text-blue-300">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 10-8 0v4h8z" /></svg>
                </div>
                <p className="mt-2 text-[13px] font-black text-slate-900 dark:text-slate-100">Change password</p>
                <p className="mt-0.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">Update your credentials and keep your account secure.</p>
              </div>
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-300">Secure</span>
            </div>
          </button>
        )}
        {visible.includes('notifications') && (
          <button type="button" onClick={onOpenNotifications} className={`${cardBaseClass} border-gray-200 hover:border-[#2548AB]/25 dark:border-slate-700 dark:hover:border-blue-400/30`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V4a2 2 0 10-4 0v1.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                </div>
                <p className="mt-2 text-[13px] font-black text-slate-900 dark:text-slate-100">Notification preferences</p>
                <p className="mt-0.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">Choose how order and delivery alerts reach you.</p>
              </div>
              <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">{enabledPreferenceCount} on</span>
            </div>
          </button>
        )}
        {visible.includes('instructions') && (
          <button
            type="button"
            onClick={onOpenInstructions}
            className={`${cardBaseClass} border-gray-200 hover:border-[#2548AB]/25 dark:border-slate-700 dark:hover:border-blue-400/30`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                </div>
                <p className="mt-2 text-[13px] font-black text-slate-900 dark:text-slate-100">Delivery instructions</p>
                <p className="mt-0.5 text-[11px] leading-4 text-slate-500 line-clamp-2 dark:text-slate-400">
                  {customerRecord?.delivery_instructions || 'Tell drivers how to reach you (gate code, floor, leave-at-door…).'}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                {customerRecord?.delivery_instructions ? 'Set' : 'Add'}
              </span>
            </div>
          </button>
        )}
        {visible.includes('delete') && (
          <button type="button" onClick={onOpenDelete} className={`${cardBaseClass} border-red-200 hover:border-red-300 hover:bg-red-50/40 dark:border-red-900/50 dark:hover:border-red-800 dark:hover:bg-red-950/20`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3M4 7h16" /></svg>
                </div>
                <p className="mt-2 text-[13px] font-black text-red-600 dark:text-red-400">Delete account</p>
                <p className="mt-0.5 text-[11px] leading-4 text-red-400 dark:text-red-400/80">Permanently remove access to this customer account.</p>
              </div>
              <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600 dark:bg-red-500/15 dark:text-red-300">Danger</span>
            </div>
          </button>
        )}
      </div>
    </section>
  );
};

export default AccountActionsSection;
