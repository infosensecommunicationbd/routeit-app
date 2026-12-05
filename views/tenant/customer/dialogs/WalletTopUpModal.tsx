import React, { useEffect, useState } from 'react';
import { Elements } from '@stripe/react-stripe-js';
import type { StripeElementsOptions } from '@stripe/stripe-js';
import StripePaymentForm from '../../../../components/common/StripePaymentForm';
import { getStripe, loadPaymentConfig } from '../../../../services/stripe';
import { createTopUpIntent, confirmTopUp, type WalletState } from '../../../../services/wallet';
import { formatMoney, currencySymbol } from '../../../../utils/money';

const QUICK_AMOUNTS = [10, 25, 50, 100];

export interface WalletTopUpModalProps {
  show: boolean;
  /** Wallet/tenant currency — the backend charges (and credits) in this
   *  currency, so every figure in the modal renders in it, not USD. */
  currency: string;
  onClose: () => void;
  /** Fired with the updated wallet after a real, confirmed charge. */
  onSuccess: (wallet: WalletState) => void;
}

/**
 * Inner step rendered inside <Elements>. The customer enters card details, the
 * shared form charges the card via `stripe.confirmPayment`, and only on a
 * succeeded intent do we ask the backend to credit the wallet (`confirmTopUp`).
 * Cancelling here can't move money. This is the PLATFORM's Stripe account; an
 * order paid by card uses the store's own (see CardPaymentModal).
 */
const CheckoutForm: React.FC<{
  amount: number;
  currency: string;
  paymentIntentId: string;
  onBack: () => void;
  onPaid: (wallet: WalletState) => void;
}> = ({ amount, currency, paymentIntentId, onBack, onPaid }) => (
  <StripePaymentForm
    buttonLabel={`Pay ${formatMoney(amount, currency)}`}
    acceptStatus="succeeded"
    pendingMessage="Payment is still processing. Your balance will update shortly."
    onBack={onBack}
    onDone={async () => {
      // Card charged — credit the wallet server-side and hand back the result.
      onPaid(await confirmTopUp(paymentIntentId));
    }}
  />
);

const WalletTopUpModal: React.FC<WalletTopUpModalProps> = ({ show, currency, onClose, onSuccess }) => {
  const [amountRaw, setAmountRaw] = useState('25');
  const [phase, setPhase] = useState<'amount' | 'pay'>('amount');
  const [clientSecret, setClientSecret] = useState('');
  const [paymentIntentId, setPaymentIntentId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  /*
   * Whether card payment is usable, which is now a question for the API
   * rather than for a build-time env var — the publishable key follows
   * whichever Stripe account the platform admin has selected.
   *
   * Starts null, meaning "not known yet", so the modal shows neither the
   * card form nor the unavailable notice for the one frame before the
   * answer lands.
   */
  const [cardPayments, setCardPayments] = useState<boolean | null>(null);

  useEffect(() => {
    if (!show) return;
    let cancelled = false;
    void loadPaymentConfig().then((config) => {
      if (!cancelled) setCardPayments(config.cardPaymentsAvailable);
    });
    return () => { cancelled = true; };
  }, [show]);

  const numericAmount = parseFloat(amountRaw) || 0;

  const reset = () => {
    setAmountRaw('25');
    setPhase('amount');
    setClientSecret('');
    setPaymentIntentId('');
    setError('');
    setLoading(false);
  };

  const close = () => { reset(); onClose(); };

  // Escape closes the dialog, like its Close button (not while a payment is
  // being confirmed, which must be allowed to finish).
  useEffect(() => {
    if (!show) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) close();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, loading]);

  if (!show) return null;

  const handleContinue = async () => {
    setError('');
    if (numericAmount < 0.5) {
      setError(`Enter an amount of at least ${currencySymbol(currency)}0.50.`);
      return;
    }
    setLoading(true);
    try {
      const intent = await createTopUpIntent(numericAmount);
      setClientSecret(intent.client_secret);
      setPaymentIntentId(intent.payment_intent_id);
      setPhase('pay');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start the payment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handlePaid = (wallet: WalletState) => {
    onSuccess(wallet);
    close();
  };

  const elementsOptions: StripeElementsOptions = {
    clientSecret,
    appearance: { theme: 'stripe', variables: { colorPrimary: '#2548AB', borderRadius: '12px' } },
  };

  return (
    <div
      className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={close}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-gray-100 bg-linear-to-br from-[#eef4ff] via-white to-[#f7f9ff] px-6 py-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#2548AB]">Wallet</p>
              <h3 className="mt-1 text-lg font-bold text-gray-900">Top up your wallet</h3>
              <p className="mt-1 text-[12px] text-gray-500">
                {phase === 'amount' ? 'Add funds to pay for orders faster.' : 'Enter your card details to complete the top-up.'}
              </p>
            </div>
            <button
              type="button"
              onClick={close}
              className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
              aria-label="Close"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-5">
          {cardPayments === null ? (
            <div className="px-4 py-6 text-center text-[12px] text-gray-500">Loading payment options…</div>
          ) : !cardPayments ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-center">
              <p className="text-[12px] text-amber-800">
                Card payments aren't available right now. Please try again later or contact support.
              </p>
            </div>
          ) : phase === 'amount' ? (
            <>
              {/* Quick amounts */}
              <div>
                <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                  Quick amount
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {QUICK_AMOUNTS.map((amt) => {
                    const isActive = numericAmount === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        disabled={loading}
                        onClick={() => setAmountRaw(String(amt))}
                        className={`rounded-xl border px-3 py-2 text-[13px] font-bold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                          isActive
                            ? 'border-[#2548AB] bg-[#2548AB]/5 text-[#2548AB] shadow-sm'
                            : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        {formatMoney(amt, currency)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom amount */}
              <div>
                <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                  Or enter a custom amount
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] font-semibold text-gray-400">
                    {currencySymbol(currency)}
                  </span>
                  <input
                    type="number"
                    min={0.5}
                    step="0.01"
                    value={amountRaw}
                    onChange={(e) => setAmountRaw(e.target.value)}
                    placeholder="25.00"
                    className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-7 pr-3.5 text-[14px] font-semibold text-gray-900 outline-none transition focus:border-[#2548AB]/40 focus:ring-2 focus:ring-[#2548AB]/20"
                  />
                </div>
              </div>

              {error && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>
              )}

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={close}
                  className="rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-[12px] font-semibold text-gray-700 transition hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleContinue}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2548AB] px-3.5 py-2 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? 'Starting…' : (
                    <>
                      Continue to payment
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            clientSecret && (
              <Elements stripe={getStripe()} options={elementsOptions}>
                <CheckoutForm
                  amount={numericAmount}
                  currency={currency}
                  paymentIntentId={paymentIntentId}
                  onBack={() => { setPhase('amount'); setClientSecret(''); setPaymentIntentId(''); }}
                  onPaid={handlePaid}
                />
              </Elements>
            )
          )}
        </div>
      </div>
    </div>
  );
};

export default WalletTopUpModal;
