import React from 'react';
import { InfoTooltip } from './InfoHint';
import RequiredMark from './RequiredMark';

export const CompactSectionHeader: React.FC<{
  title: string;
  icon: React.ReactNode;
  iconTone: string;
  info?: string;
  badge?: string;
  actions?: React.ReactNode;
  collapsed?: boolean;
  onToggle?: () => void;
  required?: boolean;
}> = ({ title, icon, iconTone, info, badge, actions, collapsed, onToggle, required }) => {
  const isCollapsible = onToggle !== undefined;
  const headerContent = (
    <div className="flex min-w-0 items-center gap-2">
      <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${iconTone} [&_svg]:h-3.5 [&_svg]:w-3.5`}>{icon}</div>
      <h2 className="text-xs font-bold text-slate-900 dark:text-slate-100">{title}{required ? <RequiredMark /> : null}</h2>
      {info ? <InfoTooltip text={info} /> : null}
      {badge ? (
        <span className="rounded-full bg-slate-100 px-1.5 py-px text-[9px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">{badge}</span>
      ) : null}
    </div>
  );

  return (
    <div className={`${collapsed ? '' : 'mb-2'} flex items-center justify-between gap-2`}>
      {isCollapsible ? (
        <button type="button" onClick={onToggle} className="flex min-w-0 flex-1 items-center justify-between gap-2">
          {headerContent}
          <svg className={`h-4 w-4 shrink-0 text-slate-500 transition-transform dark:text-slate-400 ${collapsed ? '' : 'rotate-180'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m19 9-7 7-7-7" />
          </svg>
        </button>
      ) : (
        headerContent
      )}
      {actions && !collapsed ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
    </div>
  );
};

export default CompactSectionHeader;
