import React from 'react';
import AddressInput from '../../../../../components/common/AddressInput';
import { inputClass, labelClass } from '../constants';
import type { AddressDraft, AddressLabel } from '../types';

interface AddressRowProps {
  addr: AddressDraft;
  idx: number;
  isSaving: boolean;
  isDeleting: boolean;
  updateAddress: (key: string, patch: Partial<AddressDraft>) => void;
  /**
   * Still accepted for call-site compatibility (AddressesCard passes it) but no
   * longer used here — the single "Set default" button + "Default" badge above
   * is the one and only default control on this row.
   */
  setAddresses: React.Dispatch<React.SetStateAction<AddressDraft[]>>;
  onSetDefault: (draft: AddressDraft) => void;
  onDelete: (draft: AddressDraft) => void;
  onSave: (draft: AddressDraft) => void;
}

const AddressRow: React.FC<AddressRowProps> = ({
  addr,
  idx,
  isSaving,
  isDeleting,
  updateAddress,
  onSetDefault,
  onDelete,
  onSave,
}) => (
  <div key={addr.key} className="rounded-xl border border-gray-100 bg-gray-50/40 dark:border-slate-700 dark:bg-slate-800/50 p-4 space-y-3">
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className="text-[12px] font-semibold text-gray-700">{addr.id ? `Address ${idx + 1}` : `New address`}</span>
        {addr.isDefault && (
          <span className="text-[10px] font-semibold text-[#2548AB] bg-blue-50 px-1.5 py-0.5 rounded-full border border-blue-200">
            Default
          </span>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        {!addr.isDefault && (
          <button
            onClick={() => onSetDefault(addr)}
            className="px-2 py-1 text-[10px] font-medium text-emerald-700 border border-emerald-200 bg-emerald-50 rounded hover:bg-emerald-100"
          >
            Set default
          </button>
        )}
        <button
          onClick={() => onDelete(addr)}
          disabled={isDeleting}
          className="px-2 py-1 text-[10px] font-medium text-red-600 border border-red-200 bg-red-50 rounded hover:bg-red-100 disabled:opacity-50"
        >
          {isDeleting ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </div>

    {/* Label dropdown + custom label */}
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className={labelClass}>Label</label>
        <select
          value={addr.label}
          onChange={(e) => updateAddress(addr.key, { label: e.target.value as AddressLabel })}
          className={inputClass}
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
            onChange={(e) => updateAddress(addr.key, { customLabel: e.target.value })}
            placeholder="e.g. Mom's place"
            className={inputClass}
          />
        </div>
      )}
    </div>

    {/* Shared address input — autocomplete + pin button +
        all structured fields + mini preview. Same
        component used by Add Customer / Add Driver /
        Settings, so the look is identical everywhere. */}
    <AddressInput
      required
      value={addr.value}
      onChange={(v) => updateAddress(addr.key, { value: v })}
      pinType="dropoff"
    />

    {/* Contact + billing — the same fields the customer edits on their own
        "My addresses" page (the backend already stored/returned them; the
        merchant form just never exposed them). */}
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className={labelClass}>Contact phone</label>
        <input
          type="tel"
          value={addr.phone}
          onChange={(e) => updateAddress(addr.key, { phone: e.target.value })}
          placeholder="Optional"
          className={inputClass}
        />
      </div>
      <div>
        <label className={labelClass}>Contact email</label>
        <input
          type="email"
          value={addr.email}
          onChange={(e) => updateAddress(addr.key, { email: e.target.value })}
          placeholder="Optional"
          className={inputClass}
        />
      </div>
    </div>
    <label className="flex items-center gap-2 text-[12px] text-gray-700 dark:text-slate-300">
      <input
        type="checkbox"
        checked={addr.isBilling}
        onChange={(e) => updateAddress(addr.key, { isBilling: e.target.checked })}
        className="h-3.5 w-3.5 rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/30"
      />
      Billing address
    </label>

    <div className="flex items-center justify-end pt-1">
      <button
        onClick={() => onSave(addr)}
        disabled={isSaving || !addr.value.street.trim() || (addr.label === 'Custom' && !addr.customLabel.trim()) || !addr.dirty}
        className="px-3 py-1.5 text-[11px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f] disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isSaving ? 'Saving…' : (addr.id == null ? 'Save address' : 'Update address')}
      </button>
    </div>
  </div>
);

export default AddressRow;
