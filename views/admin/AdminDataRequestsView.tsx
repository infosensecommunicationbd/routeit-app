import React, { useCallback, useEffect, useState } from 'react';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import ModalShell from '../../components/common/ModalShell';
import AdminPageHeader from './components/AdminPageHeader';
import { adminCan } from '../../services/platformAdmin';
import {
  DATA_REQUEST_STATUS_STYLES,
  fetchDataRequests,
  updateDataRequest,
  type DataRequestRow,
  type DataRequestStatus,
  type DataRequestsPayload,
} from '../../services/trustSafety';

import { formatAdminDateTime } from './formatters';

const formatDate = (iso: string | null): string => formatAdminDateTime(iso);

/**
 * The statutory clock, rendered so urgency reads at a glance.
 *
 * GDPR allows one month from receipt. A request three days from its deadline
 * and one three weeks away are different jobs, and a list sorted by arrival
 * would not say so.
 */
const Deadline: React.FC<{ request: DataRequestRow }> = ({ request }) => {
  if (request.days_remaining === null) {
    return <span className="text-[12px] text-slate-400">{formatDate(request.completed_at)}</span>;
  }

  const days = request.days_remaining;
  const overdue = days < 0;
  const urgent = days >= 0 && days <= 7;

  return (
    <span
      className={`text-[12px] font-semibold tabular-nums ${
        overdue ? 'text-rose-600' : urgent ? 'text-amber-600' : 'text-slate-600'
      }`}
    >
      {overdue ? `${Math.abs(days)}d overdue` : days === 0 ? 'Due today' : `${days}d left`}
    </span>
  );
};

const AdminDataRequestsView: React.FC = () => {
  const [data, setData] = useState<DataRequestsPayload | null>(null);
  const [status, setStatus] = useState<string>('open');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<DataRequestRow | null>(null);
  const [resolution, setResolution] = useState('');
  const [nextStatus, setNextStatus] = useState<DataRequestStatus>('completed');
  const [formError, setFormError] = useState('');

  const canManage = adminCan('platform.support.manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchDataRequests(status));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load data requests.');
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  const openEditor = (request: DataRequestRow) => {
    setEditing(request);
    setResolution(request.resolution_notes ?? '');
    setNextStatus(request.status === 'open' ? 'in_progress' : 'completed');
    setFormError('');
  };

  const submit = async () => {
    if (!editing || busy) return;

    if (nextStatus === 'rejected' && !resolution.trim()) {
      setFormError('Give a reason when rejecting — the requester is entitled to know why.');
      return;
    }

    setBusy(true);
    setFormError('');
    try {
      await updateDataRequest(editing.id, {
        status: nextStatus,
        resolution_notes: resolution.trim() || null,
      });
      await load();
      setEditing(null);
      setNotice(`${editing.reference} marked ${nextStatus.replace('_', ' ')}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not update the request.');
    } finally {
      setBusy(false);
    }
  };

  const requests = data?.requests ?? [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Operations"
        title="Data requests"
        description="Access, export, deletion, and correction requests. Each carries a 30-day statutory deadline from the day it arrived."
        actions={
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] font-medium text-slate-700 focus:border-slate-900 focus:outline-none"
          >
            <option value="open">Open</option>
            <option value="in_progress">In progress</option>
            <option value="completed">Completed</option>
            <option value="rejected">Rejected</option>
            <option value="all">All</option>
          </select>
        }
      />

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] font-medium text-emerald-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="text-[12px] font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[13px] font-medium text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="text-[12px] font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {(data?.overdue_count ?? 0) > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-semibold text-rose-800">
          {data?.overdue_count} request{data?.overdue_count === 1 ? ' is' : 's are'} past the statutory deadline.
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8">
            <InlineLoader message="Loading data requests…" />
          </div>
        ) : requests.length === 0 ? (
          <div className="p-8">
            <EmptyState
              message={status === 'open' ? 'No open data requests.' : 'No requests match this filter.'}
              hint={status === 'open' ? 'Requests arrive from the public form and are answered here.' : undefined}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Reference</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Requester</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Type</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Status</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Deadline</th>
                  {canManage && <th className="px-4 py-3" />}
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                  <tr
                    key={request.id}
                    className={`border-b border-slate-100 last:border-0 ${request.is_overdue ? 'bg-rose-50/40' : ''}`}
                  >
                    <td className="px-4 py-3 font-mono text-[12px] font-semibold text-slate-900">{request.reference}</td>
                    <td className="px-4 py-3">
                      <div className="text-[13px] text-slate-800">{request.requester_email}</div>
                      {request.requester_name && (
                        <div className="text-[11px] text-slate-500">{request.requester_name}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[13px] capitalize text-slate-700">{request.type}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${DATA_REQUEST_STATUS_STYLES[request.status]}`}
                      >
                        {request.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Deadline request={request} />
                      <div className="text-[10px] text-slate-400">{formatDate(request.due_at)}</div>
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => openEditor(request)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-50"
                        >
                          Handle
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ModalShell
        open={editing !== null}
        title={editing ? `${editing.reference} · ${editing.type}` : ''}
        subtitle={editing ? `From ${editing.requester_email}` : undefined}
        maxWidthClass="max-w-xl"
        isBusy={busy}
        onClose={() => setEditing(null)}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              disabled={busy}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void submit()}
              disabled={busy}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700 disabled:opacity-50"
            >
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {formError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
              {formError}
            </p>
          )}

          {editing?.details && (
            <div className="rounded-lg bg-slate-50 px-3 py-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">What they asked for</p>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-700">{editing.details}</p>
            </div>
          )}

          <div className="grid gap-3 text-[12px] sm:grid-cols-2">
            <div>
              <p className="text-slate-400">Received</p>
              <p className="font-medium text-slate-800">{formatDate(editing?.created_at ?? null)}</p>
            </div>
            <div>
              <p className="text-slate-400">Deadline</p>
              <p className="font-medium text-slate-800">{formatDate(editing?.due_at ?? null)}</p>
            </div>
            {editing?.requester_phone && (
              <div>
                <p className="text-slate-400">Phone</p>
                <p className="font-medium text-slate-800">{editing.requester_phone}</p>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="request-status" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Move to
            </label>
            <select
              id="request-status"
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as DataRequestStatus)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="in_progress">In progress</option>
              <option value="completed">Completed</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <div>
            <label htmlFor="request-notes" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              What was done
            </label>
            <textarea
              id="request-notes"
              rows={3}
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
              placeholder="Exported and emailed on 7 Sep; account and orders erased."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              This is the record that the request was handled. Required when rejecting.
            </p>
          </div>
        </div>
      </ModalShell>
    </div>
  );
};

export default AdminDataRequestsView;
