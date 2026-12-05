import { OrderApiError } from '../../../../../services/orders';
import { toCents } from './walletPayment';

/**
 * Paying for an order by card, collected on the STORE's own Stripe account.
 *
 * The pure rules of the wizard's card step live here so they can be tested
 * without Stripe: what the card will be charged, when the Card option can be
 * used, and the plain words for each way it can go wrong.
 *
 * The flow they serve: the card is only AUTHORISED when the customer pays in
 * the wizard, and the money is captured by the server as the order is placed.
 * So "your card was not charged" is true for every failure that happens before
 * the order exists.
 */

/** Stripe cannot charge less than this (0.50). Mirrors the API's own floor. */
export const MIN_CARD_CHARGE_CENTS = 50;

/** What the card will be charged for an order total, in cents. */
export const cardChargeCents = (orderTotal: number): number => toCents(orderTotal);

/**
 * Can an order of this total be paid by card? Free orders need no payment and
 * are not blocked; a total below Stripe's smallest charge cannot be paid by card.
 */
export const cardCanPay = (orderTotal: number): boolean => {
  const cents = cardChargeCents(orderTotal);
  return cents === 0 || cents >= MIN_CARD_CHARGE_CENTS;
};

/** Does placing this order need the card form at all? (A free order does not.) */
export const cardNeedsPayment = (orderTotal: number): boolean => cardChargeCents(orderTotal) > 0;

/**
 * Whether an authorised card payment can be used again for the next attempt.
 * After a refusal the API says (`error_code`) when the authorisation itself is
 * unusable and must be redone; any other failure leaves it valid, so the
 * customer is not asked to authorise a second time.
 */
export const keepsAuthorisation = (errorCode: string | undefined): boolean =>
  errorCode !== 'card_reauthorise' && errorCode !== 'card_payment_required';

/** The shape of the error Stripe.js returns from `confirmPayment`. */
export interface StripeConfirmError {
  type?: string;
  code?: string;
  message?: string;
}

/** Plain words for a card that could not be authorised. Never says "charged". */
export const authorisationFailureMessage = (error: StripeConfirmError): string => {
  if (error.code === 'payment_intent_authentication_failure') {
    return 'Your bank asked you to confirm this payment and it was not completed. You have not been charged. Try again.';
  }
  if (error.type === 'card_error') {
    return 'Your card was declined. You have not been charged. Try another card.';
  }
  return error.message
    ? `${error.message} You have not been charged.`
    : 'The card payment could not be completed. You have not been charged.';
};

/**
 * Plain words for an order that could not be placed after the card was
 * authorised (or while authorising).
 *
 * `uncertainBefore` means an earlier attempt to place this order never got an
 * answer (the connection dropped). If this attempt is then told the card
 * payment was already used, the earlier attempt may well have worked — so the
 * customer is sent to check their orders instead of paying again.
 */
export const placeFailureMessage = (err: unknown, uncertainBefore: boolean): string => {
  if (!(err instanceof OrderApiError)) {
    return 'We lost the connection before we could confirm your order. Your card has not been charged yet. Press Pay and place order again; the same card payment will be used.';
  }
  const message = err.message || 'The order could not be placed.';
  if (uncertainBefore && /already been used/i.test(message)) {
    return 'Your earlier attempt may have gone through. Check your orders before paying again.';
  }
  return /not charged/i.test(message) ? message : `${message} Your card was not charged.`;
};

/** Heading line for the review step and the button: what will happen to the card. */
export const cardChargeSummary = (formattedTotal: string): string =>
  `Card — ${formattedTotal} will be charged when you place the order`;
