import React from 'react';
import SpinnerIcon from '../../../../components/common/SpinnerIcon';

interface PageHeaderProps {
  displayName: string;
  driverId: number;
  isSaving: boolean;
  isFormDirty: boolean;
  /** Account-level verification — shown as a state here; the decision itself
   *  is made on the detail page's Verification tab. */
  isVerified: boolean;
  isSuspended: boolean;
  isFlagged?: boolean;
  flagReason?: string | null;
  verifyActionBusy: null | 'suspend';
  verifyActionMsg: string | null;
  saveSuccessMsg?: string | null;
  onBackToList: () => void;
  onBackToDetail: () => void;
  onCancel: () => void;
  onSave: () => void;
  /** Jump to the Verification tab, where verify / withdraw live. */
  onReviewVerification: () => void;
  onToggleSuspend: () => void;
}

const PageHeader: React.FC<PageHeaderProps> = ({
  displayName,
  isSaving,
  isFormDirty,
  isVerified,
  isSuspended,
  isFlagged,
  flagReason,
  verifyActionBusy,
  verifyActionMsg,
  saveSuccessMsg,
  onBackToList,
  onBackToDetail,
  onCancel,
  onSave,
  onReviewVerification,
  onToggleSuspend,
}) => (
  <div className="flex items-center justify-between mb-3">
    <nav className="flex items-center gap-1.5 text-[12px] text-gray-500">
      <button onClick={onBackToList} className="hover:text-[#2548AB] transition-colors">Drivers</button>
      <Chevron />
      <button onClick={onBackToDetail} className="hover:text-[#2548AB] transition-colors">{displayName}</button>
      <Chevron />
      <span className="font-semibold text-gray-900">Edit</span>
      {isSuspended && (
        <span className="ml-1 inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-200">Blocked</span>
      )}
      {isFlagged && (
        <span title={flagReason ?? undefined} className="ml-1 inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-200">Flagged</span>
      )}
    </nav>
    <div className="flex items-center gap-2 flex-wrap">
      <button
        type="button"
        onClick={onReviewVerification}
        title="Open the Verification tab"
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors ${
          isVerified
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25'
            : 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25'
        }`}
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d={isVerified ? 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' : 'M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z'} />
        </svg>
        {isVerified ? 'Verified' : 'Not verified'}
        <svg className="w-3 h-3 opacity-70" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
      </button>
      <SuspendButton isSuspended={isSuspended} busy={verifyActionBusy} onClick={onToggleSuspend} />
      {verifyActionMsg && (
        <span className="text-[11px] text-gray-500 px-2 dark:text-slate-400">{verifyActionMsg}</span>
      )}
      {saveSuccessMsg && (
        <span className="inline-flex items-center gap-1 px-2 text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
          {saveSuccessMsg}
        </span>
      )}
      <button
        onClick={onCancel}
        disabled={isSaving}
        className="px-3 py-1.5 text-[12px] font-medium text-gray-700 border border-gray-200 bg-white rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
      >
        Cancel
      </button>
      <button
        onClick={onSave}
        disabled={isSaving || !isFormDirty}
        title={!isFormDirty ? 'No changes to save' : undefined}
        className="px-4 py-1.5 text-[12px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f] transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {isSaving ? (
          <>
            <SpinnerIcon className="w-3.5 h-3.5" /> Saving…
          </>
        ) : (
          <>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
            Save changes
          </>
        )}
      </button>
    </div>
  </div>
);

const Chevron: React.FC = () => (
  <svg className="w-3 h-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
  </svg>
);

const SuspendButton: React.FC<{ isSuspended: boolean; busy: null | 'suspend'; onClick: () => void }> = ({ isSuspended, busy, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={busy !== null}
    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium border rounded-lg transition-colors disabled:opacity-60 ${
      isSuspended
        ? 'text-blue-700 border-blue-200 bg-blue-50 hover:bg-blue-100 dark:border-blue-400/40 dark:bg-blue-500/15 dark:text-blue-200 dark:hover:bg-blue-500/25'
        : 'text-rose-700 border-rose-200 bg-rose-50 hover:bg-rose-100 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25'
    }`}
  >
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d={isSuspended
        ? 'M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z'
        : 'M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z'} />
    </svg>
    {busy === 'suspend' ? (isSuspended ? 'Unblocking…' : 'Blocking…') : (isSuspended ? 'Unblock' : 'Block')}
  </button>
);

export default PageHeader;
