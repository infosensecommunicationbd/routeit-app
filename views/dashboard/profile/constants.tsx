import React from 'react';
import SharedToggleSwitch from '../../../components/common/ToggleSwitch';

/* ------------------------------------------------------------------ */
/*  Consistent style tokens                                            */
/* ------------------------------------------------------------------ */

export const inputCls = 'w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-[12px] text-gray-700 placeholder:text-gray-500 focus:border-[#2548AB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2548AB]/20 transition-colors';
export const labelCls = 'mb-1 block text-[11px] font-semibold tracking-wide text-gray-400';
export const btnPrimary = 'rounded-xl bg-[#2548AB] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#1a3278] transition-colors';
export const btnGhost = 'rounded-xl px-4 py-2 text-[12px] font-medium text-gray-700 hover:bg-gray-100 transition-colors';
export const btnOutline = 'rounded-xl border border-gray-200 px-4 py-2 text-[12px] font-medium text-gray-700 hover:bg-gray-50 transition-colors';
export const btnDanger = 'rounded-xl bg-red-600 px-4 py-2 text-[12px] font-medium text-white hover:bg-red-700 transition-colors';
export const sectionIcon = 'flex h-7 w-7 items-center justify-center rounded-lg bg-gray-100 text-gray-500';
export const sectionTitle = 'text-[13px] font-semibold text-gray-900';
export const subTitle = 'text-[12px] font-semibold text-gray-800';
export const bodyText = 'text-[12px] text-gray-600';
export const helpText = 'text-xs text-gray-500';
export const feedbackOk = 'flex items-center gap-1.5 text-xs font-medium text-emerald-600';
export const feedbackErr = 'text-xs font-medium text-red-500';
export const checkIcon = React.createElement('svg', { className: 'w-3.5 h-3.5', fill: 'none', stroke: 'currentColor', strokeWidth: 2, viewBox: '0 0 24 24' },
  React.createElement('path', { strokeLinecap: 'round', strokeLinejoin: 'round', d: 'M4.5 12.75l6 6 9-13.5' }));

/* ------------------------------------------------------------------ */
/*  Toggle Switch                                                      */
/* ------------------------------------------------------------------ */

export const ToggleSwitch: React.FC<{
  enabled: boolean;
  onChange: (val: boolean) => void;
  label: string;
  description?: string;
}> = ({ enabled, onChange, label, description }) => (
  <div className="flex items-center justify-between py-2.5">
    <div>
      <p className="text-[12px] font-medium text-gray-700">{label}</p>
      {description && <p className={`${helpText} mt-0.5`}>{description}</p>}
    </div>
    <SharedToggleSwitch checked={enabled} onChange={onChange} label={label} />
  </div>
);
