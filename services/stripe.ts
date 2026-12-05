import { loadStripe, type Stripe } from '@stripe/stripe-js';

/**
 * Lazily-loaded Stripe.js singleton.
 *
 * ## Where the publishable key comes from
 *
 * The platform's own API, which serves whichever key the admin console has
 * saved for the mode currently selected. The build-time
 * `VITE_STRIPE_PUBLISHABLE_KEY` is the fallback, used only when that call
 * fails.
 *
 * It has to work this way round. A key baked in at build time cannot follow an
 * admin switching from sandbox to live — the server would start charging
 * against the live account while this bundle kept tokenising cards against the
 * old one, and the only fix would be a redeploy.
 *
 * A publishable key is safe to ship to every visitor by design: it can create
 * payment tokens and nothing else. It cannot read a customer, move money, or
 * list a charge.
 *
 * ## Why the shape of this module changed
 *
 * `getStripe()` used to be able to answer synchronously. It cannot any more,
 * because the key is fetched. `isStripeConfigured()` is therefore async too,
 * and callers await both — see `loadPaymentConfig` for the one request they
 * share.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

const BUILD_TIME_KEY = (import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined) || '';

export interface PaymentConfig {
  publishableKey: string;
  /** 'test' or 'live'. Drives the sandbox notice on the card form. */
  mode: string;
  cardPaymentsAvailable: boolean;
}

let configPromise: Promise<PaymentConfig> | null = null;
let stripePromise: Promise<Stripe | null> | null = null;

/**
 * The payment configuration, fetched once per page load.
 *
 * Memoised on the promise rather than the result, so several components
 * mounting at the same time share one request instead of racing.
 */
export function loadPaymentConfig(): Promise<PaymentConfig> {
  if (configPromise) return configPromise;

  configPromise = (async (): Promise<PaymentConfig> => {
    try {
      const response = await fetch(`${API_BASE_URL}/platform/payment-config`, {
        headers: { Accept: 'application/json' },
      });

      if (response.ok) {
        const body = (await response.json()) as {
          success?: boolean;
          data?: { stripe_publishable_key?: string | null; stripe_mode?: string };
        };

        const key = body?.data?.stripe_publishable_key || '';
        if (body?.success && key) {
          return {
            publishableKey: key,
            mode: body.data?.stripe_mode || 'test',
            cardPaymentsAvailable: true,
          };
        }
      }
    } catch {
      // Offline, or the API is down. The build-time key below is a better
      // answer than refusing to render a card form at all.
    }

    return {
      publishableKey: BUILD_TIME_KEY,
      mode: BUILD_TIME_KEY.startsWith('pk_live_') ? 'live' : 'test',
      cardPaymentsAvailable: BUILD_TIME_KEY.length > 0,
    };
  })();

  return configPromise;
}

/**
 * Stripe.js, loaded against the active publishable key.
 *
 * Resolves to `null` when no key is configured anywhere, so callers render a
 * "payments not available" state instead of mounting Elements against nothing.
 */
export function getStripe(): Promise<Stripe | null> {
  if (!stripePromise) {
    stripePromise = loadPaymentConfig().then((config) =>
      config.publishableKey ? loadStripe(config.publishableKey) : null,
    );
  }

  return stripePromise;
}

/** Whether card payment is usable at all. */
export async function isStripeConfigured(): Promise<boolean> {
  return (await loadPaymentConfig()).cardPaymentsAvailable;
}
