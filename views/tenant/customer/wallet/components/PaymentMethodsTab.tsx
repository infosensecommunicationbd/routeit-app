import React from 'react';
import type { SavedPaymentMethod } from '../../../../../services/wallet';

interface PaymentMethodsTabProps {
  paymentMethods: SavedPaymentMethod[];
  onAdd: () => void;
  onSetDefault: (id: number | string) => void;
  onRemove: (id: number | string) => void;
}

const PaymentMethodsTab: React.FC<PaymentMethodsTabProps> = ({
  paymentMethods,
  onAdd,
  onSetDefault,
  onRemove,
}) => (
  <div className="p-5">
    <div className="mb-4 flex items-center justify-between">
      <p className="text-[12px] text-gray-500">
        {paymentMethods.length} saved {paymentMethods.length === 1 ? 'method' : 'methods'}
      </p>
      <button
        type="button"
        onClick={onAdd}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f]"
      >
        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
        Add payment method
      </button>
    </div>

    {paymentMethods.length === 0 ? (
      <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/60 px-6 py-12 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white text-gray-400 shadow-sm">
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
        </div>
        <p className="mt-3 text-[13px] font-medium text-gray-700">No payment methods yet</p>
        <p className="mt-1 text-[11px] text-gray-400">Add a card to top up your wallet.</p>
      </div>
    ) : (
      <div className="grid gap-2.5 sm:grid-cols-2">
        {paymentMethods.map((m) => (
          <div
            key={m.id}
            className={`rounded-xl border bg-white p-4 shadow-sm transition-all hover:shadow-md ${
              m.is_default ? 'border-[#2548AB]/30 ring-1 ring-[#2548AB]/10' : 'border-gray-200'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-gray-900">
                    {m.brand} •• {m.last4}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {m.exp_month && m.exp_year
                      ? `Expires ${String(m.exp_month).padStart(2, '0')}/${String(m.exp_year).slice(-2)}`
                      : 'Card'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-gray-400">{m.holder_name}</p>
                </div>
              </div>
              {m.is_default && (
                <span className="rounded-full bg-[#2548AB]/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#2548AB]">
                  Default
                </span>
              )}
            </div>
            <div className="mt-4 flex gap-2">
              {!m.is_default && (
                <button
                  type="button"
                  onClick={() => onSetDefault(m.id)}
                  className="flex-1 rounded-lg border border-gray-200 px-3 py-1.5 text-[11px] font-semibold text-gray-700 transition hover:border-gray-300 hover:bg-gray-50"
                >
                  Set default
                </button>
              )}
              <button
                type="button"
                onClick={() => onRemove(m.id)}
                className="flex-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-red-600 transition hover:bg-red-50"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

export default PaymentMethodsTab;
