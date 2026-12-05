import React, { useEffect } from 'react';
import { useTranslator } from '../../../../services/i18n';
import RequiredMark from '../../../../components/common/RequiredMark';

export interface DriverReasonOption {
  key: string;
  label: string;
}

interface DriverReasonDialogProps {
  title: string;
  description: string;
  /** Extra line under the description, e.g. the order number. */
  subtitle?: string;
  options: readonly DriverReasonOption[];
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
  /** The option that must be explained in the text box. */
  textRequiredKey: string;
  text: string;
  onTextChange: (value: string) => void;
  maxLength: number;
  requiredPlaceholder: string;
  optionalPlaceholder: string;
  dismissLabel: string;
  confirmLabel: string;
  submittingLabel: string;
  submitting: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Shared shell of the driver's "pick a reason" dialogs (cancel an order, mark a
 * delivery failed): header, required chip row, text box, footer buttons.
 * A reason is always required; the `textRequiredKey` option also needs text.
 * Escape and a click on the backdrop close it (unless a request is in flight).
 */
export const DriverReasonDialog: React.FC<DriverReasonDialogProps> = ({
  title,
  description,
  subtitle,
  options,
  selectedKey,
  onSelect,
  textRequiredKey,
  text,
  onTextChange,
  maxLength,
  requiredPlaceholder,
  optionalPlaceholder,
  dismissLabel,
  confirmLabel,
  submittingLabel,
  submitting,
  onConfirm,
  onClose,
}) => {
  const { t } = useTranslator();
  const requiresText = selectedKey === textRequiredKey;
  const canSubmit = selectedKey !== null && (!requiresText || text.trim() !== '');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, submitting]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm dark:bg-black/60"
      onClick={() => (!submitting ? onClose() : null)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 dark:bg-red-500/10">
            <svg className="h-4 w-4 text-red-600 dark:text-red-300" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-gray-900 dark:text-slate-100">{title}</h3>
            {subtitle && (
              <p className="mt-0.5 text-[12px] font-semibold text-gray-700 dark:text-slate-300" data-no-sentence-case="true">
                {subtitle}
              </p>
            )}
            <p className="mt-1 text-[12px] text-gray-500 dark:text-slate-400">{description}</p>
          </div>
        </div>

        <label className="mt-4 block text-[11px] font-semibold text-gray-700 dark:text-slate-300">
          {t('driver.reason.label')}<RequiredMark />
        </label>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {options.map((opt) => {
            const isActive = opt.key === selectedKey;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelect(isActive ? null : opt.key)}
                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  isActive
                    ? 'border-[#2548AB] bg-[#2548AB]/10 text-[#2548AB]'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <textarea
          value={text}
          onChange={(e) => onTextChange(e.target.value.slice(0, maxLength))}
          rows={3}
          placeholder={requiresText ? requiredPlaceholder : optionalPlaceholder}
          className="mt-3 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-[12px] text-gray-800 placeholder:text-gray-400 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {dismissLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting || !canSubmit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-60"
          >
            {submitting ? submittingLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DriverReasonDialog;
