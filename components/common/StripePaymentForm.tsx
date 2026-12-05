import React, { useState } from 'react';
import { PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import type { PaymentIntent } from '@stripe/stripe-js';

export interface StripePaymentFormProps {
  /** Label of the pay button while idle, e.g. "Pay $12.50". */
  buttonLabel: string;
  /** The status Stripe reports once the card step is done: `succeeded` for a
   *  charge, `requires_capture` for an authorisation that is captured later. */
  acceptStatus: 'succeeded' | 'requires_capture';
  /** Runs once the card step is done. A thrown error is shown under the form. */
  onDone: (intent: PaymentIntent) => Promise<void>;
  /** Words for a card Stripe refused. Defaults to Stripe's own message. */
  describeError?: (error: { type?: string; code?: string; message?: string }) => string;
  /** Shown when Stripe reports a status that is neither done nor failed. */
  pendingMessage: string;
  onBack: () => void;
  backLabel?: string;
}

/**
 * The card form shared by every payment that uses Stripe's Payment Element:
 * the platform's wallet top-up and the store's order payment. It must be
 * rendered inside <Elements>, which is where each caller picks WHICH Stripe
 * account (publishable key) the card is confirmed against.
 */
const StripePaymentForm: React.FC<StripePaymentFormProps> = ({
  buttonLabel,
  acceptStatus,
  onDone,
  describeError,
  pendingMessage,
  onBack,
  backLabel = 'Back',
}) => {
  const stripe = useStripe();
  const elements = useElements();
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);

  const handlePay = async () => {
    if (!stripe || !elements) return;
    setError('');
    setPaying(true);
    try {
      const { error: confirmErr, paymentIntent } = await stripe.confirmPayment({
        elements,
        redirect: 'if_required',
        confirmParams: { return_url: window.location.href },
      });
      if (confirmErr) {
        setError(describeError ? describeError(confirmErr) : (confirmErr.message || 'Payment could not be completed.'));
        return;
      }
      if (paymentIntent && paymentIntent.status === acceptStatus) {
        await onDone(paymentIntent);
        return;
      }
      setError(pendingMessage);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Payment failed. Please try again.');
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="space-y-4">
      <PaymentElement options={{ layout: 'tabs' }} />
      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onBack}
          disabled={paying}
          className="rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-[12px] font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
        >
          {backLabel}
        </button>
        <button
          type="button"
          onClick={handlePay}
          disabled={!stripe || paying}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2548AB] px-3.5 py-2 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {paying ? 'Processing…' : buttonLabel}
        </button>
      </div>
    </div>
  );
};

export default StripePaymentForm;
