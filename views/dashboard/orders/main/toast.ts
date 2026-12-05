/**
 * Toast tone for the orders module.
 *
 * The toast used to be a bare string rendered with a fixed green check, so a
 * refusal like "Only delivered, cancelled or failed orders can be archived"
 * arrived looking exactly like a success — the icon contradicted the sentence
 * next to it. A tone is carried alongside the message instead of being guessed
 * from its wording.
 *
 * A plain string still means success, which keeps the ~30 happy-path call sites
 * reading as they did; failures wrap their message in `errorToast()`.
 */

export type ToastTone = 'success' | 'error';

export interface ToastMessage {
  message: string;
  tone: ToastTone;
}

/** What a toast state holds: a bare string (success) or an explicit tone. */
export type ToastState = string | ToastMessage | null;

/** Mark a message as a failure or a refusal — anything the merchant asked for
 *  that did not happen. */
export const errorToast = (message: string): ToastMessage => ({ message, tone: 'error' });

/** Normalize whatever is in state into a shape the renderer can use. */
export const readToast = (toast: ToastState): ToastMessage | null => {
  if (toast == null) return null;
  return typeof toast === 'string' ? { message: toast, tone: 'success' } : toast;
};
