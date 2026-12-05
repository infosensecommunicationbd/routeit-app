import type { CustomerType } from '../../../../../services/customers';

export const inputClass = 'w-full min-w-0 box-border px-3 py-2 bg-white border border-gray-200 rounded-xl text-[12px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]/40 transition-all overflow-hidden dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100 dark:placeholder:text-slate-400';
// Errored variant of inputClass — swaps the border/focus ring to red. Kept as a
// full string (not appended to inputClass) because Tailwind can't reliably
// override border-color by class order; the winning utility is whichever lands
// later in the generated stylesheet, so we select one class string or the other.
export const inputErrorClass = 'w-full min-w-0 box-border px-3 py-2 bg-white border border-red-300 rounded-xl text-[12px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-200 focus:border-red-400 transition-all overflow-hidden dark:bg-slate-800 dark:border-rose-400/60 dark:text-slate-100 dark:placeholder:text-slate-400';
export const labelClass = 'block text-[11px] font-medium text-gray-700 mb-1 uppercase tracking-wide dark:text-slate-300';

export const initialForm = {
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
  password: '',
  passwordConfirm: '',
  // Email the new customer a link to set their own password + claim their
  // account. Defaults on; only actually sends when an email is on file (the
  // create handler guards on this, and the UI locks it off without an email).
  sendInvite: true,
  type: 'new' as CustomerType,
  instructions: '',
  // `avatar` is the local preview URL (blob:) for the picked image; `avatarFile`
  // is the actual File that gets uploaded after the customer is created. The
  // preview drives the UI; the File is what reaches the backend.
  avatar: null as string | null,
  avatarFile: null as File | null,
  // Optional profile fields. None are required and none have UX that
  // suggests the merchant should fill them in — they sit further
  // down the form in a collapsed-by-default "Optional details"
  // section so the create flow stays one screen for the common case.
  dateOfBirth: '',
  internalNotes: '',
  /** Raw comma-separated input; split on save. The server also
   *  accepts arrays, but storing the raw string in form state
   *  lets the merchant type commas + spaces naturally without
   *  the chip-input churn. */
  tagsRaw: '',
  marketingOptIn: false,
  // Delivery perk. `freeDelivery` waives the delivery fee entirely;
  // `deliveryDiscountPercent` is a 0–100 percent off, ignored by the backend
  // while free delivery is on. Both optional; default to no perk.
  freeDelivery: false,
  deliveryDiscountPercent: 0,
};
