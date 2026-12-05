import React from 'react';

export interface Delta {
  text: string;
  direction: boolean | null;
}

/** Returns a formatted delta respecting zero-handling rules.
 *  current=prev=0 → '—' neutral. current=0,prev>0 → '-100%' down.
 *  prev=0,current>0 → 'new' neutral. Otherwise percentage diff. */
export const computeDelta = (current: number, previous: number): Delta => {
  if (current === 0 && previous === 0) return { text: '-', direction: null };
  if (current === 0 && previous > 0) return { text: '-100%', direction: false };
  if (previous === 0 && current > 0) return { text: 'New', direction: null };
  const pct = ((current - previous) / previous) * 100;
  const rounded = Math.round(pct * 10) / 10;
  const sign = rounded > 0 ? '+' : '';
  return { text: `${sign}${rounded}%`, direction: rounded > 0 ? true : rounded < 0 ? false : null };
};

/* Vehicle Icons */
export const BikeIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) =>
  React.createElement('svg', { className, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' },
    React.createElement('circle', { cx: 5, cy: 17, r: 3 }), React.createElement('circle', { cx: 19, cy: 17, r: 3 }),
    React.createElement('path', { d: 'M12 17l-3-8h6l1 4' }), React.createElement('path', { d: 'M9 9l3-3 4 4' }));

export const CarIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) =>
  React.createElement('svg', { className, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' },
    React.createElement('path', { d: 'M5 17h14M5 17a2 2 0 01-2-2v-3a1 1 0 011-1h1l2-4h10l2 4h1a1 1 0 011 1v3a2 2 0 01-2 2M5 17a2 2 0 002 2h1a2 2 0 002-2M14 17a2 2 0 002 2h1a2 2 0 002-2' }),
    React.createElement('circle', { cx: 7.5, cy: 17, r: 1 }), React.createElement('circle', { cx: 16.5, cy: 17, r: 1 }));

export const VanIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) =>
  React.createElement('svg', { className, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' },
    React.createElement('rect', { x: 1, y: 6, width: 15, height: 11, rx: 1 }), React.createElement('path', { d: 'M16 9h3l3 4v4h-6V9z' }),
    React.createElement('circle', { cx: 6, cy: 17, r: 2 }), React.createElement('circle', { cx: 18, cy: 17, r: 2 }));

export const TruckIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) =>
  React.createElement('svg', { className, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' },
    React.createElement('rect', { x: 1, y: 3, width: 14, height: 12, rx: 1 }), React.createElement('path', { d: 'M15 8h4l3 3v4h-7V8z' }),
    React.createElement('circle', { cx: 5.5, cy: 18, r: 2.5 }), React.createElement('circle', { cx: 18.5, cy: 18, r: 2.5 }), React.createElement('path', { d: 'M8 18h7' }));
