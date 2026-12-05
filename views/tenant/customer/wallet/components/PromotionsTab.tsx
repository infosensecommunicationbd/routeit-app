import React from 'react';

interface PromotionsTabProps {
  onRedeem: () => void;
}

const PromotionsTab: React.FC<PromotionsTabProps> = ({ onRedeem }) => (
  <div className="p-5">
    <div className="mb-4 flex items-center justify-between">
      <p className="text-[12px] text-gray-500">Redeem promo codes to credit your wallet.</p>
      <button
        type="button"
        onClick={onRedeem}
        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition hover:bg-amber-600"
      >
        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
        Redeem promo code
      </button>
    </div>

    <div className="rounded-xl border border-dashed border-amber-200 bg-amber-50/40 px-6 py-10 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white text-amber-600 shadow-sm">
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>
      </div>
      <p className="mt-3 text-[13px] font-medium text-gray-700">Got a promo code?</p>
      <p className="mt-1 text-[11px] text-gray-500">Redeem it to credit your wallet instantly.</p>
    </div>
  </div>
);

export default PromotionsTab;
