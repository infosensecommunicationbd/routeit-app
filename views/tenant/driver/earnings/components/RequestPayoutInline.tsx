import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchDriverBankAccounts,
  submitDriverPayoutRequest,
  type DriverBankAccount,
} from '../../../../../services/driverApp';
import { maskBankAccount } from '../helpers';
import { currencySymbol, formatMoney } from '../../../../../utils/money';
import RequiredMark from '../../../../../components/common/RequiredMark';
import { MIN_PAYOUT_AMOUNT } from '../constants';

/** Short label for a saved payout destination's kind. */
const TYPE_LABEL: Record<string, string> = {
  bank: 'Bank', paypal: 'PayPal', card: 'Card', digital_wallet: 'Wallet', other: 'Other', wallet: 'Wallet',
};

const RequestPayoutInline: React.FC<{
  open: boolean;
  availableBalance: number;
  currencyCode: string;
  onClose: () => void;
  onSuccess: (message?: string) => void;
  onError: (message: string) => void;
}> = ({ open, availableBalance, currencyCode, onClose, onSuccess, onError }) => {
  const [accounts, setAccounts] = useState<DriverBankAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  // Keep the latest onError without putting it in the load effect's deps.
  // The parent passes a fresh inline arrow every render, so depending on it
  // would re-run the fetch on every re-render - and a failing fetch (e.g. a
  // 401) calls onError -> setToast -> re-render -> fetch again, an infinite
  // loop (the "bouncing" UI + repeating Unauthorized toast).
  const onErrorRef = useRef(onError);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);

  // Reset + (re)load bank accounts each time the modal opens. Closing
  // the modal clears the form so a stale draft doesn't reappear later.
  useEffect(() => {
    if (!open) {
      setAmount('');
      setSelectedAccountId('');
      setSubmitting(false);
      return;
    }
    let cancelled = false;
    setLoadingAccounts(true);
    fetchDriverBankAccounts()
      .then((list) => {
        if (cancelled) return;
        setAccounts(list);
        const defaultAccount = list.find((a) => a.is_default) ?? list[0];
        setSelectedAccountId(defaultAccount ? String(defaultAccount.id) : '');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Failed to load bank accounts';
        onErrorRef.current(message);
      })
      .finally(() => {
        if (!cancelled) setLoadingAccounts(false);
      });
    return () => {
      cancelled = true;
    };
    // Only re-run when the modal opens/closes - NOT on onError identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const numericAmount = parseFloat(amount);
  const hasAccounts = accounts.length > 0;

  let error: string | null = null;
  if (amount !== '') {
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      error = 'Enter a valid amount';
    } else if (numericAmount < MIN_PAYOUT_AMOUNT) {
      error = `Minimum payout is ${formatMoney(MIN_PAYOUT_AMOUNT, currencyCode)}`;
    } else if (numericAmount > availableBalance) {
      error = `Amount exceeds available balance (${formatMoney(availableBalance, currencyCode)})`;
    }
  }

  const selectedAccount = accounts.find((a) => String(a.id) === selectedAccountId) ?? null;
  const canSubmit = hasAccounts && selectedAccountId !== '' && amount !== '' && !error && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit || !selectedAccount) return;
    setSubmitting(true);
    try {
      await submitDriverPayoutRequest({
        amount_cents: Math.round(numericAmount * 100),
        method: selectedAccount.type,
        bank_account_id: selectedAccount.id,
      });
      onClose();
      onSuccess('Payout request submitted.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to submit payout request';
      onError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      {/* No backdrop onClick - closing only via the X or Cancel so an
          accidental outside click can't discard a half-filled request. */}
      <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-full max-w-md mx-4 p-6">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg ring-4 bg-[#2548AB] ring-[#2548AB]/20">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">Request payout</h3>
              <p className="text-xs text-gray-500">Transfer your available balance</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="shrink-0 -mr-1 -mt-1 flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="rounded-lg bg-[#2548AB]/5 border border-[#2548AB]/20 px-3.5 py-3 mb-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2548AB]">Available balance</p>
          <p className="text-2xl font-bold text-gray-900 tabular-nums mt-0.5">
            {formatMoney(availableBalance, currencyCode)}
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Minimum payout: {formatMoney(MIN_PAYOUT_AMOUNT, currencyCode)}
          </p>
        </div>

        <div className="space-y-4 mb-4">
          <div>
            <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Amount<RequiredMark /></label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-gray-400">{currencySymbol(currencyCode)}</span>
              <input
                type="number"
                step="0.01"
                min={MIN_PAYOUT_AMOUNT}
                max={availableBalance}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                required
                className="w-full pl-7 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all"
                autoFocus
              />
            </div>
            {error && <p className="mt-1.5 text-[11px] font-medium text-rose-600">{error}</p>}
            <div className="flex items-center gap-2 mt-2">
              <button
                type="button"
                onClick={() => setAmount(availableBalance.toFixed(2))}
                className="text-[11px] font-semibold text-[#2548AB] hover:underline"
              >
                Use max
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Payout to<RequiredMark /></label>
            {loadingAccounts ? (
              <div className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-400">
                Loading payout methods…
              </div>
            ) : !hasAccounts ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3">
                <p className="text-[12px] font-semibold text-amber-800">No payout methods on file</p>
                <p className="text-[11px] text-amber-700 mt-0.5">
                  Add a bank account, PayPal, or another app before requesting a payout.
                </p>
                <Link
                  to="/driver/dashboard/settings?tab=bank-accounts"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 mt-2 text-[12px] font-semibold text-[#2548AB] hover:underline"
                >
                  Add payout method
                  <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
              </div>
            ) : (
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                required
                className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-900 appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {TYPE_LABEL[a.type] ?? 'Other'} · {a.bank_name} · {maskBankAccount(a.account_number_last4)}
                    {a.is_default ? ' (default)' : ''}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 mt-5">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 text-[12px] font-medium text-gray-700 rounded-lg hover:bg-gray-100 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="flex-1 px-4 py-2 text-[12px] font-medium bg-[#2548AB] text-white rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Submitting...
              </span>
            ) : (
              'Confirm & submit'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RequestPayoutInline;
