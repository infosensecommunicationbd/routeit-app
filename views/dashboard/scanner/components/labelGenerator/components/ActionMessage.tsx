import React from 'react';

interface ActionMessageProps {
  message: string | null;
}

export const ActionMessage: React.FC<ActionMessageProps> = ({ message }) => {
  if (!message) return null;
  return (
    <div className="mb-3 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-[12px] font-medium text-blue-800 dark:border-blue-400/40 dark:bg-blue-500/15 dark:text-blue-100">{message}</div>
  );
};
