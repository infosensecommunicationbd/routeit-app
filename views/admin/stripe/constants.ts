/**
 * Chrome shared by the Stripe keys panels.
 *
 * Lifted out of the components rather than repeated, because the three cards
 * are the same card with different contents and a drifting input border
 * between them would look like a bug.
 */

export const inputClass =
  'w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#2548AB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

export const inputErrorClass =
  'w-full rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder-slate-400 transition focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200 dark:border-red-500/50 dark:bg-red-950/30 dark:text-slate-100';

export const labelClass =
  'mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300';

export const cardClass =
  'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900';

export const helpTextClass = 'mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400';

export const errorTextClass = 'mt-1.5 text-[11px] font-medium leading-relaxed text-red-600 dark:text-red-400';

/** The word an admin types to confirm going live. Checked server-side too. */
export const GO_LIVE_WORD = 'LIVE';
