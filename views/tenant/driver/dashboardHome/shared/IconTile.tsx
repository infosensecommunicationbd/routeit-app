import React from 'react';

export type TileColor =
  | 'blue' | 'emerald' | 'violet' | 'orange' | 'pink'
  | 'sky' | 'amber' | 'rose' | 'gray';

/**
 * Soft colored icon tile. The `-50` bg + `-600` text are auto-themed in dark
 * mode by the global overrides; the explicit `dark:` variants (using `/15`
 * opacity shades the globals don't touch) give a crisper glow where they win.
 */
const TILE: Record<TileColor, string> = {
  blue: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300',
  emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  violet: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300',
  orange: 'bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300',
  pink: 'bg-pink-50 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300',
  sky: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
  amber: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
  rose: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
  gray: 'bg-gray-100 text-gray-500 dark:bg-slate-700 dark:text-slate-300',
};

export const IconTile: React.FC<{
  color: TileColor;
  className?: string;
  children: React.ReactNode;
}> = ({ color, className = 'h-10 w-10', children }) => (
  <div className={`flex shrink-0 items-center justify-center rounded-xl ${TILE[color]} ${className}`}>
    {children}
  </div>
);

export default IconTile;
