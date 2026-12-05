import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import ModalShell from '../../components/common/ModalShell';
import RequiredMark from '../../components/common/RequiredMark';
import { formatAdminDateTime } from './formatters';
import { adminCan } from '../../services/platformAdmin';
import {
  decidePlanRequest,
  fetchPlanRequests,
  formatPlanPrice,
  PLAN_REQUEST_STATUS_STYLES,
  type PlanChangeRequest,
  type PlanChangeRequestStatus,
} from '../../services/platformBilling';
import { formatCentsAsCurrency } from '../../utils/money';

const formatDate = (iso: string | null): string => formatAdminDateTime(iso, '—');

const kindLabel: Record<PlanChangeRequest['kind'], string> = {
  upgrade: 'Upgrade',
  downgrade: 'Downgrade',
  change: 'Change',
};

const planLine = (plan: PlanChangeRequest['requested_plan'] | null): string => {
  if (!plan) return 'No plan';
  if (plan.price_cents === null || plan.currency === null || plan.interval === null) return plan.name;
  return `${plan.name} · ${formatPlanPrice(plan.price_cents, plan.currency, plan.interval, formatCentsAsCurrency)}`;
};

type Decision = { request: PlanChangeRequest; action: 'approve' | 'reject' };

/**
 * Merchants asking to move plan.
 *
 * Pending first. Approving moves the merchant at once through the same path
 * the Assign plan dialog uses; rejecting sends them the note. Both close the
 * request for good. A merchant who wants to try again files a new one.
 */
const AdminPlanRequestsView: React.FC = () => {
  const [rows, setRows] = useState<PlanChangeRequest[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [statuses, setStatuses] = useState<Array<{ value: PlanChangeRequestStatus; label: string }>>([]);
  const [filter, setFilter] = useState<PlanChangeRequestStatus | ''>('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const canManage = adminCan('platform.billing.manage');

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await fetchPlanRequests(filter || undefined);
      setRows(data.rows);
      setPendingCount(data.pending_count);
      setStatuses(data.statuses);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load plan requests.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const openDecision = (request: PlanChangeRequest, action: Decision['action']) => {
    setDecision({ request, action });
    setNote('');
    setDecisionError(null);
  };

  const runDecision = async () => {
    if (!decision) return;
    // A rejection is shown to the merchant, so it must say why.
    if (decision.action === 'reject' && note.trim() === '') {
      setDecisionError('Enter a reason. The merchant will see it.');
      return;
    }
    setBusy(true);
    setDecisionError(null);
    try {
      const result = await decidePlanRequest(decision.request.id, decision.action, note);
      setPendingCount(result.pending_count);
      setNotice(
        decision.action === 'approve'
          ? `${decision.request.merchant_name ?? 'The merchant'} is now on ${decision.request.requested_plan.name}.`
          : `Request from ${decision.request.merchant_name ?? 'the merchant'} rejected.`,
      );
      setDecision(null);
      await load();
    } catch (e) {
      setDecisionError(e instanceof Error ? e.message : 'Could not save the decision.');
    } finally {
      setBusy(false);
    }
  };

  const title = useMemo(
    () => (decision?.action === 'approve' ? `Approve move to ${decision.request.requested_plan.name}` : 'Reject this request'),
    [decision],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Plan requests</h1>
          <p className="text-[13px] text-slate-500">
            <span>Merchants asking to move plan.</span>{' '}
            <span>{pendingCount > 0 ? `${pendingCount} waiting for a decision.` : 'Nothing is waiting.'}</span>
          </p>
        </div>
        <label className="flex items-center gap-2 text-[12px] font-medium text-slate-600">
          Status
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as PlanChangeRequestStatus | '')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] text-slate-800"
          >
            <option value="">All</option>
            {statuses.map((status) => (
              <option key={status.value} value={status.value}>{status.label}</option>
            ))}
          </select>
        </label>
      </div>

      {notice && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12px] font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] font-medium text-rose-800">{error}</div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-6"><InlineLoader message="Loading requests…" /></div>
        ) : rows.length === 0 ? (
          <>
            <EmptyState message={filter === 'pending' ? 'No requests are waiting.' : 'No requests match this filter.'} />
            {/* One element, opted out of the sentence-case pass: split into
                spans, the pass capitalised the trailing "in". */}
            <p data-no-sentence-case="true" className="px-4 pb-6 text-center text-[11px] text-gray-400">
              Merchants file requests from Settings → Plan &amp; billing in their dashboard.
            </p>
          </>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-[12px]">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Merchant</th>
                  <th className="px-4 py-3">Request</th>
                  <th className="px-4 py-3">Note from merchant</th>
                  <th className="px-4 py-3">Filed</th>
                  <th className="px-4 py-3">Status</th>
                  {canManage && <th className="px-4 py-3 text-right">Decision</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((request) => (
                  <tr key={request.id} className="align-top">
                    <td className="px-4 py-3">
                      <Link to={`/admin/merchants/${request.tenant_id}`} className="font-semibold text-slate-900 hover:text-[#2548AB] hover:underline">
                        {request.merchant_name ?? request.tenant_id}
                      </Link>
                      {request.merchant_code && <p className="font-mono text-[11px] text-slate-400">{request.merchant_code}</p>}
                      {request.requested_by && <p className="text-[11px] text-slate-400">by {request.requested_by.name}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="mr-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                        {kindLabel[request.kind]}
                      </span>
                      <p className="mt-1 text-slate-500">{planLine(request.current_plan)}</p>
                      <p className="font-semibold text-slate-900">→ {planLine(request.requested_plan)}</p>
                    </td>
                    <td className="max-w-xs px-4 py-3 text-slate-600">
                      {request.merchant_note ? <span className="italic">“{request.merchant_note}”</span> : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(request.created_at)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${PLAN_REQUEST_STATUS_STYLES[request.status]}`}>
                        {request.status_label}
                      </span>
                      {request.status !== 'pending' && (
                        <p className="mt-1 text-[11px] text-slate-400">
                          {request.reviewed_by ? `${request.reviewed_by.name} · ` : ''}{formatDate(request.reviewed_at)}
                        </p>
                      )}
                      {request.decision_note && <p className="mt-1 max-w-xs text-[11px] text-slate-500">{request.decision_note}</p>}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
                        {request.status === 'pending' ? (
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => openDecision(request, 'reject')}
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-[12px] font-semibold text-slate-700 transition hover:border-rose-300 hover:text-rose-700"
                            >
                              Reject
                            </button>
                            <button
                              type="button"
                              onClick={() => openDecision(request, 'approve')}
                              className="rounded-lg bg-[#2548AB] px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#1e3b8f]"
                            >
                              Approve
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-300">Decided</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ModalShell
        open={decision !== null}
        title={title}
        subtitle={
          decision?.action === 'approve'
            ? `${decision.request.merchant_name ?? 'The merchant'} moves to ${decision.request.requested_plan.name} immediately. A running trial carries over; otherwise the new plan starts active with no trial.`
            : 'The merchant is told the request was not approved, with your reason.'
        }
        isBusy={busy}
        onClose={() => setDecision(null)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setDecision(null)}
              disabled={busy}
              className="rounded-xl border border-slate-200 px-4 py-2 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void runDecision()}
              disabled={busy}
              className={`rounded-xl px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-60 ${
                decision?.action === 'approve' ? 'bg-[#2548AB] hover:bg-[#1e3b8f]' : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {busy ? 'Saving…' : decision?.action === 'approve' ? 'Approve and move them' : 'Reject request'}
            </button>
          </>
        }
      >
        <label htmlFor="plan-decision-note" className="text-[12px] font-medium text-slate-700">
          {decision?.action === 'approve' ? (
            'Note to the merchant (optional)'
          ) : (
            <>
              Reason (the merchant will see this)<RequiredMark />
            </>
          )}
        </label>
        <textarea
          id="plan-decision-note"
          value={note}
          onChange={(e) => {
            setNote(e.target.value.slice(0, 1000));
            setDecisionError(null);
          }}
          rows={3}
          maxLength={1000}
          required={decision?.action === 'reject'}
          aria-invalid={decisionError !== null && decision?.action === 'reject' && note.trim() === ''}
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] text-slate-900 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
        />
        {decisionError && (
          <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-800">{decisionError}</p>
        )}
      </ModalShell>
    </div>
  );
};

export default AdminPlanRequestsView;
