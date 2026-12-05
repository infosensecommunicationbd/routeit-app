import type { NotificationPreferences } from '../../../../services/customers';

export type EditableField = 'name' | 'email' | 'phone' | null;
export type ModalType = 'password' | 'delete' | 'instructions' | 'twoFactor' | 'disableTwoFactor' | null;
export type TwoFaWizardStep = 1 | 2 | 3 | 4;

/** Customer notification channels — these mirror the four columns the
 *  backend persists per customer (`email`, `sms`, `push`, `whatsapp`). The
 *  storefront and the merchant edit-customer flow now share the same shape. */
export type CustomerPreferences = NotificationPreferences;
