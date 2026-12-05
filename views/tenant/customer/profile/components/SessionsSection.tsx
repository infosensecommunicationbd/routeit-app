import React from 'react';
import type { SessionInfo } from '../../../../../services/auth';
import { formatInMerchantTz } from '../../../../../utils/date';

interface SessionsSectionProps {
  sessions: SessionInfo[];
  sessionsLoading: boolean;
  sessionsError: string;
  sessionsRevoking: number | 'all' | null;
  otherSessionsCount: number;
  onRevokeSession: (id: number) => void;
  onRevokeAllSessions: () => void;
}

const SessionsSection: React.FC<SessionsSectionProps> = ({
  sessions,
  sessionsLoading,
  sessionsError,
  sessionsRevoking,
  otherSessionsCount,
  onRevokeSession,
  onRevokeAllSessions,
}) => {
  /* Only surface the device the customer is currently signed in on. Other
   * devices still exist server-side and can be cleared in one go via the
   * "Sign out all other devices" action — we just don't enumerate them here. */
  const currentSessions = sessions.filter((sess) => sess.is_current);
  return (
  <section className="rounded-2xl border border-white/70 bg-white p-4 shadow-[0_20px_60px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900">
    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h3 className="text-sm font-black tracking-tight text-slate-900 dark:text-slate-100">Sessions</h3>
        <p className="text-[12px] text-slate-500 dark:text-slate-400">The device you're currently signed in on.</p>
      </div>
      {otherSessionsCount > 0 && (
        <button
          type="button"
          onClick={onRevokeAllSessions}
          disabled={sessionsRevoking === 'all'}
          className="text-[11px] font-semibold text-red-600 transition hover:text-red-700 disabled:opacity-60"
        >
          {sessionsRevoking === 'all' ? 'Signing out…' : 'Sign out all other devices'}
        </button>
      )}
    </div>

    {sessionsError && (
      <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{sessionsError}</div>
    )}

    <div className="mt-3 space-y-2">
      {sessionsLoading && (
        <p className="rounded-xl border border-gray-100 bg-slate-50/70 px-3 py-2.5 text-[12px] text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
          Loading sessions…
        </p>
      )}
      {!sessionsLoading && currentSessions.length === 0 && (
        <p className="rounded-xl border border-gray-100 bg-slate-50/70 px-3 py-2.5 text-[12px] text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
          No active sessions found.
        </p>
      )}
      {currentSessions.length > 0 && (
        <ul className="space-y-2">
          {currentSessions.map((sess) => (
            <li
              key={sess.id}
              className={`flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between ${sess.is_current ? 'border-[#2548AB]/30 bg-[#2548AB]/5 dark:border-[#2548AB]/40 dark:bg-[#2548AB]/15' : 'border-gray-200 dark:border-slate-700'}`}
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${sess.is_current ? 'bg-[#2548AB] text-white' : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300'}`}>
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25A2.25 2.25 0 015.25 3h13.5A2.25 2.25 0 0121 5.25z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-[13px] font-bold text-slate-900 dark:text-slate-100">{sess.device_name || sess.name || 'Unknown device'}</p>
                    {sess.is_current && (
                      <span className="inline-flex items-center rounded-full bg-[#2548AB] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                        This device
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                    {sess.last_used_at
                      ? `Last active ${formatInMerchantTz(sess.last_used_at, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`
                      : sess.created_at
                        ? `Created ${formatInMerchantTz(sess.created_at, { month: 'short', day: 'numeric' })}`
                        : 'Activity unknown'}
                  </p>
                </div>
              </div>
              {!sess.is_current && (
                <button
                  type="button"
                  onClick={() => onRevokeSession(sess.id)}
                  disabled={sessionsRevoking === sess.id}
                  className="self-end rounded-xl border border-red-200 px-3 py-1.5 text-[11px] font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60 sm:self-auto"
                >
                  {sessionsRevoking === sess.id ? 'Revoking…' : 'Revoke'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  </section>
  );
};

export default SessionsSection;
