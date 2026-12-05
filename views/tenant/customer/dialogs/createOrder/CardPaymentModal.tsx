import React, { useMemo } from 'react';
import { Elements } from '@stripe/react-stripe-js';
import type { StripeElementsOptions } from '@stripe/stripe-js';
import StripePaymentForm from '../../../../../components/common/StripePaymentForm';
import { getStoreStripe } from '../../../../../services/storeStripe';
import { formatMoney } from '../../../../../utils/money';
import { authorisationFailureMessage } from './cardPayment';

interface CardPaymentModalProps {
  /** Client secret of the payment the API created on the store's account. */
  clientSecret: string;
  /** The store's publishable key — never the platform's. */
  publishableKey: string;
  /** What the card will be charged when the order is placed, in cents. */
  amountCents: number;
  currency: string;
  /** The card is authorised (not yet charged). */
  onAuthorised: () => void;
  onCancel: () => void;
}

/**
 * The card step of "Pay and place order". Shows Stripe's card form bound to the
 * STORE's Stripe account. Paying here only authorises the card; the money is
 * taken by the server when the order is placed, so closing this window or a
 * declined card never charges anything.
 */
const CardPaymentModal: React.FC<CardPaymentModalProps> = ({
  clientSecret,
  publishableKey,
  amountCents,
  currency,
  onAuthorised,
  onCancel,
}) => {
  const stripePromise = useMemo(() => getStoreStripe(publishableKey), [publishableKey]);
  const options: StripeElementsOptions = {
    clientSecret,
    appearance: { theme: 'stripe', variables: { colorPrimary: '#2548AB', borderRadius: '12px' } },
  };
  const amount = formatMoney(amountCents / 100, currency);

  return (
    <div
      className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Pay by card"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="border-b border-gray-100 bg-linear-to-br from-[#eef4ff] via-white to-[#f7f9ff] px-6 py-5">
          <h3 className="text-lg font-bold text-gray-900">Pay by card</h3>
          <p className="mt-1 text-[12px] text-gray-500">
            {`Your card is only charged when your order is placed. Total ${amount}.`}
          </p>
        </div>
        <div className="px-6 py-5">
          <Elements stripe={stripePromise} options={options}>
            <StripePaymentForm
              buttonLabel={`Pay ${amount} and place order`}
              acceptStatus="requires_capture"
              pendingMessage="Your card payment is still being confirmed. Please wait a moment and try again. You have not been charged."
              describeError={authorisationFailureMessage}
              backLabel="Cancel"
              onBack={onCancel}
              onDone={async () => onAuthorised()}
            />
          </Elements>
        </div>
      </div>
    </div>
  );
};

export default CardPaymentModal;
