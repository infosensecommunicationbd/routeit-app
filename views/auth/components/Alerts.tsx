import React from 'react';
import { AlertTriangleIcon, ClockAlertIcon, CloseIcon } from './icons';

export const ErrorAlert: React.FC<{ message: string; onDismiss?: () => void }> = ({ message, onDismiss }) => (
  <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5" role="alert" aria-live="polite">
    <AlertTriangleIcon className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-500" />
    <p className="flex-1 text-sm font-semibold text-red-700">{message}</p>
    {onDismiss && (
      <button type="button" onClick={onDismiss} className="flex-shrink-0 text-red-400 transition hover:text-red-600" aria-label="Dismiss">
        <CloseIcon />
      </button>
    )}
  </div>
);

export const LockoutBanner: React.FC<{ seconds: number }> = ({ seconds }) => {
  if (seconds <= 0) return null;
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5" role="alert" aria-live="polite">
      <ClockAlertIcon className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600" />
      <div className="flex-1">
        <p className="text-sm font-bold text-amber-800">Account temporarily locked</p>
        <p className="text-xs font-medium text-amber-700">
          Too many failed attempts. Try again in {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}.
        </p>
      </div>
    </div>
  );
};

export const AttemptsWarning: React.FC<{ attemptsLeft: number | null; lockoutSeconds: number }> = ({ attemptsLeft, lockoutSeconds }) => {
  if (attemptsLeft === null || attemptsLeft < 0 || attemptsLeft > 2 || lockoutSeconds > 0) return null;
  return (
    <p className="text-xs font-semibold text-amber-600" role="alert">
      {attemptsLeft === 0
        ? 'No attempts remaining - next failure will lock the account.'
        : `${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} remaining before your account is temporarily locked.`}
    </p>
  );
};

export const FieldError: React.FC<{ error?: string }> = ({ error }) =>
  error ? <p className="mt-1 text-xs font-semibold text-red-500">{error}</p> : null;

export const FieldHint: React.FC<{ hint?: string }> = ({ hint }) =>
  hint ? <p className="mt-1 text-xs font-semibold text-amber-600">{hint}</p> : null;

export const SpaceWarning: React.FC<{ visible: boolean; subject?: string }> = ({ visible, subject = 'this field' }) =>
  visible ? <p className="mt-1 text-xs font-semibold text-amber-500">Spaces are not allowed in {subject}.</p> : null;
