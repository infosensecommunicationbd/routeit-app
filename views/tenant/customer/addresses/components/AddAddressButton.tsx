import React from 'react';

interface AddAddressButtonProps {
  onClick: () => void;
}

// Mirrors the My orders AddOrderButton verbatim so the two customer
// toolbars present an identical primary action.
export const AddAddressButton: React.FC<AddAddressButtonProps> = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
  >
    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
    Add address
  </button>
);
