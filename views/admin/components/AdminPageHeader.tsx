import React from 'react';

/**
 * Standard page header for platform console surfaces: eyebrow, title,
 * description, and an optional action slot on the right.
 *
 * Every admin view had been repeating this block with slightly different type
 * sizes and card padding, so the pages read as a set of near-misses rather
 * than one console. New console pages compose this instead.
 */
const AdminPageHeader: React.FC<{
  eyebrow: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  /** Small note under the description, e.g. the time zone times are shown in. */
  caption?: string;
}> = ({ eyebrow, title, description, actions, caption }) => (
  <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">{eyebrow}</p>
        <h2 className="mt-2 text-2xl font-bold text-slate-900">{title}</h2>
        {description && <p className="mt-2 max-w-2xl text-sm font-medium text-slate-600">{description}</p>}
        {caption && <p className="mt-1 text-xs text-slate-400">{caption}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  </header>
);

export default AdminPageHeader;
