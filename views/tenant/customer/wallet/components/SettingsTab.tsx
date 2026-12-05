import React from 'react';
import type { SavedPaymentMethod } from '../../../../../services/wallet';

interface SettingsTabProps {
  paymentMethods: SavedPaymentMethod[];
  onAdd: () => void;
  onSetDefault: (id: number | string) => void;
}

const SettingsTab: React.FC<SettingsTabProps> = ({ paymentMethods, onAdd, onSetDefault }) => (
  <div className="space-y-4 p-5">
    {/* Default method */}
    <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-gray-500">Default payment method</p>
          <p className="mt-1 text-[11px] text-gray-400">
            Used at checkout when you don't pay from your wallet balance.
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2548AB]/20 bg-[#2548AB]/5 px-3 py-1.5 text-[11px] font-semibold text-[#2548AB] transition hover:bg-[#2548AB]/10"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Add payment method
        </button>
      </div>
      <div className="mt-3 space-y-2">
        {paymentMethods.length === 0 && (
          <button
            type="button"
            onClick={onAdd}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 bg-gray-50/60 px-3 py-3 text-[12px] font-semibold text-gray-500 transition hover:border-[#2548AB]/30 hover:bg-[#2548AB]/5 hover:text-[#2548AB]"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            Add your first payment method
          </button>
        )}
        {paymentMethods.map((m) => {
          const isActive = m.is_default;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSetDefault(m.id)}
              className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-all ${
                isActive ? 'border-[#2548AB]/40 bg-[#2548AB]/5' : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                  isActive ? 'border-[#2548AB] bg-[#2548AB]' : 'border-gray-300'
                }`}
              >
                {isActive && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
              </span>
              <span className="text-[12px] font-semibold text-gray-900">
                {m.brand} •• {m.last4}
              </span>
              <span className="text-[11px] text-gray-500">
                {m.exp_month && m.exp_year
                  ? `Expires ${String(m.exp_month).padStart(2, '0')}/${String(m.exp_year).slice(-2)}`
                  : 'Card'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  </div>
);

export default SettingsTab;
