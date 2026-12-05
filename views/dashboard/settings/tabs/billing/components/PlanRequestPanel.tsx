import React from 'react';
import { PLAN_REQUEST_STATUS_STYLES, type PlanChangeRequest } from '../../../../../../services/platformBilling';
import { formatDate } from '../helpers';

interface PlanRequestPanelProps {
  open: PlanChangeRequest | null;
  history: PlanChangeRequest[];
  busy: boolean;
  canManage: boolean;
  onWithdraw: (requestId: number) => void;
}

const kindLabel = (kind: PlanChangeRequest['kind']): string =>
  kind === 'upgrade' ? 'Upgrade' : kind === 'downgrade' ? 'Downgrade' : 'Plan change';

/**
 * The request waiting on a decision, and the ones already decided.
 *
 * Renders nothing when there is nothing to say: no banner announcing the
 * absence of a request.
 */
export const PlanRequestPanel: React.FC<PlanRequestPanelProps> = ({ open, history, busy, canManage, onWithdraw }) => {
  const decided = history.filter((request) => request.status !== 'pending');
  if (!open && decided.length === 0) return null;

  return (
    <section className="space-y-3">
      {open && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900/60 dark:bg-amber-950/30">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                {kindLabel(open.kind)} request under review
              </p>
              <h3 className="mt-1 text-base font-bold text-gray-900 dark:text-white">
                {open.current_plan ? `${open.current_plan.name} → ${open.requested_plan.name}` : `Move to ${open.requested_plan.name}`}
              </h3>
              <p className="mt-1 text-[12px] text-amber-800 dark:text-amber-200">
                Sent {formatDate(open.created_at)}. We will let you know here and by notification once it is decided.
              </p>
              {open.merchant_note && (
                <p className="mt-2 rounded-lg bg-white/70 px-3 py-2 text-[12px] italic text-gray-700 dark:bg-slate-900/50 dark:text-slate-300">
                  “{open.merchant_note}”
                </p>
              )}
            </div>
            {canManage && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onWithdraw(open.id)}
                className="shrink-0 rounded-xl border border-amber-300 bg-white px-4 py-2 text-[12px] font-semibold text-amber-800 transition hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 disabled:opacity-60 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-slate-800"
              >
                Withdraw request
              </button>
            )}
          </div>
        </div>
      )}

      {decided.length > 0 && (
        <details className="group rounded-xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <summary className="cursor-pointer list-none px-5 py-3 text-[12px] font-semibold text-gray-600 marker:hidden dark:text-slate-300">
            <span className="inline-flex items-center gap-2">
              <svg className="h-3.5 w-3.5 transition group-open:rotate-90" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
              Previous requests ({decided.length})
            </span>
          </summary>
          <ul className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-slate-800 dark:border-slate-800">
            {decided.map((request) => (
              <li key={request.id} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[13px] font-medium text-gray-800 dark:text-slate-200">
                    {request.current_plan ? `${request.current_plan.name} → ${request.requested_plan.name}` : `Move to ${request.requested_plan.name}`}
                  </p>
                  <p className="text-[11px] text-gray-400 dark:text-slate-500">
                    {formatDate(request.reviewed_at ?? request.created_at)}
                    {request.decision_note && ` · ${request.decision_note}`}
                  </p>
                </div>
                <span className={`w-fit rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${PLAN_REQUEST_STATUS_STYLES[request.status]}`}>
                  {request.status_label}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
};
