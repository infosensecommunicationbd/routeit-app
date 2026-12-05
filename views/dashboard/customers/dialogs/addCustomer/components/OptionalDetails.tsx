import React from 'react';
import TagSelector from '../../../../../../components/common/TagSelector';
import { inputClass, labelClass, initialForm } from '../constants';

type FormState = typeof initialForm;

interface OptionalDetailsProps {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  showOptionalDetails: boolean;
  setShowOptionalDetails: React.Dispatch<React.SetStateAction<boolean>>;
  /** Promotional emails need a destination — the toggle is locked off until
   *  an email address is entered. */
  hasEmail: boolean;
}

export const OptionalDetails: React.FC<OptionalDetailsProps> = ({
  form,
  setForm,
  showOptionalDetails,
  setShowOptionalDetails,
  hasEmail,
}) => {
  return (
    /* Optional profile details — collapsed by default. Stays
       out of the way for the common "name + phone" add flow,
       but easy to expand when the merchant wants to capture
       a birthday, tag the customer, leave an internal note, or
       opt them into marketing. None of the fields are
       required; none have a red asterisk. */
    <div className="rounded-xl border border-gray-100 bg-gray-50/50 dark:border-slate-700 dark:bg-slate-900/40">
      <button
        type="button"
        onClick={() => setShowOptionalDetails((v) => !v)}
        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left"
        aria-expanded={showOptionalDetails}
      >
        <div className="flex items-center gap-2">
          <svg className="w-3.5 h-3.5 text-gray-400 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
          </svg>
          <span className="text-[11px] font-semibold text-gray-700 uppercase tracking-wide dark:text-slate-300">Optional details</span>
          <span className="text-[10px] text-gray-400 normal-case font-normal dark:text-slate-500">Birthday and tags</span>
        </div>
        <svg
          className={`w-3 h-3 text-gray-400 transition-transform dark:text-slate-500 ${showOptionalDetails ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {showOptionalDetails && (
        <div className="border-t border-gray-100 p-3 space-y-3 dark:border-slate-700">
          {/* Date of birth — native date input; the server enforces before:today. */}
          <div>
            <label className={labelClass}>Date of birth</label>
            <input
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => setForm((prev) => ({ ...prev, dateOfBirth: e.target.value }))}
              max={new Date().toISOString().slice(0, 10)}
              className={inputClass}
            />
            <p className="mt-1 text-[10px] text-gray-400 normal-case dark:text-slate-500">For birthday offers - leave blank if not shared.</p>
          </div>

          {/* Tags — the same chip picker as the Add-order wizard (shared
              TagSelector). Stored as a comma string (tagsRaw) so the submit
              path is unchanged. These prefill a new order for this customer. */}
          <div>
            <label className={labelClass}>Tags</label>
            <TagSelector
              selected={form.tagsRaw.split(',').map((t) => t.trim()).filter(Boolean)}
              onChange={(next) => setForm((prev) => ({ ...prev, tagsRaw: next.join(', ') }))}
              inputClass={inputClass}
            />
            <p className="mt-1 text-[10px] text-gray-400 normal-case dark:text-slate-500">Prefilled into a new order you create for this customer.</p>
          </div>

        </div>
      )}
    </div>
  );
};
