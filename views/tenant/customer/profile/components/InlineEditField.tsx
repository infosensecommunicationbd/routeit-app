import React from 'react';
import CountryPhoneInput from '../../../../../components/common/CountryPhoneInput';
import { useMerchantPhoneCountryIso2 } from '../../../../../utils/useMerchantCountry';
import type { EditableField } from '../types';

type Field = Exclude<EditableField, null>;

interface InlineEditFieldProps {
  field: Field;
  label: string;
  displayValue: string;
  draft: string;
  snapshot: string;
  isEditing: boolean;
  onDraftChange: (value: string) => void;
  onStartEdit: () => void;
  onDiscard: () => void;
  onSave: () => void;
}

const InlineEditField: React.FC<InlineEditFieldProps> = ({
  field,
  label,
  displayValue,
  draft,
  snapshot,
  isEditing,
  onDraftChange,
  onStartEdit,
  onDiscard,
  onSave,
}) => {
  // Opens the dial-code picker on the merchant's country rather than blank.
  const phoneCountryIso2 = useMerchantPhoneCountryIso2();
  const inputType = field === 'email' ? 'email' : 'text';
  const placeholder = field === 'name' ? 'Enter your full name' : field === 'email' ? 'name@example.com' : '';

  return (
    <div className={`rounded-xl border bg-white p-3 shadow-sm transition-all ${isEditing ? 'border-amber-200 bg-amber-50 ring-2 ring-amber-300 dark:border-amber-400/40 dark:bg-amber-500/10 dark:ring-amber-600/40' : 'border-gray-100 dark:border-slate-800 dark:bg-slate-900'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className={`text-[10px] font-black uppercase tracking-[0.16em] ${isEditing ? 'text-amber-700 dark:text-amber-200' : 'text-slate-400 dark:text-slate-500'}`}>{label}</p>
            {isEditing && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-800 dark:bg-amber-900 dark:text-amber-200">
                <span className="h-1 w-1 rounded-full bg-amber-500 dark:bg-amber-300" />
                Editing
              </span>
            )}
          </div>
          {isEditing ? (
            <div className="mt-1 flex items-center gap-1.5">
              {field === 'phone' ? (
                <div className="flex-1 min-w-0">
                  <CountryPhoneInput
                    value={draft}
                    onChange={onDraftChange}
                    defaultCountryIso2={phoneCountryIso2}
                    compact
                  />
                </div>
              ) : (
                <input
                  type={inputType}
                  autoFocus
                  value={draft}
                  onChange={(event) => onDraftChange(event.target.value)}
                  placeholder={placeholder}
                  onKeyDown={(event) => { if (event.key === 'Enter') onSave(); if (event.key === 'Escape') onDiscard(); }}
                  className="w-full rounded-lg border border-amber-200 bg-amber-50/60 px-2.5 py-1.5 text-[13px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-amber-400/60 focus:ring-4 focus:ring-amber-200/50 dark:border-amber-400/40 dark:bg-amber-500/10 dark:text-amber-50 dark:placeholder:text-amber-200/60 dark:focus:border-amber-400/70 dark:focus:ring-amber-500/30"
                />
              )}
              <button type="button" onClick={onDiscard} className="rounded-lg border border-amber-300 bg-white p-1.5 text-amber-700 transition hover:bg-amber-100 dark:border-amber-400/50 dark:bg-amber-900/40 dark:text-amber-200 dark:hover:bg-amber-900/70" aria-label={`Discard ${label.toLowerCase()} changes`}>
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
              <button type="button" onClick={onSave} className="rounded-lg p-1.5 text-white" style={{ backgroundColor: 'var(--dash-accent)' }} aria-label={`Save ${label.toLowerCase()}`}>
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
              </button>
            </div>
          ) : (
            <p className="mt-1 truncate text-[13px] font-bold text-slate-900 dark:text-slate-100">{displayValue || '-'}</p>
          )}
          {isEditing && draft !== snapshot && (
            <p className="mt-1.5 text-[10px] font-semibold text-amber-700 dark:text-amber-200">You have unsaved changes — discard or save</p>
          )}
        </div>
        {!isEditing && (
          <button type="button" onClick={onStartEdit} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#2548AB] dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-blue-300" aria-label={`Edit ${label.toLowerCase()}`}>
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
          </button>
        )}
      </div>
    </div>
  );
};

export default InlineEditField;
