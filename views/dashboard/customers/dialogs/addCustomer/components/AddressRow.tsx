import React from 'react';
import AddressInput from '../../../../../../components/common/AddressInput';
import ToggleSwitch from '../../../../../../components/common/ToggleSwitch';
import { inputClass, labelClass } from '../constants';
import type { AddressLabel, DraftAddress } from '../types';

interface AddressRowProps {
  addr: DraftAddress;
  idx: number;
  addrErr?: string;
  /** Duplicate-label message. Rendered under the Label control rather than with
   *  `addrErr` at the bottom of the row, so the error sits on the field the
   *  merchant has to change. */
  labelErr?: string;
  canRemove: boolean;
  setAddresses: React.Dispatch<React.SetStateAction<DraftAddress[]>>;
}

export const AddressRow: React.FC<AddressRowProps> = ({
  addr,
  idx,
  addrErr,
  labelErr,
  canRemove,
  setAddresses,
}) => {
  return (
    <div className="rounded-xl border border-gray-100 bg-gray-50/60 p-3 space-y-3 dark:border-slate-700 dark:bg-slate-900/40">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold text-gray-700 tracking-wide dark:text-slate-300">
          {idx === 0 ? 'Default address' : `Address ${idx + 1}`}
        </p>
        {canRemove && (
          <button
            type="button"
            onClick={() => {
              setAddresses((prev) => {
                const next = prev.filter((a) => a.key !== addr.key);
                // Make sure at least one address is default after removal.
                if (!next.some((a) => a.isDefault) && next.length > 0) {
                  next[0] = { ...next[0], isDefault: true };
                }
                return next;
              });
            }}
            className="text-[11px] font-medium text-red-500 hover:text-red-700 transition-colors flex items-center gap-1"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" /></svg>
            Remove
          </button>
        )}
      </div>

      {/* Label dropdown + custom label */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Label</label>
          <select
            value={addr.label}
            onChange={(e) => {
              const value = e.target.value as AddressLabel;
              setAddresses((prev) => prev.map((a) => a.key === addr.key ? { ...a, label: value } : a));
            }}
            className={`${inputClass} appearance-none cursor-pointer ${labelErr ? 'border-red-400' : ''}`}
          >
            <option value="Home">Home</option>
            <option value="Work">Work</option>
            <option value="Other">Other</option>
            <option value="Custom">Custom…</option>
          </select>
        </div>
        {addr.label === 'Custom' && (
          <div>
            <label className={labelClass}>Custom label</label>
            <input
              value={addr.customLabel}
              onChange={(e) => setAddresses((prev) => prev.map((a) => a.key === addr.key ? { ...a, customLabel: e.target.value } : a))}
              placeholder="e.g. Mom's place"
              className={`${inputClass} ${labelErr ? 'border-red-400' : ''}`}
            />
          </div>
        )}
      </div>
      {/* Spans the full row rather than sitting inside the label column — the
          message is a sentence, and a half-width column wraps it to three lines. */}
      {labelErr && <p className="-mt-1 text-[11px] text-red-500">{labelErr}</p>}

      {/* Shared address input — autocomplete + pin button +
          all structured fields + mini preview map. Same
          component the merchant Edit Customer / Add Driver /
          Settings forms use, so the look is identical
          everywhere. */}
      {/* No `required` — the whole address block is optional on add-customer
          (a merchant can create a customer with no address), so the field must
          not render a red asterisk. If the merchant starts filling a row, the
          modal's own validation flags a missing map address. */}
      <AddressInput
        value={addr.value}
        onChange={(v) => setAddresses((prev) => prev.map((a) => a.key === addr.key ? { ...a, value: v } : a))}
        pinType="dropoff"
      />
      {addrErr && <p className="text-[11px] text-red-500">{addrErr}</p>}

      {/* Default toggle — shared ToggleSwitch matches the
          styling of every other boolean control in the app. */}
      <label className="flex items-center justify-between gap-3 cursor-pointer select-none rounded-lg border border-gray-200 bg-white px-3 py-2 dark:border-slate-600 dark:bg-slate-800">
        <span className="text-[11px] font-medium text-gray-700 dark:text-slate-300">Set as default address</span>
        <ToggleSwitch
          checked={addr.isDefault}
          onChange={(checked) => {
            // Enforce single-default invariant locally — same
            // rule the backend enforces on create.
            setAddresses((prev) => prev.map((a) => ({
              ...a,
              isDefault: a.key === addr.key
                ? checked
                : checked ? false : a.isDefault,
            })));
          }}
        />
      </label>
    </div>
  );
};
