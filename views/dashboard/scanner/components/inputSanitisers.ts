/* -----------------------------------------------------------------------------
 * Shared input-validation helpers for the scanner create forms (label, invoice).
 *
 * Block invalid characters at keystroke time for fields that have a well-defined
 * character set (phone, customer name, order number, address). Email is only
 * validated on blur because enforcement at keystroke makes typing brittle.
 * --------------------------------------------------------------------------- */

// Re-export the canonical email pattern so the create forms share one source
// of truth with auth validation instead of re-deriving their own regex.
export { EMAIL_REGEX } from '../../../../utils/validation';

export const PHONE_ALLOWED = /[^0-9+\-\s()]/g;
export const NAME_ALLOWED = /[^\p{L} \-']/gu;
export const ORDER_NUMBER_ALLOWED = /[^A-Za-z0-9#\-_]/g;
export const ADDRESS_ALLOWED = /[^\p{L}\p{N} ,.\-#/]/gu;

export const sanitizePhone = (value: string) => value.replace(PHONE_ALLOWED, '');
export const sanitizeName = (value: string) => value.replace(NAME_ALLOWED, '');
export const sanitizeOrderNumber = (value: string) => value.replace(ORDER_NUMBER_ALLOWED, '');
export const sanitizeAddress = (value: string) => value.replace(ADDRESS_ALLOWED, '');

/* Field style tokens used by both CreateLabel and CreateInvoice. Kept in one
 * place so the create forms stay visually consistent. */
export const FIELD_LABEL_CLASS = 'block text-[12px] font-semibold text-gray-700 mb-1.5';
export const FIELD_OPTIONAL_CLASS = 'text-[12px] font-semibold text-gray-400';
export const FIELD_INPUT_CLASS =
  'w-full text-[13px] text-gray-800 bg-white border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] placeholder:text-gray-400';
export const FIELD_INPUT_ERROR = 'border-rose-300 focus:ring-rose-200 focus:border-rose-500';
export const FIELD_ERROR_TEXT = 'mt-1 text-[11px] font-medium text-rose-600';
