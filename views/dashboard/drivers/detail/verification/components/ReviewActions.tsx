import React from 'react';
import type { ReviewStatus } from '../../../components/ReviewStatusPill';

/*
 * The one review control. A document row, a photo tile and the vehicle
 * decision all render this, so every reviewable thing on the page offers the
 * same two moves for its current state:
 *
 *   pending   → Approve | Reject
 *   verified  → Undo    | Reject
 *   rejected  → Approve | Undo
 *
 * Each button saves immediately — no dropdown, no separate Save. "Undo" puts
 * the item back to pending without telling the driver; Reject asks the
 * caller to collect a reason first.
 */

interface ReviewActionsProps {
  status: ReviewStatus;
  busy?: boolean;
  /** `xs` fits under a photo tile; `sm` is the row / decision size. */
  size?: 'xs' | 'sm';
  labels?: Partial<Record<'approve' | 'reject' | 'undo', string>>;
  onApprove: () => void;
  onReject: () => void;
  onUndo: () => void;
}

const ICON = {
  approve: <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />,
  reject: <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />,
  undo: <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a5 5 0 010 10H9M3 10l4-4M3 10l4 4" />,
};

const TONE = {
  approve: 'bg-emerald-600 text-white hover:bg-emerald-700 border-emerald-600 dark:bg-emerald-500 dark:border-emerald-500 dark:hover:bg-emerald-400',
  reject: 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50 dark:bg-transparent dark:text-rose-300 dark:border-rose-500/40 dark:hover:bg-rose-500/10',
  undo: 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50 dark:bg-transparent dark:text-slate-200 dark:border-slate-600 dark:hover:bg-slate-700/50',
};

const ReviewActions: React.FC<ReviewActionsProps> = ({ status, busy = false, size = 'sm', labels, onApprove, onReject, onUndo }) => {
  const actions: Array<{ kind: 'approve' | 'reject' | 'undo'; onClick: () => void; title: string }> =
    status === 'pending'
      ? [
          { kind: 'approve', onClick: onApprove, title: 'Mark as verified' },
          { kind: 'reject', onClick: onReject, title: 'Send back with a reason' },
        ]
      : status === 'verified'
      ? [
          { kind: 'undo', onClick: onUndo, title: 'Move back to pending review' },
          { kind: 'reject', onClick: onReject, title: 'Send back with a reason' },
        ]
      : [
          { kind: 'approve', onClick: onApprove, title: 'Mark as verified' },
          { kind: 'undo', onClick: onUndo, title: 'Move back to pending review' },
        ];

  const text = { approve: 'Approve', reject: 'Reject', undo: 'Undo', ...labels };
  const sizing = size === 'xs'
    ? 'flex-1 justify-center gap-1 px-1.5 py-1 text-[10px]'
    : 'gap-1.5 px-2.5 py-1.5 text-[11px]';

  return (
    <div className={`flex items-center ${size === 'xs' ? 'gap-1' : 'gap-1.5'}`} role="group" aria-label="Review">
      {actions.map((a) => (
        <button
          key={a.kind}
          type="button"
          disabled={busy}
          onClick={a.onClick}
          title={a.title}
          className={`inline-flex items-center rounded-lg border font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${sizing} ${TONE[a.kind]}`}
        >
          <svg className={size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5'} fill="none" stroke="currentColor" strokeWidth={2.25} viewBox="0 0 24 24" aria-hidden="true">
            {ICON[a.kind]}
          </svg>
          {text[a.kind]}
        </button>
      ))}
    </div>
  );
};

export default ReviewActions;
