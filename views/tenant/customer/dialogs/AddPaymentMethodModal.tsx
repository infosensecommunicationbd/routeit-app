import React, { useEffect, useState } from 'react';
import type { AddPaymentMethodPayload } from '../../../../services/wallet';
import RequiredMark from '../../../../components/common/RequiredMark';

export interface AddPaymentMethodModalProps {
  show: boolean;
  isSubmitting?: boolean;
  onClose: () => void;
  onAdd: (method: AddPaymentMethodPayload) => Promise<void> | void;
}

const AddPaymentMethodModal: React.FC<AddPaymentMethodModalProps> = ({
  show,
  isSubmitting = false,
  onClose,
  onAdd,
}) => {
  const [cardNumber, setCardNumber] = useState('');
  const [holderName, setHolderName] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [makeDefault, setMakeDefault] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!show) {
      setCardNumber('');
      setHolderName('');
      setExpiry('');
      setCvc('');
      setMakeDefault(false);
      setError('');
    }
  }, [show]);

  useEffect(() => {
    if (show) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [show]);

  if (!show) return null;

  const formatCardNumber = (raw: string) => raw.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');
  const formatExpiry = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    if (digits.length < 3) return digits;
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  };

  const detectBrand = (number: string): string => {
    const d = number.replace(/\D/g, '');
    if (/^4/.test(d)) return 'Visa';
    if (/^5[1-5]/.test(d)) return 'Mastercard';
    if (/^3[47]/.test(d)) return 'Amex';
    if (/^6(?:011|5)/.test(d)) return 'Discover';
    return 'Card';
  };

  const handleSubmit = async () => {
    setError('');
    const digits = cardNumber.replace(/\D/g, '');
    if (digits.length < 12) {
      setError('Enter a valid card number.');
      return;
    }
    if (!holderName.trim()) {
      setError('Enter the name on the card.');
      return;
    }
    if (!/^\d{2}\/\d{2}$/.test(expiry)) {
      setError('Expiry must be in MM/YY format.');
      return;
    }
    if (!/^\d{3,4}$/.test(cvc)) {
      setError('Enter a valid CVC.');
      return;
    }
    const [mm, yy] = expiry.split('/');
    const expMonth = parseInt(mm, 10);
    const expYear = 2000 + parseInt(yy, 10);
    if (!expMonth || expMonth < 1 || expMonth > 12) {
      setError('Expiry month must be between 01 and 12.');
      return;
    }
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    if (expYear < currentYear || (expYear === currentYear && expMonth < currentMonth)) {
      setError('This card has expired.');
      return;
    }
    try {
      await onAdd({
        brand: detectBrand(digits),
        last4: digits.slice(-4),
        exp_month: expMonth,
        exp_year: expYear,
        holder_name: holderName.trim(),
        is_default: makeDefault,
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save this card. Please try again.');
    }
  };

  const inputClass =
    'w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-[13px] text-gray-900 placeholder:text-gray-400 outline-none transition focus:border-[#2548AB]/40 focus:ring-2 focus:ring-[#2548AB]/20';
  const labelClass = 'mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-gray-600';

  return (
    <div
      className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-gray-100 bg-linear-to-br from-[#eef4ff] via-white to-[#f7f9ff] px-6 py-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#2548AB]">Wallet</p>
              <h3 className="mt-1 text-lg font-bold text-gray-900">Add payment method</h3>
              <p className="mt-1 text-[12px] text-gray-500">Link a card to top up and pay for orders.</p>
            </div>
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700" aria-label="Close">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-5">
          <div>
            <label className={labelClass}>Card number<RequiredMark /></label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={cardNumber}
              onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
              placeholder="4242 4242 4242 4242"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Name on card<RequiredMark /></label>
            <input
              type="text"
              required
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              placeholder="e.g. Jane Doe"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Expiry<RequiredMark /></label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={expiry}
                onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                placeholder="MM/YY"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>CVC<RequiredMark /></label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={cvc}
                onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="123"
                className={inputClass}
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 bg-gray-50/60 px-3 py-2.5">
            <input
              type="checkbox"
              checked={makeDefault}
              onChange={(e) => setMakeDefault(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/30"
            />
            <span className="text-[12px] font-medium text-gray-700">Set as default payment method</span>
          </label>

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2 border-t border-gray-100 bg-gray-50/40 px-6 py-4 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-[12px] font-semibold text-gray-700 transition hover:bg-gray-50">
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSubmit}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2548AB] px-3.5 py-2 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Saving…' : 'Save method'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AddPaymentMethodModal;
