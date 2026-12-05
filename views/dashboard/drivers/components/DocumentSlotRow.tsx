import React from 'react';
import type { DriverDocumentRecord } from '../../../../services/drivers';
import ReviewStatusPill, { type ReviewSlotStatus } from './ReviewStatusPill';
import { documentFileName, formatBytes, formatDocumentDate } from './documentSlots';

/*
 * One compliance-document row: label, status pill, file facts and the
 * reviewer's note when rejected. The right-hand `actions` slot is what
 * differs between surfaces — the Verification tab puts review controls there,
 * the Edit driver page only View / Upload. Keeping the chrome here means the
 * two rows can't drift apart.
 */

interface DocumentSlotRowProps {
  label: string;
  record?: DriverDocumentRecord;
  actions?: React.ReactNode;
  /** Optional strip under the facts (e.g. an inline form). */
  footer?: React.ReactNode;
}

const DocumentSlotRow: React.FC<DocumentSlotRowProps> = ({ label, record, actions, footer }) => {
  const status: ReviewSlotStatus = record ? record.status : 'not_uploaded';
  const fileName = documentFileName(record);
  const expired = !!record?.expires_at && new Date(record.expires_at).getTime() < Date.now();

  return (
    <div
      className={`rounded-xl border transition-colors ${
        status === 'pending'
          ? 'border-amber-200 bg-amber-50/30 dark:border-amber-500/30 dark:bg-amber-500/5'
          : status === 'rejected'
          ? 'border-rose-200 bg-rose-50/30 dark:border-rose-500/30 dark:bg-rose-500/5'
          : 'border-gray-100 bg-gray-50/60 dark:border-slate-700 dark:bg-slate-800/40'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[13px] font-semibold text-gray-900 dark:text-slate-100">{label}</p>
            <ReviewStatusPill status={status} />
          </div>
          {record ? (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-gray-500 dark:text-slate-400">
              {fileName && <span className="max-w-[16rem] truncate">{fileName}</span>}
              <span>{formatBytes(record.size_bytes)}</span>
              {record.created_at && <span>• Uploaded {formatDocumentDate(record.created_at)}</span>}
              {record.reviewed_at && <span>• Reviewed {formatDocumentDate(record.reviewed_at)}</span>}
              {record.expires_at && (
                <span className={expired ? 'font-semibold text-rose-600 dark:text-rose-300' : ''}>
                  • {expired ? 'Expired' : 'Expires'} {formatDocumentDate(record.expires_at)}
                </span>
              )}
            </div>
          ) : (
            <p className="mt-1 text-[11px] text-gray-400 dark:text-slate-500">Nothing uploaded yet.</p>
          )}
          {status === 'rejected' && record?.review_notes && (
            <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
              <p className="font-semibold">Reason sent to the driver</p>
              <p>{record.review_notes}</p>
            </div>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {footer}
    </div>
  );
};

export default DocumentSlotRow;
