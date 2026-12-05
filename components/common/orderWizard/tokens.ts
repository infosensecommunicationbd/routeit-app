// Shared order-wizard design tokens.
//
// These Tailwind class-string constants are the single canonical home for the
// merchant advanced create-order wizard chrome. They were previously defined
// inline in `views/dashboard/orders/advancedCreate/constants.ts`; that file now
// re-exports every name below so all existing merchant imports keep resolving
// unchanged and the merchant renders identically. The merchant's current class
// strings are the source of truth and are reproduced here verbatim.
//
// NOTE (phase 2): the customer create-order wizard
// (`views/tenant/customer/dialogs/createOrder/constants.tsx`) has its OWN
// INPUT_CLASS / SELECT_CLASS / LABEL_CLASS / SECTION_CARD_CLASS whose class
// strings genuinely DIFFER from the merchant ones (e.g. rounded-xl vs
// rounded-lg, text-[13px] vs text-[15px]). Merging those would change customer
// rendering, so they are intentionally left in the customer constants file for
// this phase. A later phase can reconcile them here once both wizards share the
// same shell.

export const inputClass =
  'min-h-[40px] w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[15px] leading-5 text-gray-900 placeholder:text-gray-500 focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 transition-all dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400';
export const selectClass = `${inputClass} appearance-none pr-9`;
export const labelClass = 'mb-1 block text-[12px] font-semibold uppercase tracking-[0.12em] text-slate-900 dark:text-slate-100';
export const helperTextClass = 'mt-1 text-[12px] text-slate-500 dark:text-slate-400';
export const helperErrorTextClass = 'mt-1 text-[12px] font-medium text-red-500 dark:text-rose-300';
export const sectionCardClass = 'rounded-xl border border-gray-300 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/60';

export const secondaryButtonClass =
  'inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-200 bg-white px-3.5 text-[13px] font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-white';
export const accentButtonClass =
  'inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#2548AB]/20 bg-[#2548AB]/6 px-3.5 text-[13px] font-semibold text-[#2548AB] transition hover:border-[#2548AB]/30 hover:bg-[#2548AB]/10 disabled:cursor-not-allowed disabled:opacity-50 dark:!border-blue-500 dark:!bg-blue-600 dark:!text-white dark:hover:!bg-blue-500 dark:hover:!border-blue-400';
export const dashedAccentButtonClass =
  'inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#2548AB]/30 bg-[#2548AB]/6 px-3.5 text-[13px] font-semibold text-[#2548AB] transition hover:border-[#2548AB]/40 hover:bg-[#2548AB]/10 disabled:cursor-not-allowed disabled:opacity-50 dark:!border-blue-500 dark:!bg-blue-600 dark:!text-white dark:hover:!bg-blue-500 dark:hover:!border-blue-400';
export const dangerButtonClass =
  'inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 text-[13px] font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25';
export const primaryButtonClass =
  'inline-flex h-11 items-center justify-center gap-1.5 rounded-lg bg-[#2548AB] px-5 text-[15px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f] disabled:cursor-not-allowed disabled:opacity-50';
export const segmentedTrackClass = 'grid gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800';
export const segmentedButtonClass = 'inline-flex min-h-[36px] items-center justify-center rounded-md px-3 text-[13px] font-semibold transition dark:text-slate-300';
export const pillButtonClass = secondaryButtonClass;
