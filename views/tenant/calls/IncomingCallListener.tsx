import React, { useEffect, useState } from 'react';
import { acceptCall, declineCall, fetchPendingCalls, type CallSession } from '../../../services/calls';
import { useTranslator } from '../../../services/i18n';
import CallModal from './CallModal';

/*
 * Audit — Incoming call listener (driver-side)
 *   Polls /calls/pending every 5 seconds. When a ringing call appears, shows
 *   the in-app incoming-call sheet. Accept → flips the session to `accepted`
 *   and mounts the CallModal to handle the WebRTC leg.
 */

const POLL_INTERVAL_MS = 5000;

const IncomingCallListener: React.FC = () => {
  const { t } = useTranslator();
  const [incoming, setIncoming] = useState<CallSession | null>(null);
  const [accepted, setAccepted] = useState<CallSession | null>(null);
  const [handling, setHandling] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const tick = async () => {
      try {
        const pending = await fetchPendingCalls();
        if (cancelled) return;
        if (pending.length > 0 && !incoming && !accepted) {
          setIncoming(pending[0]);
        }
      } catch {
        /* ignore — retry next tick */
      }
    };

    void tick();
    const interval = window.setInterval(() => { void tick(); }, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [incoming, accepted]);

  const handleAccept = async () => {
    if (!incoming || handling) return;
    setHandling(true);
    try {
      const updated = await acceptCall(incoming.id);
      setIncoming(null);
      setAccepted(updated);
    } catch {
      setIncoming(null);
    } finally {
      setHandling(false);
    }
  };

  const handleDecline = async () => {
    if (!incoming || handling) return;
    setHandling(true);
    try {
      await declineCall(incoming.id);
    } catch { /* ignore */ }
    setIncoming(null);
    setHandling(false);
  };

  if (accepted) {
    return (
      <CallModal
        session={accepted}
        isCaller={false}
        onClose={() => setAccepted(null)}
      />
    );
  }

  if (!incoming) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-[360px] max-w-[90vw] overflow-hidden">
        <div className="p-6 text-center">
          <p className="text-[11px] uppercase tracking-wide font-semibold text-[#2548AB]">{t('driver.call.incoming')}</p>
          <p className="mt-2 text-[15px] font-bold text-gray-900">{incoming.caller_name ?? '-'}</p>
          <p className="text-[11px] text-gray-500 mt-0.5">{incoming.caller_role}</p>
        </div>
        <div className="px-6 pb-6 flex items-center justify-center gap-3">
          <button
            onClick={() => { void handleDecline(); }}
            disabled={handling}
            className="flex-1 py-2.5 rounded-lg bg-rose-50 text-rose-700 text-[12px] font-semibold hover:bg-rose-100 disabled:opacity-50"
          >
            {t('driver.call.decline')}
          </button>
          <button
            onClick={() => { void handleAccept(); }}
            disabled={handling}
            className="flex-1 py-2.5 rounded-lg bg-emerald-600 text-white text-[12px] font-semibold hover:bg-emerald-700 disabled:opacity-50"
          >
            {t('driver.call.accept')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default IncomingCallListener;
