import React from 'react';
import type { AddressInputValue } from '../../../../../components/common/AddressInput';
import ToggleSwitch from '../../../../../components/common/ToggleSwitch';
import type { SavedAddress } from '../types';

interface AddressSummaryPanelProps {
  isAddMode: boolean;
  formAddress: AddressInputValue;
  selectedLocal: SavedAddress | null;
  /** Draft state for the toggles. Both the "Set as default" and
   *  "Use as billing" toggles live on the left panel and write to
   *  form state — the parent persists them on save. The legacy
   *  onSetDefault prop is kept so the list-view "Set default" row
   *  action can still flip a saved record directly when the panel
   *  isn't mounted in edit mode. */
  formSetDefault: boolean;
  setFormSetDefault: (v: boolean) => void;
  formUseBilling: boolean;
  setFormUseBilling: (v: boolean) => void;
  onDelete: (id: number) => void;
  /** View mode → the preference toggles are read-only (they only persist
   *  on Save, which view mode has no button for). */
  readOnly?: boolean;
}

export const AddressSummaryPanel: React.FC<AddressSummaryPanelProps> = ({
  isAddMode,
  formAddress,
  selectedLocal,
  formSetDefault,
  setFormSetDefault,
  formUseBilling,
  setFormUseBilling,
  onDelete,
  readOnly = false,
}) => {
  return (
    <div className="w-full space-y-5 overflow-x-hidden border-b border-gray-100 p-5 xl:border-b-0 xl:border-r dark:border-slate-800">
      {/* Summary card */}
      <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Address summary</p>
        {isAddMode && !formAddress.street.trim() ? (
          <p className="text-[12px] italic text-gray-400 dark:text-slate-500">
            Fill in the form on the right to preview your address here.
          </p>
        ) : (
          <div className="space-y-1 text-[12px]">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-slate-500">Line 1</p>
              <p className="font-semibold text-gray-900 dark:text-slate-100">{formAddress.street || '-'}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-slate-500">City</p>
                <p className="font-medium text-gray-800 dark:text-slate-200">{formAddress.city || '-'}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-slate-500">State</p>
                <p className="font-medium text-gray-800 dark:text-slate-200">{formAddress.state || '-'}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-slate-500">Postal</p>
                <p className="font-medium text-gray-800 dark:text-slate-200">{formAddress.postalCode || '-'}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-slate-500">Country</p>
                <p className="font-medium text-gray-800 dark:text-slate-200">{formAddress.country || '-'}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Address-level toggles — Default + Billing live together on
          the left so all the persistence-affecting switches are in one
          place. Both render in add + edit modes, both write to form
          state, and the parent flushes them on save. */}
      <div>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Preferences</p>
        <div className="space-y-2">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900">
            <div>
              <p className="text-[12px] font-semibold text-gray-800 dark:text-slate-200">Set as default address</p>
              <p className="text-[10px] text-gray-500 dark:text-slate-400">
                {formSetDefault
                  ? 'This address will be your default for new orders.'
                  : 'Make this your default for new orders.'}
              </p>
            </div>
            <ToggleSwitch checked={formSetDefault} onChange={setFormSetDefault} disabled={readOnly} />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900">
            <div>
              <p className="text-[12px] font-semibold text-gray-800 dark:text-slate-200">Use as billing address</p>
              <p className="text-[10px] text-gray-500 dark:text-slate-400">
                Charge cards and receipts will use this address.
              </p>
            </div>
            <ToggleSwitch checked={formUseBilling} onChange={setFormUseBilling} disabled={readOnly} />
          </label>
        </div>
      </div>

      {/* Delete (only for saved, non-default records) */}
      {!isAddMode && selectedLocal && !selectedLocal.isDefault && (
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Danger zone</p>
          <button
            onClick={() => onDelete(selectedLocal.id)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 py-2.5 text-[12px] font-semibold text-red-600 transition-colors hover:bg-red-50 dark:border-red-900/50 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/20"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            Delete address
          </button>
        </div>
      )}
    </div>
  );
};
