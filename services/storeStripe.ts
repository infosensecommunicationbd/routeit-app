import { loadStripe, type Stripe } from '@stripe/stripe-js';
import { getAuthSession } from './auth';

/**
 * The STORE's own Stripe, for paying an order by card.
 *
 * This is deliberately separate from `services/stripe.ts`, which loads the
 * PLATFORM's Stripe for wallet top-ups. Two different accounts can be in play
 * on one page, and Stripe.js bound to one key can never confirm a payment
 * created on the other, so each key gets its own `loadStripe` instance here.
 *
 * Only a yes/no and the store's publishable key (public by design) ever come
 * from the API; the secret key never leaves the server.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

export interface StoreCardConfig {
  available: boolean;
  publishableKey: string;
}

const NOT_AVAILABLE: StoreCardConfig = { available: false, publishableKey: '' };

const stripeByKey = new Map<string, Promise<Stripe | null>>();

/**
 * Does this store take card payments, and with which publishable key?
 * Any failure reads as "not available": the Card option simply stays hidden
 * rather than being offered on a guess.
 */
export async function loadStoreCardConfig(): Promise<StoreCardConfig> {
  const session = getAuthSession();
  if (!session?.token) return NOT_AVAILABLE;

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: `Bearer ${session.token}`,
    };
    const tenantDomain = session.tenant?.domain;
    if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

    const response = await fetch(`${API_BASE_URL}/customer/payment-config`, { headers });
    if (!response.ok) return NOT_AVAILABLE;
    const body = (await response.json()) as {
      success?: boolean;
      data?: { card_payments_available?: boolean; stripe_publishable_key?: string | null };
    };
    const key = body?.data?.stripe_publishable_key || '';
    if (!body?.success || !body.data?.card_payments_available || !key) return NOT_AVAILABLE;
    return { available: true, publishableKey: key };
  } catch {
    return NOT_AVAILABLE;
  }
}

/** Stripe.js bound to one store's publishable key, loaded once per key. */
export function getStoreStripe(publishableKey: string): Promise<Stripe | null> {
  let existing = stripeByKey.get(publishableKey);
  if (!existing) {
    existing = publishableKey ? loadStripe(publishableKey) : Promise.resolve(null);
    stripeByKey.set(publishableKey, existing);
  }
  return existing;
}
