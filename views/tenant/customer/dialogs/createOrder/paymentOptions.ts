import type { CustomerPaymentMethod } from '../../orderData';

/**
 * Payment methods the customer wizard offers.
 *
 * Online is held back: choosing it placed the order without taking any money,
 * so the store saw an order marked paid that nobody had paid for. Card used to
 * be held back for the same reason and is now offered when the store has
 * connected Stripe (see isPaymentMethodOffered). Orders already placed with
 * either keep their label everywhere they are shown — this list only governs
 * what can be chosen.
 *
 * Wallet is offered because it really does take the money: the API debits the
 * customer's balance when the order is placed. Whether it can be CHOSEN right
 * now (the balance must cover the whole order) is decided by the wizard from
 * the live balance — see walletPayment.ts.
 */
export const OFFERED_PAYMENT_METHODS: readonly CustomerPaymentMethod[] = ['cash', 'other', 'wallet'];

/** What a new order starts on, and what an unavailable choice falls back to. */
export const DEFAULT_PAYMENT_METHOD: CustomerPaymentMethod = 'cash';

/**
 * Card is offered only when the store has connected its own Stripe account
 * (`cardAvailable`, from the per-store payment config). It really charges: the
 * card is authorised when the customer pays in the wizard and captured by the
 * server as the order is placed — see cardPayment.ts. Without a connected
 * Stripe it stays hidden, as before. Online is still held back.
 */
export const isPaymentMethodOffered = (method: CustomerPaymentMethod, cardAvailable = false): boolean =>
  method === 'card' ? cardAvailable : OFFERED_PAYMENT_METHODS.includes(method);

/** The method itself when the wizard offers it, otherwise the default. */
export const offeredPaymentMethod = (method: CustomerPaymentMethod, cardAvailable = false): CustomerPaymentMethod =>
  isPaymentMethodOffered(method, cardAvailable) ? method : DEFAULT_PAYMENT_METHOD;
