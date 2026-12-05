import React from 'react';
import { IconCheck } from '../../constants';

interface FeedbackToastProps {
  message: string | null;
}

export const FeedbackToast: React.FC<FeedbackToastProps> = ({ message }) => {
  if (!message) return null;
  return (
    <div className="fixed top-5 right-5 z-[60] flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-[12px] font-medium text-white shadow-lg animate-in fade-in slide-in-from-top-2">
      <IconCheck className="w-4 h-4" />
      {message}
    </div>
  );
};
