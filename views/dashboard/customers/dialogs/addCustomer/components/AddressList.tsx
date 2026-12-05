import React from 'react';
import { AddressRow } from './AddressRow';
import { newAddress } from '../helpers';
import type { DraftAddress } from '../types';

interface AddressListProps {
  addresses: DraftAddress[];
  setAddresses: React.Dispatch<React.SetStateAction<DraftAddress[]>>;
  errors: { addresses?: Record<string, string>; addressLabels?: Record<string, string> };
}

export const AddressList: React.FC<AddressListProps> = ({ addresses, setAddresses, errors }) => {
  return (
    <div className="space-y-3">
      {addresses.map((addr, idx) => {
        const addrErr = errors.addresses?.[addr.key];
        return (
          <AddressRow
            key={addr.key}
            addr={addr}
            idx={idx}
            addrErr={addrErr}
            labelErr={errors.addressLabels?.[addr.key]}
            canRemove={addresses.length > 1}
            setAddresses={setAddresses}
          />
        );
      })}

      <button
        type="button"
        onClick={() => setAddresses((prev) => [...prev, newAddress(false)])}
        className="text-[12px] font-medium text-[#2548AB] hover:text-[#1e3d8f] transition-colors flex items-center gap-1.5"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
        Add another address
      </button>
    </div>
  );
};
