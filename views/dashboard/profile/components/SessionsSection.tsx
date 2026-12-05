import React, { useState } from 'react';
import { getAuthSession, revokeAllSessions, revokeSession, SessionInfo } from '../../../../services/auth';
import { detectDomain } from '../../../../services/tenant';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { formatMerchantDateTime } from '../../../../utils/date';
import { sectionIcon, sectionTitle, bodyText, helpText, feedbackErr } from '../constants';

const COLLAPSED_COUNT = 6;

/** The API names a session "Browser on Unknown OS" when it cannot tell — say that plainly. */
export const sessionDeviceLabel = (name: string | null | undefined): string => {
  const trimmed = (name ?? '').trim();
  if (!trimmed) return 'Unknown device';
  return /\bunknown os\b/i.test(trimmed) ? trimmed.replace(/on unknown os/i, 'on an unknown device') : trimmed;
};

export const SessionsSection: React.FC<{
  sessions: SessionInfo[];
  sessionsLoading: boolean;
  sessionsError: string;
  setSessions: React.Dispatch<React.SetStateAction<SessionInfo[]>>;
  setSessionsError: (v: string) => void;
  loadSessions: () => Promise<void>;
}> = ({ sessions, sessionsLoading, sessionsError, setSessions, setSessionsError, loadSessions }) => {
  const [expanded, setExpanded] = useState(false);
  // Which revoke is awaiting confirmation: 'all' for the header action, or the
  // specific session for the per-row "×". null = dialog closed.
  const [confirmTarget, setConfirmTarget] = useState<'all' | SessionInfo | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  const otherCount = Math.max(sessions.length - 1, 0);

  // Keep the current session pinned to the top so it stays visible when collapsed.
  const orderedSessions = [...sessions].sort((a, b) => Number(b.is_current) - Number(a.is_current));
  const visibleSessions = expanded ? orderedSessions : orderedSessions.slice(0, COLLAPSED_COUNT);

  const handleConfirmRevokeAll = async () => {
    const authSession = getAuthSession();
    if (!authSession) return;
    const domain = detectDomain();
    const context = domain.isTenantDomain ? 'tenant' : 'platform';
    setConfirmBusy(true);
    setConfirmError('');
    try {
      await revokeAllSessions(authSession.token, context);
      await loadSessions();
      setConfirmTarget(null);
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : 'Failed to revoke sessions.');
    } finally {
      setConfirmBusy(false);
    }
  };

  // Original single-session revoke, unchanged — now only reachable through the
  // ConfirmDialog so a stray click on the "×" can't sign a device out.
  const handleRevokeSession = async (s: SessionInfo) => {
    const authSession = getAuthSession();
    if (!authSession) return;
    const domain = detectDomain();
    const context = domain.isTenantDomain ? 'tenant' : 'platform';
    try {
      await revokeSession(authSession.token, s.id, context);
      setSessions(prev => prev.filter(sess => sess.id !== s.id));
    } catch (err) {
      setSessionsError(err instanceof Error ? err.message : 'Failed to revoke session.');
    }
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm flex flex-col">
      <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className={sectionIcon}>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25A2.25 2.25 0 015.25 3h13.5A2.25 2.25 0 0121 5.25z" /></svg>
          </div>
          <h2 className={sectionTitle}>Active sessions</h2>
        </div>
        {sessions.length > 1 && (
          <button
            onClick={() => { setConfirmError(''); setConfirmTarget('all'); }}
            className="text-[11px] font-medium text-red-500 hover:text-red-700 transition-colors"
          >
            Sign out all other devices
          </button>
        )}
      </div>

      <div className="p-5 flex-1 min-h-0">
        {sessionsLoading && <p className={bodyText}>Loading sessions...</p>}
        {sessionsError && <p className={feedbackErr}>{sessionsError}</p>}
        {!sessionsLoading && sessions.length === 0 && !sessionsError && (
          <p className={bodyText}>No active sessions found.</p>
        )}
        {sessions.length > 0 && (
          <div className="space-y-2.5">
            {visibleSessions.map((s) => (
              <div key={s.id} className={`flex items-center justify-between rounded-xl border p-3 ${s.is_current ? 'border-[#2548AB]/30 bg-[#2548AB]/5' : 'border-gray-200'}`}>
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${s.is_current ? 'bg-[#2548AB] text-white' : 'bg-gray-100 text-gray-500'}`}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25A2.25 2.25 0 015.25 3h13.5A2.25 2.25 0 0121 5.25z" /></svg>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-gray-900 truncate">
                      {/* Device names are product names ("Chrome on Windows") the sentence-case pass cannot know. */}
                      <span data-no-sentence-case="true">{sessionDeviceLabel(s.device_name)}</span>
                      {s.is_current && <span className="ml-1.5 inline-block rounded-full bg-[#2548AB] px-1.5 py-0.5 text-[11px] font-bold text-white">Current</span>}
                    </p>
                    {s.ip_address && (
                      <p data-no-sentence-case="true" className={`${helpText} truncate`}>IP {s.ip_address}</p>
                    )}
                    <p className={helpText}>
                      {s.last_used_at ? `Last active: ${formatMerchantDateTime(s.last_used_at)}` : 'Never used'}
                    </p>
                  </div>
                </div>
                {!s.is_current && (
                  <button
                    onClick={() => { setConfirmError(''); setConfirmTarget(s); }}
                    className="shrink-0 flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors"
                    title="Revoke session"
                    aria-label={`Revoke session on ${sessionDeviceLabel(s.device_name)}`}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            ))}
            {sessions.length > COLLAPSED_COUNT && (
              <button
                onClick={() => setExpanded(prev => !prev)}
                className="w-full rounded-xl border border-gray-200 py-2 text-[12px] font-medium text-[#2548AB] hover:bg-[#2548AB]/5 transition-colors"
              >
                {expanded ? 'Show fewer' : `Show all (${sessions.length})`}
              </button>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmTarget !== null}
        title={confirmTarget === 'all' ? 'Sign out other devices?' : 'Revoke this session?'}
        message={
          confirmTarget === 'all'
            ? `This will sign you out of ${otherCount} other ${otherCount === 1 ? 'session' : 'sessions'} on all other devices. Your current session stays active.`
            : confirmTarget
              ? `The device "${confirmTarget.device_name || 'Unknown device'}" will be signed out immediately.`
              : undefined
        }
        error={confirmError || undefined}
        confirmLabel={confirmTarget === 'all' ? 'Sign out other devices' : 'Revoke session'}
        cancelLabel="Cancel"
        variant="danger"
        isBusy={confirmBusy}
        onConfirm={() => {
          if (confirmTarget === 'all') {
            void handleConfirmRevokeAll();
          } else if (confirmTarget) {
            const target = confirmTarget;
            setConfirmTarget(null);
            void handleRevokeSession(target);
          }
        }}
        onCancel={() => { if (!confirmBusy) { setConfirmTarget(null); setConfirmError(''); } }}
      />
    </div>
  );
};
