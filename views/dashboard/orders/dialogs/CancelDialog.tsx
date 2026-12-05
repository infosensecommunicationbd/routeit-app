import React, { useState } from 'react';
import type { DummyOrder } from '../types';

export const CancelDialog: React.FC<{
  order: DummyOrder;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}> = ({ order, onConfirm, onClose }) => {
  const [reason, setReason] = useState('');
  const [otherText, setOtherText] = useState('');
  const reasons = ['Customer requested', 'Out of stock', 'Driver unavailable', 'Duplicate order', 'Incorrect address', 'Other'];
  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="px-7 py-5 border-b border-gray-100">
          <h3 className="text-[15px] font-bold text-gray-900">Cancel order {order.orderNumber}</h3>
          <p className="text-[13px] text-gray-500 mt-1">This action cannot be undone. Please select a reason.</p>
        </div>
        <div className="px-7 py-6 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            {reasons.map(r => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={`px-4 py-3 text-[13px] font-medium rounded-xl border-2 transition-all ${
                  reason === r ? 'bg-red-50 border-red-300 text-red-700 shadow-sm' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300'
                }`}
              >{r}</button>
            ))}
          </div>
          {reason === 'Other' && (
            <textarea
              value={otherText}
              onChange={e => setOtherText(e.target.value)}
              placeholder="Describe the reason…"
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-[13px] focus:outline-none focus:ring-2 focus:ring-red-200 focus:bg-white resize-none transition-all"
              rows={3}
            />
          )}
        </div>
        <div className="px-7 py-5 border-t border-gray-100 flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 text-[13px] font-semibold text-gray-700 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100 transition-all">Keep order</button>
          <button
            onClick={() => reason && onConfirm(reason === 'Other' ? (otherText.trim() || 'Other') : reason)}
            disabled={!reason || (reason === 'Other' && !otherText.trim())}
            className="flex-1 py-3 text-[13px] font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >Cancel order</button>
        </div>
      </div>
    </div>
  );
};
