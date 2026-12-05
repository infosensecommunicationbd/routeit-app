import React from 'react';
import type { ApiCustomerAddress } from '../../../../../services/customers';
import { newAddressDraft } from '../helpers';
import type { AddressDraft } from '../types';
import AddressRow from './AddressRow';

interface AddressesCardProps {
  addresses: AddressDraft[];
  setAddresses: React.Dispatch<React.SetStateAction<AddressDraft[]>>;
  savingAddressKey: string | null;
  deletingAddressId: number | null;
  updateAddress: (key: string, patch: Partial<AddressDraft>) => void;
  onSetDefault: (draft: AddressDraft) => void;
  onDelete: (draft: AddressDraft) => void;
  onSave: (draft: AddressDraft) => void;
  /** Soft-deleted addresses — the same trash the customer's own Addresses
   *  page lists. Deleting here moves a row into this section (restorable)
   *  rather than making it silently vanish. */
  trashedAddresses: ApiCustomerAddress[];
  restoringAddressId: number | null;
  onRestore: (addressId: number) => void;
}

const AddressesCard: React.FC<AddressesCardProps> = ({
  addresses,
  setAddresses,
  savingAddressKey,
  deletingAddressId,
  updateAddress,
  onSetDefault,
  onDelete,
  onSave,
  trashedAddresses,
  restoringAddressId,
  onRestore,
}) => (
  <div className="lg:col-span-2">
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h2 className="text-[13px] font-semibold text-gray-900">Addresses</h2>
          <p className="text-[11px] text-gray-500 mt-0.5">Where this customer wants deliveries to land.</p>
        </div>
        <button
          onClick={() => setAddresses((prev) => [...prev, newAddressDraft(prev.length === 0)])}
          className="px-3 py-1.5 text-[12px] font-medium text-[#2548AB] border border-[#2548AB]/30 rounded-lg hover:bg-[#2548AB]/5 flex items-center gap-1.5"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Add address
        </button>
      </div>

      <div className="p-5 space-y-4">
        {addresses.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/60 dark:border-slate-700 dark:bg-slate-800/40 p-8 text-center">
            <svg className="w-10 h-10 text-gray-300 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            <p className="text-[12px] text-gray-500 font-medium">No addresses saved</p>
            <p className="text-[11px] text-gray-400 mt-0.5">Click “Add address” to create one.</p>
          </div>
        )}

        {addresses.map((addr, idx) => {
          const isSaving = savingAddressKey === addr.key;
          const isDeleting = addr.id != null && deletingAddressId === addr.id;
          return (
            <AddressRow
              key={addr.key}
              addr={addr}
              idx={idx}
              isSaving={isSaving}
              isDeleting={isDeleting}
              updateAddress={updateAddress}
              setAddresses={setAddresses}
              onSetDefault={onSetDefault}
              onDelete={onDelete}
              onSave={onSave}
            />
          );
        })}

        {/* Trash — mirrors the customer's own Addresses trash view. A
            merchant delete lands here (restorable) and a customer-trashed
            address shows up here too, so neither side ever loses a row
            without a way back. */}
        {trashedAddresses.length > 0 && (
          <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/60 dark:border-slate-700 dark:bg-slate-800/40 p-4">
            <p className="text-[11px] font-semibold text-gray-500 mb-2.5">
              Trash ({trashedAddresses.length})
            </p>
            <div className="space-y-2">
              {trashedAddresses.map((addr) => (
                <div key={addr.id} className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 bg-white dark:border-slate-700 dark:bg-slate-900 px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-gray-700 dark:text-slate-200 truncate">{addr.label}</p>
                    <p className="text-[11px] text-gray-400 truncate">
                      {[addr.street, addr.city, addr.postal_code].filter(Boolean).join(', ')}
                    </p>
                  </div>
                  <button
                    onClick={() => onRestore(addr.id)}
                    disabled={restoringAddressId === addr.id}
                    className="shrink-0 px-2 py-1 text-[10px] font-medium text-emerald-700 border border-emerald-200 bg-emerald-50 rounded hover:bg-emerald-100 disabled:opacity-50"
                  >
                    {restoringAddressId === addr.id ? 'Restoring…' : 'Restore'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  </div>
);

export default AddressesCard;
