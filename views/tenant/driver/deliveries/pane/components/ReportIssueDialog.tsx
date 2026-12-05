import React, { useState } from 'react';
import type { Delivery } from '../../../../../../data/mockDashboardData';
import { useTranslator } from '../../../../../../services/i18n';
import { createTenantTicket } from '../../../../../../services/support';
import { REPORT_ISSUE_OPTIONS } from '../constants';
import type { ReportIssueType } from '../types';

interface ReportIssueDialogProps {
  delivery: Delivery;
  onClose: () => void;
  onReported: () => void;
}

const ReportIssueDialog: React.FC<ReportIssueDialogProps> = ({ delivery, onClose, onReported }) => {
  const { t } = useTranslator();
  const [issueType, setIssueType] = useState<ReportIssueType>('wrong_address');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const orderNumber = delivery.orderId.startsWith('#') ? delivery.orderId : `#${delivery.orderId}`;

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    const label = REPORT_ISSUE_OPTIONS.find((o) => o.value === issueType)?.label ?? 'Other';
    const trimmedNotes = notes.trim();
    const message = trimmedNotes
      ? `Issue type: ${label}\n\n${trimmedNotes}`
      : `Issue type: ${label}`;
    try {
      await createTenantTicket({
        subject: `Delivery issue · ${orderNumber}`,
        message,
        category: 'delivery',
        order_ref: delivery.orderId,
      });
      onReported();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('driver.report.failed'));
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-800 w-full max-w-md mx-4 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg ring-4 bg-rose-500 ring-rose-500/20">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
          </div>
          <div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">{t('driver.report.title')}</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">{t('driver.home.orderNumber', { number: orderNumber })}</p>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-semibold text-gray-800 dark:text-gray-200 mb-1.5 tracking-wide">
              {t('driver.report.issueType')}
            </label>
            <select
              value={issueType}
              onChange={(e) => setIssueType(e.target.value as ReportIssueType)}
              className="w-full px-3.5 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-[12px] text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all"
            >
              {REPORT_ISSUE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{t(`driver.report.type.${opt.value}`)}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-gray-800 dark:text-gray-200 mb-1.5 tracking-wide">
              {t('driver.delivery.notes')} <span className="font-normal text-gray-400">{t('common.optional')}</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, 500))}
              rows={4}
              maxLength={500}
              placeholder={t('driver.report.notesHint')}
              className="w-full px-3.5 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-[12px] text-gray-900 dark:text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white dark:focus:bg-gray-900 transition-all resize-none"
            />
            <p className="mt-1 text-[10px] text-gray-400 text-right tabular-nums">{notes.length} / 500</p>
          </div>

          {error && (
            <div className="rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 px-3 py-2">
              <p className="text-[12px] font-medium text-rose-700 dark:text-rose-300">{error}</p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 mt-5">
          <button
            onClick={onClose}
            disabled={submitting}
            className="flex-1 px-4 py-2 text-[12px] font-medium text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors disabled:opacity-60"
          >
            {t('common.cancel')}
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex-1 px-4 py-2 text-[12px] font-medium bg-[#2548AB] text-white rounded-lg hover:bg-[#1e3a8a] transition-colors shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? t('driver.report.reporting') : t('common.submit')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReportIssueDialog;
