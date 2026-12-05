import React, { useState } from 'react';
import { initiateCall, type CallSession } from '../../../services/calls';
import CallModal from '../../tenant/calls/CallModal';

/*
 * Audit — Merchant "call driver" button
 *   Before: call actions in the Merchant Drivers page fell back to tel: links.
 *   This component places an in-app call button that initiates a voice call
 *   via the backend and opens the shared CallModal for the live WebRTC leg.
 *   It expects the driver's user_id (the user row linked via drivers.user_id).
 */

interface CallDriverButtonProps {
  driverUserId: number | null | undefined;
  driverName?: string | null;
  className?: string;
  children?: React.ReactNode;
}

export const CallDriverButton: React.FC<CallDriverButtonProps> = ({ driverUserId, driverName, className, children }) => {
  const [session, setSession] = useState<CallSession | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClick = async () => {
    if (!driverUserId || starting) return;
    setStarting(true);
    setError(null);
    try {
      const created = await initiateCall(driverUserId, 'operations', 'driver');
      setSession(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start call');
    } finally {
      setStarting(false);
    }
  };

  const disabled = !driverUserId || starting;

  return (
    <>
      <button
        type="button"
        onClick={() => { void handleClick(); }}
        disabled={disabled}
        title={driverName ? `Call ${driverName}` : 'Call driver'}
        className={className ?? `inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.95.68l1.5 4.5a1 1 0 01-.5 1.21l-2.26 1.13a11.04 11.04 0 005.52 5.52l1.13-2.26a1 1 0 011.21-.5l4.5 1.5a1 1 0 01.68.95V19a2 2 0 01-2 2h-1C9.72 21 3 14.28 3 6V5z" />
        </svg>
        {children ?? (starting ? 'Calling…' : 'Call')}
      </button>
      {error && (
        <p className="mt-1 text-[10px] text-rose-600">{error}</p>
      )}
      {session && (
        <CallModal session={session} isCaller onClose={() => setSession(null)} />
      )}
    </>
  );
};

export default CallDriverButton;
