import React, { useState } from 'react';
import type { DummyOrder } from '../types';

export const FailedDeliveryDialog: React.FC<{
  order: DummyOrder;
  onConfirm: (reason: string, notes: string) => void;
  onClose: () => void;
}> = ({ order, onConfirm, onClose }) => {
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const reasons = ['Customer not available', 'Wrong address', 'Refused delivery', 'Access restricted', 'Damaged in transit', 'Weather conditions', 'Other'];
  // Mirror CancelDialog: "Other" must carry a written explanation, otherwise
  // the failure reason is a useless bare "Other". The note becomes the reason
  // in that case so the recorded failure is always specific.
  const isOther = reason === 'Other';
  const canConfirm = Boolean(reason) && (!isOther || notes.trim().length > 0);
  const submit = () => {
    if (!canConfirm) return;
    onConfirm(isOther ? notes.trim() : reason, notes);
  };
  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="px-7 py-5 border-b border-gray-100">
          <h3 className="text-[15px] font-bold text-gray-900">Mark delivery as failed</h3>
          <p className="text-[13px] text-gray-500 mt-1">Order {order.orderNumber} &middot; Attempt #{order.attemptCount + 1}</p>
        </div>
        <div className="px-7 py-6 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            {reasons.map(r => (
              <button key={r} type="button" onClick={() => setReason(r)}
                className={`px-4 py-3 text-[13px] font-medium rounded-xl border-2 transition-all ${reason === r ? 'bg-rose-50 border-rose-300 text-rose-700 shadow-sm' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300'}`}
              >{r}</button>
            ))}
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-gray-900 mb-2">
              {isOther ? 'Describe the reason' : 'Additional notes'}
            </label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)}
              placeholder={isOther ? 'Describe what went wrong…' : 'What happened at the delivery location…'}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-[13px] focus:outline-none focus:ring-2 focus:ring-rose-200 focus:bg-white resize-none transition-all" rows={3} />
          </div>
        </div>
        <div className="px-7 py-5 border-t border-gray-100 flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 text-[13px] font-semibold text-gray-700 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100 transition-all">Go back</button>
          <button onClick={submit} disabled={!canConfirm}
            className="flex-1 py-3 text-[13px] font-semibold text-white bg-rose-600 rounded-xl hover:bg-rose-700 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >Mark failed</button>
        </div>
      </div>
    </div>
  );
};
