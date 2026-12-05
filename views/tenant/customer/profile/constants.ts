import type { CustomerPreferences } from './types';

/** Mirrors `CustomerService::defaultNotificationPreferences()` on the API
 *  so the toggles render consistently if the GET fails before save. */
export const DEFAULT_PREFERENCES: CustomerPreferences = {
  email: true,
  sms: true,
  push: false,
  whatsapp: false,
  telegram: false,
};

export const cardBaseClass = 'group rounded-xl border bg-white p-3 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-800/50';

// Push only: it is the one channel a customer-addressed sender actually
// exists for (FCM push on order placement and status changes). Email, SMS,
// WhatsApp and Telegram items were removed — no code path ever sent a
// customer a notification on them, so the toggles promised a choice that
// changed nothing (reviewer round 2, item 44; mirrors the merchant-side
// customer detail panel). The CustomerPreferences type keeps all five keys
// because the API payload and stored rows still carry them.
export const NOTIFICATION_PREFERENCE_ITEMS: Array<{
  key: keyof CustomerPreferences;
  title: string;
  description: string;
}> = [
  { key: 'push', title: 'Push notifications', description: 'Real-time alerts on this device.' },
];
