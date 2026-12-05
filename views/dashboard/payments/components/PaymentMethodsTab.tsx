import React from 'react';
import {
  IconPlus,
  IconCreditCard,
  IconShield,
} from '../constants';

export interface PaymentMethod {
  id: string;
  type: 'card';
  brand: string;
  last4: string;
  expiry?: string;
  isDefault: boolean;
}

interface PaymentMethodsTabProps {
  paymentMethods: PaymentMethod[];
  showRemoveConfirm: string | null;
  onSetDefault: (id: string) => void;
  onRemoveMethod: (id: string) => void;
  onAddMethod: () => void;
}

export const PaymentMethodsTab: React.FC<PaymentMethodsTabProps> = ({
  paymentMethods,
  showRemoveConfirm,
  onSetDefault,
  onRemoveMethod,
  onAddMethod,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-[13px] font-semibold text-gray-900">Payment methods</h3>
          <p className="text-[12px] text-gray-500 mt-0.5">Manage your payment methods for billing</p>
        </div>
        <button
          onClick={onAddMethod}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#2548AB] text-white rounded-xl hover:bg-[#1e3d8f] transition-all text-[12px] font-medium shadow-sm"
        >
          <IconPlus className="w-4 h-4" />
          Add payment method
        </button>
      </div>

      {paymentMethods.length === 0 && (
        <div className="rounded-xl border-2 border-dashed border-gray-200 bg-gray-50/50 p-12 text-center">
          <IconCreditCard className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-[13px] font-semibold text-gray-900">No payment methods</p>
          <p className="text-[12px] text-gray-500 mt-1">Add a credit card to get started.</p>
          <button onClick={onAddMethod} className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#2548AB] text-white rounded-xl hover:bg-[#1e3d8f] transition-all text-[12px] font-medium shadow-sm">
            <IconPlus className="w-4 h-4" />
            Add payment method
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {paymentMethods.map(card => (
          <div key={card.id} className="rounded-2xl overflow-hidden shadow-lg">
            <div className="relative bg-linear-to-br from-[#1a2a6c] via-[#2548AB] to-[#4b7bec] p-6 text-white min-h-[200px] flex flex-col justify-between">
              <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-white/5" />
              <div className="absolute -right-4 top-12 w-24 h-24 rounded-full bg-white/5" />

              <div className="flex items-start justify-between relative z-10">
                <div>
                  <p className="text-xs text-blue-200 tracking-widest font-medium mb-1">Credit card</p>
                  <p className="text-[12px] font-medium text-blue-100">{card.brand}</p>
                </div>
                {card.isDefault && (
                  <span className="text-xs font-semibold bg-emerald-400/20 text-emerald-300 px-2.5 py-0.5 rounded-full ring-1 ring-emerald-400/30">
                    Default
                  </span>
                )}
              </div>

              <div className="relative z-10">
                <div className="flex items-center gap-3 mb-4">
                  {[...Array(3)].map((_, g) => (
                    <div key={g} className="flex gap-1.5">
                      {[...Array(4)].map((_, i) => (
                        <span key={i} className="w-2 h-2 rounded-full bg-white/50" />
                      ))}
                    </div>
                  ))}
                  <span className="text-lg font-semibold tracking-wider">{card.last4}</span>
                </div>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[11px] text-blue-300 tracking-wider">Expires</p>
                    <p className="text-[12px] font-semibold">{card.expiry}</p>
                  </div>
                  <div className="flex gap-0.5">
                    <div className="w-7 h-7 rounded-full bg-red-500/80" />
                    <div className="w-7 h-7 rounded-full bg-yellow-400/80 -ml-3" />
                  </div>
                </div>
              </div>
            </div>
            <div className="bg-white border border-gray-200 border-t-0 rounded-b-2xl px-5 py-3 flex items-center justify-between">
              {card.isDefault ? (
                <div className="flex items-center gap-2">
                  <IconShield className="w-4 h-4 text-emerald-500" />
                  <span className="text-xs text-gray-500">Verified & secure</span>
                </div>
              ) : (
                <button onClick={() => onSetDefault(card.id)} className="text-xs text-white bg-[#2548AB] hover:bg-[#1e3d8f] font-semibold transition-all px-4 py-1.5 rounded-lg shadow-sm">Set as default</button>
              )}
              <button onClick={() => onRemoveMethod(card.id)} className={`text-xs font-medium transition-colors ${showRemoveConfirm === card.id ? 'text-white bg-red-500 hover:bg-red-600 px-3 py-1 rounded-lg' : 'text-red-500 hover:text-red-600'}`}>
                {showRemoveConfirm === card.id ? 'Confirm remove?' : 'Remove'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Security notice */}
      <div className="flex items-start gap-3 bg-blue-50 border border-blue-100 rounded-xl p-4">
        <IconShield className="w-5 h-5 text-[#2548AB] flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-[12px] font-medium text-gray-900">Your payment data is secure</p>
          <p className="text-[11px] text-gray-500 mt-0.5"><span>All payment information is encrypted with </span><span data-no-sentence-case="true">256-bit SSL</span><span> and stored securely.</span> <span>We never store your full card number.</span></p>
        </div>
      </div>
    </div>
  );
};
