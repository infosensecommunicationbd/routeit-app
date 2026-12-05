import React from 'react';
import { readToast, type ToastState } from '../toast';

interface OrdersToastProps {
  toast: ToastState;
  onDismiss: () => void;
}

/** Per-tone icon + accent. The error tone is amber with an exclamation rather
 *  than red: these are refusals and failed attempts, not destruction — nothing
 *  was lost, the merchant just needs to do something first. */
const TONE = {
  success: {
    accent: 'text-emerald-400',
    ring: 'ring-1 ring-white/10',
    path: 'M5 13l4 4L19 7',
  },
  error: {
    accent: 'text-amber-400',
    ring: 'ring-1 ring-amber-400/40',
    path: 'M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z',
  },
} as const;

export const OrdersToast: React.FC<OrdersToastProps> = ({ toast, onDismiss }) => {
  const resolved = readToast(toast);
  if (!resolved) return null;
  const tone = TONE[resolved.tone];
  return (
    <>
      <div
        role={resolved.tone === 'error' ? 'alert' : 'status'}
        className={`fixed bottom-6 right-6 z-50 max-w-md bg-gray-900 text-white px-4 py-3 rounded-xl shadow-2xl text-[12px] font-medium flex items-center gap-3 animate-slide-up ${tone.ring}`}
      >
        <svg className={`w-4 h-4 shrink-0 ${tone.accent}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tone.path} /></svg>
        {resolved.message}
        <button onClick={onDismiss} className="ml-2 text-gray-400 hover:text-white"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
      </div>
      <style>{`@keyframes slide-up{0%{transform:translateY(100%);opacity:0}100%{transform:translateY(0);opacity:1}}.animate-slide-up{animation:slide-up .2s ease-out forwards}`}</style>
    </>
  );
};
