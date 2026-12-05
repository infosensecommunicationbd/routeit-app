import React from 'react';

interface ToastProps {
  message: string;
  tone: 'success' | 'error';
  onDismiss: () => void;
}

export const Toast: React.FC<ToastProps> = ({ message, tone, onDismiss }) => {
  return (
    <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-xl bg-gray-900 px-4 py-3 text-[12px] font-medium text-white shadow-2xl">
      <svg
        className={`h-4 w-4 shrink-0 ${tone === 'success' ? 'text-emerald-400' : 'text-red-400'}`}
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tone === 'success' ? 'M5 13l4 4L19 7' : 'M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z'} />
      </svg>
      {message}
      <button onClick={onDismiss} className="ml-2 text-gray-400 transition-colors hover:text-white" aria-label="Dismiss">
        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
};

export default Toast;
