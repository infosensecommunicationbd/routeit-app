import React, { useEffect, useState } from 'react';
import { getAuthSession, clearAuthSession } from '../../services/auth';

/**
 * Persistent banner shown while a platform admin is signed in as this
 * merchant.
 *
 * A support session that cannot tell the person using it what it is would be
 * worse than no support session at all — the risk is an admin forgetting which
 * account a tab belongs to and acting on real merchant data believing it is
 * their own console. So this is deliberately loud, fixed to the top, and not
 * dismissible.
 *
 * It also counts down. Sessions expire on their own, and an admin who does not
 * know that is an admin who loses work mid-edit.
 */

export interface ImpersonationState {
  active: boolean;
  admin_id: number | null;
  admin_name: string | null;
  read_only: boolean;
  expires_at: string | null;
}

const remainingLabel = (expiresAt: string | null): string => {
  if (!expiresAt) return '';
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (Number.isNaN(ms) || ms <= 0) return 'expired';
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return 'under a minute left';
  return `${minutes} min left`;
};

const ImpersonationBanner: React.FC<{ state: ImpersonationState | null }> = ({ state }) => {
  const [, forceTick] = useState(0);

  // Re-render once a minute so the countdown stays honest without a timer per
  // second doing nothing visible.
  useEffect(() => {
    if (!state?.active) return;
    const timer = setInterval(() => forceTick((n) => n + 1), 60_000);
    return () => clearInterval(timer);
  }, [state?.active]);

  if (!state?.active) return null;

  const readOnly = state.read_only;
  const session = getAuthSession();

  return (
    <div
      role="status"
      className={`sticky top-0 z-[300] flex flex-wrap items-center justify-between gap-3 px-4 py-2 text-white ${
        readOnly ? 'bg-blue-700' : 'bg-rose-700'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
          />
        </svg>
        <p className="truncate text-[12px] font-semibold">
          {readOnly ? 'Read-only support session' : 'WRITE support session — changes are real'}
          {state.admin_name && <span className="font-normal"> · {state.admin_name} is signed in as {session?.user?.name ?? 'this account'}</span>}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <span className="text-[11px] font-medium opacity-80">{remainingLabel(state.expires_at)}</span>
        <button
          type="button"
          onClick={() => {
            // Ends the session on this device. The token itself is also
            // revoked from the console and expires on its own; this is the
            // fast exit for whoever is looking at the screen.
            clearAuthSession();
            window.location.assign('/');
          }}
          className="rounded-md bg-white/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition hover:bg-white/30"
        >
          End session
        </button>
      </div>
    </div>
  );
};

export default ImpersonationBanner;
