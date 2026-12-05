import React, { useState } from 'react';
import type { AuditLogEntry } from '../../../services/platformAdmin';
import { formatAdminDateTime } from '../formatters';

/**
 * Category colour. Semantic rather than decorative — an operator scanning the
 * log is usually looking for one kind of action, and the stripe answers "which
 * kind" before the text is read.
 */
const CATEGORY_STYLES: Record<string, { chip: string; stripe: string }> = {
  merchants: { chip: 'bg-blue-50 text-blue-700', stripe: 'bg-blue-400' },
  payouts: { chip: 'bg-emerald-50 text-emerald-700', stripe: 'bg-emerald-400' },
  settings: { chip: 'bg-amber-50 text-amber-700', stripe: 'bg-amber-400' },
  content: { chip: 'bg-violet-50 text-violet-700', stripe: 'bg-violet-400' },
  support: { chip: 'bg-cyan-50 text-cyan-700', stripe: 'bg-cyan-400' },
  team: { chip: 'bg-rose-50 text-rose-700', stripe: 'bg-rose-400' },
};

const FALLBACK_STYLE = { chip: 'bg-slate-100 text-slate-600', stripe: 'bg-slate-300' };

const formatTimestamp = (iso: string | null): string => formatAdminDateTime(iso);

/** Render one side of a diff as `key: value` lines. */
const DiffColumn: React.FC<{ label: string; values: Record<string, unknown> | undefined }> = ({ label, values }) => (
  <div>
    <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
    {values && Object.keys(values).length > 0 ? (
      <dl className="space-y-0.5">
        {Object.entries(values).map(([key, value]) => (
          <div key={key} className="flex gap-2 font-mono text-[11px]">
            <dt className="shrink-0 text-slate-400">{key}</dt>
            <dd className="min-w-0 break-all text-slate-700">
              {value === null || value === undefined ? '-' : JSON.stringify(value)}
            </dd>
          </div>
        ))}
      </dl>
    ) : (
      <p className="text-[11px] text-slate-400">-</p>
    )}
  </div>
);

const AuditEntryRow: React.FC<{ entry: AuditLogEntry }> = ({ entry }) => {
  const [open, setOpen] = useState(false);
  const style = CATEGORY_STYLES[entry.category] ?? FALLBACK_STYLE;
  const hasDetail = Boolean(entry.changes || entry.ip_address || entry.target.id);

  return (
    <li className="relative">
      <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${style.stripe}`} />
      <div className="py-3 pl-5 pr-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${style.chip}`}>
                {entry.action_label}
              </span>
              {entry.tenant_id && (
                <span className="font-mono text-[11px] text-slate-400">{entry.tenant_id}</span>
              )}
            </div>
            <p className="mt-1 text-[13px] font-medium text-slate-800">{entry.summary}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {entry.actor.name ?? 'Unknown admin'}
              {entry.actor.email && <span className="text-slate-400"> · {entry.actor.email}</span>}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <time className="text-[11px] tabular-nums text-slate-400">{formatTimestamp(entry.created_at)}</time>
            {hasDetail && (
              <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                aria-expanded={open}
                className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 transition hover:border-slate-400 hover:text-slate-700"
              >
                {open ? 'Less' : 'Details'}
              </button>
            )}
          </div>
        </div>

        {open && hasDetail && (
          <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50 p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <DiffColumn label="Before" values={entry.changes?.before} />
              <DiffColumn label="After" values={entry.changes?.after} />
            </div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-200 pt-2 font-mono text-[11px] text-slate-400">
              {entry.target.type && (
                <span>
                  target: {entry.target.type}
                  {entry.target.id ? ` #${entry.target.id}` : ''}
                  {entry.target.label ? ` (${entry.target.label})` : ''}
                </span>
              )}
              {entry.actor.role && <span>role: {entry.actor.role}</span>}
              {entry.ip_address && <span>ip: {entry.ip_address}</span>}
            </div>
          </div>
        )}
      </div>
    </li>
  );
};

export default AuditEntryRow;
