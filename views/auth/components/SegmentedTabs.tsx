import React from 'react';

interface SegmentedTabsProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
  size?: 'md' | 'sm';
}

function SegmentedTabs<T extends string>({ value, onChange, options, size = 'md' }: SegmentedTabsProps<T>) {
  const containerCls =
    size === 'sm'
      ? 'flex gap-2 rounded-xl bg-slate-50 p-1'
      : 'grid grid-cols-2 rounded-2xl bg-slate-100 p-1.5';
  const buttonCls = (active: boolean) =>
    size === 'sm'
      ? `flex-1 rounded-lg px-3 py-2 text-xs font-black uppercase tracking-wider transition ${active ? 'bg-white text-[var(--dash-accent,#2548AB)] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`
      : `rounded-xl py-2.5 text-sm font-bold transition ${active ? 'bg-white text-[var(--dash-accent,#2548AB)] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`;

  return (
    // `data-segmented-tabs` + `data-active` are styling hooks the dark-mode
    // CSS uses to theme the track/active/inactive states (the bg-slate-*
    // classes alone don't read well on the dark auth card).
    <div className={containerCls} data-segmented-tabs="true">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          data-active={value === opt.value}
          className={buttonCls(value === opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export default SegmentedTabs;
