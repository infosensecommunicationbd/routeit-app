import { describe, expect, it } from 'vitest';
import { OrderApiError } from '../../../../../services/orders';
import {
  MIN_CARD_CHARGE_CENTS,
  authorisationFailureMessage,
  cardCanPay,
  cardChargeCents,
  cardChargeSummary,
  cardNeedsPayment,
  keepsAuthorisation,
  placeFailureMessage,
} from './cardPayment';
import { isPaymentMethodOffered, offeredPaymentMethod } from './paymentOptions';

describe('cardChargeCents', () => {
  it('rounds to whole cents without float drift', () => {
    expect(cardChargeCents(12.5)).toBe(1250);
    expect(cardChargeCents(0.1 + 0.2)).toBe(30);
    expect(cardChargeCents(19.999)).toBe(2000);
  });
});

describe('cardCanPay / cardNeedsPayment', () => {
  it('lets a free order through without a payment', () => {
    expect(cardCanPay(0)).toBe(true);
    expect(cardNeedsPayment(0)).toBe(false);
  });

  it('refuses a total below the smallest card charge', () => {
    expect(cardCanPay(0.49)).toBe(false);
    expect(cardNeedsPayment(0.49)).toBe(true);
  });

  it('accepts exactly the smallest card charge and anything above', () => {
    expect(MIN_CARD_CHARGE_CENTS).toBe(50);
    expect(cardCanPay(0.5)).toBe(true);
    expect(cardCanPay(12.5)).toBe(true);
  });
});

describe('keepsAuthorisation', () => {
  it('drops an authorisation the API says is unusable', () => {
    expect(keepsAuthorisation('card_reauthorise')).toBe(false);
    expect(keepsAuthorisation('card_payment_required')).toBe(false);
  });

  it('keeps it for any other refusal so the customer does not pay twice', () => {
    expect(keepsAuthorisation(undefined)).toBe(true);
    expect(keepsAuthorisation('card_payment_retry')).toBe(true);
    expect(keepsAuthorisation('validation_failed')).toBe(true);
  });
});

describe('authorisationFailureMessage', () => {
  it('words a declined card plainly', () => {
    expect(authorisationFailureMessage({ type: 'card_error', code: 'card_declined' })).toBe(
      'Your card was declined. You have not been charged. Try another card.',
    );
  });

  it('words a cancelled bank check plainly', () => {
    expect(authorisationFailureMessage({ code: 'payment_intent_authentication_failure' })).toContain('not completed');
  });
});

describe('placeFailureMessage', () => {
  it('says the card was not charged when the order was refused', () => {
    expect(placeFailureMessage(new OrderApiError('"Burger" is out of stock.'), false)).toBe(
      '"Burger" is out of stock. Your card was not charged.',
    );
  });

  it('does not repeat itself when the API already says so', () => {
    const msg = 'The order total changed. Your card was not charged. Please pay again.';
    expect(placeFailureMessage(new OrderApiError(msg, 'card_reauthorise'), false)).toBe(msg);
  });

  it('explains a lost connection and that the same payment will be reused', () => {
    expect(placeFailureMessage(new TypeError('Failed to fetch'), false)).toContain('same card payment will be used');
  });

  it('sends the customer to their orders when an unanswered attempt may have worked', () => {
    const used = new OrderApiError('This card payment has already been used. Please pay again.', 'card_reauthorise');
    expect(placeFailureMessage(used, true)).toContain('Check your orders');
    expect(placeFailureMessage(used, false)).toContain('already been used');
  });
});

describe('cardChargeSummary', () => {
  it('says what will happen to the card', () => {
    expect(cardChargeSummary('$12.50')).toBe('Card — $12.50 will be charged when you place the order');
  });
});

describe('card in the payment options', () => {
  it('is offered only when the store has connected Stripe', () => {
    expect(isPaymentMethodOffered('card')).toBe(false);
    expect(isPaymentMethodOffered('card', true)).toBe(true);
  });

  it('keeps online held back either way and leaves the others alone', () => {
    expect(isPaymentMethodOffered('online', true)).toBe(false);
    expect(isPaymentMethodOffered('cash')).toBe(true);
    expect(isPaymentMethodOffered('wallet')).toBe(true);
  });

  it('falls back to the default for a card draft at a store without Stripe', () => {
    expect(offeredPaymentMethod('card')).toBe('cash');
    expect(offeredPaymentMethod('card', true)).toBe('card');
  });
});
