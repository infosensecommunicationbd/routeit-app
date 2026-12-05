import type { SetupGuideStatus, SetupGuideStep } from '../../../services/setupGuide';

/**
 * What each setup step says.
 *
 * The server decides WHICH steps a store has and whether each is done; this
 * file only holds the words. Where a step lives in the dashboard (the menu
 * item, the tab, the button the guide puts the focus on) is in `paths.ts`.
 * A step key the dashboard does not know is skipped, so the server can add
 * one without breaking an older build.
 */
export interface SetupStepInfo {
  key: string;
  title: string;
  /** Why the step matters, in a sentence or two. */
  body: string;
  /** What to say once it is done, e.g. "Location added". */
  doneLabel: string;
  /** Help center article for this step, when there is one. */
  helpSlug?: string;
  /** Raw SVG path `d` for the step's icon (24x24, stroked). */
  icon: string;
}

export const SETUP_STEPS: Record<string, SetupStepInfo> = {
  profile: {
    key: 'profile',
    title: 'Complete your business profile',
    body: 'Customers see your store address and contact details on receipts and on the tracking page.',
    doneLabel: 'Business profile completed',
    icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
  },
  location: {
    key: 'location',
    title: 'Add a location',
    body: 'A location is where your orders are picked up from: your store or your warehouse.',
    doneLabel: 'Location added',
    helpSlug: 'add-a-location',
    icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z',
  },
  stripe: {
    key: 'stripe',
    title: 'Connect Stripe',
    body: 'With your own Stripe account connected, customers can pay by card and the money goes straight to you.',
    doneLabel: 'Stripe connected',
    helpSlug: 'take-card-payments-with-stripe',
    icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
  },
  driver: {
    key: 'driver',
    title: 'Add a driver',
    body: 'Drivers deliver your orders. They sign in on the Routeit Driver app to take deliveries.',
    doneLabel: 'Driver added',
    helpSlug: 'add-a-driver',
    icon: 'M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z',
  },
  customer: {
    key: 'customer',
    title: 'Add a customer',
    body: 'A saved customer keeps their delivery address, so you can pick them in a click when you create an order.',
    doneLabel: 'Customer added',
    helpSlug: 'add-a-customer',
    icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z',
  },
  order: {
    key: 'order',
    title: 'Create your first order',
    body: 'This puts it all together: a customer, what is being delivered, and the driver who takes it.',
    doneLabel: 'First order created',
    helpSlug: 'create-an-order',
    icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01',
  },
  logo: {
    key: 'logo',
    title: 'Add your company logo',
    body: 'Your logo takes the place of the placeholder beside your store name and marks your store on delivery maps.',
    doneLabel: 'Logo added',
    icon: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z',
  },
  timezone: {
    key: 'timezone',
    title: 'Check your time zone and currency',
    body: 'Order times and reports follow your store time zone, and prices use your currency.',
    doneLabel: 'Time zone and currency checked',
    icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
  },
  billing: {
    key: 'billing',
    title: 'Add your billing address',
    body: 'Use this when your invoices should carry a different name or address than your store.',
    doneLabel: 'Billing address added',
    icon: 'M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z',
  },
  delivery_rates: {
    key: 'delivery_rates',
    title: 'Set your delivery rates',
    body: 'Until you set rates of your own, orders are charged the standard delivery fees.',
    doneLabel: 'Delivery rates set',
    helpSlug: 'set-your-delivery-rates',
    icon: 'M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0',
  },
  photo: {
    key: 'photo',
    title: 'Add your profile picture',
    body: 'A photo of you shows beside your name at the top of the dashboard and on your profile.',
    doneLabel: 'Profile picture added',
    icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  },
  two_factor: {
    key: 'two_factor',
    title: 'Turn on two-factor authentication',
    body: 'A second step when you sign in: a code from an authenticator app. A stolen password alone is then not enough.',
    doneLabel: 'Two-factor authentication is on',
    icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
  },
  telegram: {
    key: 'telegram',
    title: 'Get alerts on Telegram',
    body: 'New orders and delivery updates arrive in a Telegram chat, and you can ask the bot about your store.',
    doneLabel: 'Telegram connected',
    helpSlug: 'connect-your-own-telegram-bot',
    icon: 'M12 19l9 2-9-18-9 18 9-2zm0 0v-8',
  },
  whatsapp: {
    key: 'whatsapp',
    title: 'Get alerts on WhatsApp',
    body: 'Order alerts are sent from your own WhatsApp Business number.',
    doneLabel: 'WhatsApp connected',
    helpSlug: 'get-alerts-on-whatsapp',
    icon: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z',
  },
  branding: {
    key: 'branding',
    title: 'Add your favicon and brand colours',
    body: 'Your plan includes your own branding, so customers see your brand and not ours.',
    doneLabel: 'Branding added',
    icon: 'M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01',
  },
};

/** A step as the guide shows it: the server's answer joined to its wording. */
export interface ResolvedSetupStep extends SetupStepInfo {
  required: boolean;
  done: boolean;
}

/** The store's steps in guide order, dropping any this build has no words for. */
export function resolveSetupSteps(status: SetupGuideStatus | null): ResolvedSetupStep[] {
  if (!status) return [];
  return status.steps
    .filter((step: SetupGuideStep) => SETUP_STEPS[step.key] !== undefined)
    .map((step) => ({ ...SETUP_STEPS[step.key], required: step.required, done: step.done }));
}

/**
 * Where the guide should start: the first required step still to do, then the
 * first optional one, then the start.
 */
export function firstOpenStepKey(steps: ResolvedSetupStep[]): string | null {
  const next = steps.find((s) => s.required && !s.done) ?? steps.find((s) => !s.done) ?? steps[0];
  return next?.key ?? null;
}

/**
 * The step to offer once `currentKey` has been done: a required step still to
 * do comes first (later ones, then earlier ones that were passed over), and
 * only then the optional ones. Null when nothing is left.
 */
export function nextOpenStepKey(steps: ResolvedSetupStep[], currentKey: string): string | null {
  const at = steps.findIndex((s) => s.key === currentKey);
  const open = [...steps.slice(at + 1), ...steps.slice(0, Math.max(0, at))].filter((s) => !s.done);
  return (open.find((s) => s.required) ?? open[0])?.key ?? null;
}
