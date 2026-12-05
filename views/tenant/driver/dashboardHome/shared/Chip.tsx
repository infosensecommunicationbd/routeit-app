import React from 'react';

export type ChipTone = 'emerald' | 'blue' | 'amber' | 'violet' | 'rose' | 'gray';

/**
 * Small status / demand chip. Uses `/10` + `/15` opacity backgrounds (not in
 * the global dark-override list) so the `dark:` variant wins for a crisp tint.
 */
const CHIP: Record<ChipTone, string> = {
  emerald: 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  blue: 'bg-blue-500/10 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  amber: 'bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  violet: 'bg-violet-500/10 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  rose: 'bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  gray: 'bg-gray-500/10 text-gray-600 dark:bg-slate-500/20 dark:text-slate-300',
};

export const Chip: React.FC<{
  tone: ChipTone;
  className?: string;
  children: React.ReactNode;
}> = ({ tone, className = '', children }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${CHIP[tone]} ${className}`}
  >
    {children}
  </span>
);

export default Chip;
