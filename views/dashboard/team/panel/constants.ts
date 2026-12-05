// Canonical name of the immutable owner role. Used to gate owner-only
// guards (no demote, no remove, no role rename) instead of scattering the
// bare 'owner' string literal across the table, modal and role card.
export const OWNER_ROLE = 'owner';

export const INPUT_CLASS =
  'w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[12px] text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]';
export const LABEL_CLASS = 'block text-[11px] font-semibold text-gray-700 mb-1';

// Light mode: light tinted bg with the matching 700-shade text.
// Dark mode: translucent same-hue bg (handled by the dashboard CSS
// remap of bg-*-50) plus an explicit white text colour so the role
// label doesn't disappear into the bg tint.
export const ROLE_BADGE_PALETTE: string[] = [
  'bg-violet-50 text-violet-700 border-violet-200 dark:text-white',
  'bg-blue-50 text-blue-700 border-blue-200 dark:text-white',
  'bg-emerald-50 text-emerald-700 border-emerald-200 dark:text-white',
  'bg-cyan-50 text-cyan-700 border-cyan-200 dark:text-white',
  'bg-amber-50 text-amber-700 border-amber-200 dark:text-white',
  'bg-rose-50 text-rose-700 border-rose-200 dark:text-white',
  'bg-indigo-50 text-indigo-700 border-indigo-200 dark:text-white',
  'bg-teal-50 text-teal-700 border-teal-200 dark:text-white',
];

import type { TabDef } from './types';

export const TABS: TabDef[] = [
  { id: 'members', label: 'Members' },
  { id: 'roles', label: 'Roles & permissions' },
];
