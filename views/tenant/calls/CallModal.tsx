import React, { useEffect, useRef, useState } from 'react';
import { endCall, WebRTCCall, type CallSession } from '../../../services/calls';
import { useTranslator } from '../../../services/i18n';

/*
 * Audit — Shared call modal
 *   A single modal shared by the merchant, ops, and driver apps. Receives a
 *   `session` once accepted and drives the WebRTCCall helper. Uses the same
 *   modal styling as the existing app (same z-index, backdrop, button tokens).
 */

interface CallModalProps {
  session: CallSession;
  /** True if the current user initiated the call — they send the WebRTC offer. */
  isCaller: boolean;
  onClose: () => void;
}

export const CallModal: React.FC<CallModalProps> = ({ session, isCaller, onClose }) => {
  const { t } = useTranslator();
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const callRef = useRef<WebRTCCall | null>(null);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'error' | 'ended'>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const call = new WebRTCCall(session.id, isCaller);
    callRef.current = call;

    call.onRemoteStream = (stream) => {
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = stream;
        void remoteAudioRef.current.play().catch(() => { /* user gesture may be required */ });
      }
      setStatus('connected');
    };
    call.onPeerHangup = () => {
      setStatus('ended');
      void endCall(session.id).catch(() => {});
      setTimeout(onClose, 1200);
    };
    call.onError = (err) => {
      setStatus('error');
      setError(err.message);
    };

    void call.start().catch((err) => {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Could not start call');
    });

    return () => {
      void call.hangUp();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, isCaller]);

  useEffect(() => {
    if (status !== 'connected') return;
    const interval = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(interval);
  }, [status]);

  const handleHangUp = async () => {
    await callRef.current?.hangUp();
    try { await endCall(session.id); } catch { /* ignore */ }
    setStatus('ended');
    onClose();
  };

  const counterpartName = isCaller ? (session.callee_name ?? '-') : (session.caller_name ?? '-');
  const minutes = Math.floor(elapsedSeconds / 60).toString().padStart(2, '0');
  const seconds = (elapsedSeconds % 60).toString().padStart(2, '0');

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div
        className="bg-white rounded-2xl shadow-2xl w-[360px] max-w-[90vw] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 text-center">
          <div className="mx-auto w-20 h-20 rounded-full bg-[#2548AB]/10 flex items-center justify-center mb-4">
            <svg className="w-10 h-10 text-[#2548AB]" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.95.68l1.5 4.5a1 1 0 01-.5 1.21l-2.26 1.13a11.04 11.04 0 005.52 5.52l1.13-2.26a1 1 0 011.21-.5l4.5 1.5a1 1 0 01.68.95V19a2 2 0 01-2 2h-1C9.72 21 3 14.28 3 6V5z" />
            </svg>
          </div>
          <p className="text-[13px] font-semibold text-gray-900">{counterpartName}</p>
          <p className="mt-1 text-[11px] text-gray-500">
            {status === 'connecting' && t('driver.call.connecting')}
            {status === 'connected' && `${minutes}:${seconds}`}
            {status === 'error' && (error ?? t('common.error'))}
            {status === 'ended' && t('driver.call.ended')}
          </p>
        </div>
        <div className="px-6 pb-6 flex justify-center">
          <button
            onClick={() => { void handleHangUp(); }}
            className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-rose-600 text-white text-[12px] font-semibold hover:bg-rose-700 shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.95.68l1.5 4.5a1 1 0 01-.5 1.21l-2.26 1.13a11.04 11.04 0 005.52 5.52l1.13-2.26a1 1 0 011.21-.5l4.5 1.5a1 1 0 01.68.95V19a2 2 0 01-2 2h-1C9.72 21 3 14.28 3 6V5z" />
            </svg>
            {t('driver.call.end')}
          </button>
        </div>
        <audio ref={remoteAudioRef} autoPlay />
      </div>
    </div>
  );
};

export default CallModal;
