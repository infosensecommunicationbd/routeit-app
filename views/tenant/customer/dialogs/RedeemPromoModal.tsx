import React, { useEffect, useState } from 'react';
import RequiredMark from '../../../../components/common/RequiredMark';

export interface RedeemPromoModalProps {
  show: boolean;
  isSubmitting?: boolean;
  onClose: () => void;
  /**
   * Parent handler that calls the BE redeem endpoint. Resolve with
   * `{ success: true }` on a successful credit so the modal can show
   * its success state; reject (or resolve with `{ success: false, message }`)
   * to surface the server error inline.
   */
  onRedeem: (code: string) => Promise<{ success: boolean; message: string }>;
}

const RedeemPromoModal: React.FC<RedeemPromoModalProps> = ({
  show,
  isSubmitting = false,
  onClose,
  onRedeem,
}) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!show) {
      setCode('');
      setError('');
      setSuccess('');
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

  const handleRedeem = async () => {
    setError('');
    setSuccess('');
    if (!code.trim()) {
      setError('Enter a promo code.');
      return;
    }
    try {
      const result = await onRedeem(code.trim().toUpperCase());
      if (result.success) {
        setSuccess(result.message);
        setTimeout(() => onClose(), 1200);
      } else {
        setError(result.message);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "That code couldn't be redeemed. Try again later.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-gray-100 bg-linear-to-br from-[#fff7e6] via-white to-[#fff5eb] px-6 py-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-amber-700">Promotions</p>
              <h3 className="mt-1 text-lg font-bold text-gray-900">Redeem a promo code</h3>
              <p className="mt-1 text-[12px] text-gray-500">Got a code? Enter it below to add the offer to your wallet.</p>
            </div>
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700" aria-label="Close">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        </div>

        <div className="space-y-3 px-6 py-5">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              Promo code<RequiredMark />
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. WELCOME20"
              required
              className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-[14px] font-mono font-semibold uppercase tracking-wider text-gray-900 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-200"
              autoFocus
            />
          </div>
          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>
          )}
          {success && (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] text-emerald-700">{success}</p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-gray-100 bg-gray-50/40 px-6 py-4 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-[12px] font-semibold text-gray-700 transition hover:bg-gray-50">
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleRedeem}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-[12px] font-semibold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Checking…' : 'Redeem code'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RedeemPromoModal;
