import React from 'react';
import RequiredMark from '../../../../components/common/RequiredMark';
import {
  IconCreditCard,
  IconClose,
  IconShield,
} from '../constants';

interface NewCard {
  number: string;
  name: string;
  expiry: string;
  cvv: string;
}

interface AddPaymentMethodModalProps {
  newCard: NewCard;
  onSetNewCard: (card: NewCard) => void;
  onClose: () => void;
  onSubmit: () => void;
  /** True while the add request is in flight — disables the submit button and
   *  shows a pending label so a double-click can't create a duplicate card. */
  submitting?: boolean;
}

export const AddPaymentMethodModal: React.FC<AddPaymentMethodModalProps> = ({
  newCard,
  onSetNewCard,
  onClose,
  onSubmit,
  submitting = false,
}) => {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#2548AB]/10 flex items-center justify-center">
              <IconCreditCard className="w-5 h-5 text-[#2548AB]" />
            </div>
            <div>
              <h2 className="text-[13px] font-bold text-gray-900">Add payment method</h2>
              <p className="text-xs text-gray-500">Add a new card to your account</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-lg hover:bg-gray-100">
            <IconClose className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-900 mb-1.5">Card number<RequiredMark /></label>
            <input type="text" required value={newCard.number} onChange={(e) => onSetNewCard({ ...newCard, number: e.target.value })} placeholder="1234 5678 9012 3456" maxLength={19} className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-[12px] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all placeholder:text-gray-500" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-900 mb-1.5">Cardholder name</label>
            <input type="text" value={newCard.name} onChange={(e) => onSetNewCard({ ...newCard, name: e.target.value })} placeholder="John Doe" className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-[12px] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all placeholder:text-gray-500" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-900 mb-1.5">Expiry date<RequiredMark /></label>
              <input type="text" required value={newCard.expiry} onChange={(e) => onSetNewCard({ ...newCard, expiry: e.target.value })} placeholder="MM/YY" maxLength={5} className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-[12px] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all placeholder:text-gray-500" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-900 mb-1.5">CVV</label>
              <input type="text" value={newCard.cvv} onChange={(e) => onSetNewCard({ ...newCard, cvv: e.target.value })} placeholder="123" maxLength={4} className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-[12px] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all placeholder:text-gray-500" />
            </div>
          </div>
          <div className="flex items-start gap-3 bg-blue-50 border border-blue-100 rounded-lg p-3 mt-2">
            <IconShield className="w-4 h-4 text-[#2548AB] flex-shrink-0 mt-0.5" />
            <p className="text-xs text-gray-600">Your card information is encrypted and secure. We use industry-standard SSL encryption.</p>
          </div>
        </div>
        <div className="px-6 py-4 border-t border-gray-100 flex items-center gap-3">
          <button onClick={onClose} className="flex-1 py-2 text-[12px] font-medium border border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors">
            Cancel
          </button>
          <button
            onClick={onSubmit}
            disabled={submitting}
            aria-busy={submitting}
            className="flex-1 py-2 text-[12px] font-semibold bg-[#2548AB] text-white rounded-xl hover:bg-[#1e3d8f] transition-colors shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? 'Adding…' : 'Add card'}
          </button>
        </div>
      </div>
    </div>
  );
};
