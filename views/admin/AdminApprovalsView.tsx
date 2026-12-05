import React, { useCallback, useEffect, useState } from 'react';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import ModalShell from '../../components/common/ModalShell';
import AdminPageHeader from './components/AdminPageHeader';
import CreateMerchantModal from './lifecycle/CreateMerchantModal';
import { adminCan } from '../../services/platformAdmin';
import {
  decideMerchant,
  fetchPendingMerchants,
  type MerchantLifecycleRecord,
} from '../../services/merchantLifecycle';

import { formatAdminDateTime } from './formatters';

const formatDate = (iso: string | null): string => formatAdminDateTime(iso);

const AdminApprovalsView: React.FC = () => {
  const [merchants, setMerchants] = useState<MerchantLifecycleRecord[]>([]);
  const [approvalRequired, setApprovalRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [creating, setCreating] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<MerchantLifecycleRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const canManage = adminCan('platform.merchants.manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPendingMerchants();
      setMerchants(data.merchants);
      setApprovalRequired(data.approval_required);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the approval queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const approve = async (merchant: MerchantLifecycleRecord) => {
    setBusyId(merchant.id);
    setActionError('');
    try {
      await decideMerchant(merchant.id, 'approve');
      setMerchants((prev) => prev.filter((row) => row.id !== merchant.id));
      setNotice(`${merchant.name} approved and activated.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not approve.');
    } finally {
      setBusyId(null);
    }
  };

  const reject = async () => {
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setActionError('Give a reason — the applicant is told what it was.');
      return;
    }

    setBusyId(rejectTarget.id);
    setActionError('');
    try {
      await decideMerchant(rejectTarget.id, 'reject', rejectReason.trim());
      setMerchants((prev) => prev.filter((row) => row.id !== rejectTarget.id));
      setNotice(`${rejectTarget.name} rejected.`);
      setRejectTarget(null);
      setRejectReason('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not reject.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Merchants"
        title="Approval queue"
        description="New merchants awaiting a decision, and the place to create one directly."
        actions={
          canManage ? (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700"
            >
              Create merchant
            </button>
          ) : undefined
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

      {/* An empty queue means two very different things depending on this. */}
      {!loading && !approvalRequired && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] text-slate-600 shadow-sm">
          Signups are approved automatically, so this queue stays empty by design. Turn on merchant approval in
          platform settings to review new signups before they can operate.
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8">
            <InlineLoader message="Loading the approval queue…" />
          </div>
        ) : merchants.length === 0 ? (
          <div className="p-8">
            <EmptyState
              message="Nothing waiting for review."
              hint={approvalRequired ? 'New signups will appear here.' : undefined}
            />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {merchants.map((merchant) => (
              <li key={merchant.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-slate-900">{merchant.name}</p>
                  <p className="text-[12px] text-slate-500">
                    {merchant.contact_email ?? 'No contact email'}
                    <span className="font-mono text-slate-400"> · {merchant.code ?? merchant.id}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">Applied {formatDate(merchant.created_at)}</p>
                </div>

                {canManage && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyId === merchant.id}
                      onClick={() => void approve(merchant)}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === merchant.id}
                      onClick={() => {
                        setRejectTarget(merchant);
                        setRejectReason('');
                        setActionError('');
                      }}
                      className="rounded-lg border border-rose-200 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-600 transition hover:border-rose-400 disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <CreateMerchantModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(merchant, message) => {
          setCreating(false);
          setNotice(message ?? `${merchant.name} created.`);
        }}
      />

      <ModalShell
        open={rejectTarget !== null}
        title={rejectTarget ? `Reject ${rejectTarget.name}?` : ''}
        subtitle="They are told the reason, and the application is kept rather than deleted."
        isBusy={busyId !== null}
        onClose={() => setRejectTarget(null)}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              disabled={busyId !== null}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void reject()}
              disabled={busyId !== null}
              className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-rose-700 disabled:opacity-50"
            >
              Reject application
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {actionError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
              {actionError}
            </p>
          )}
          <div>
            <label htmlFor="reject-reason" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Reason
            </label>
            <textarea
              id="reject-reason"
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="What was wrong with the application."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>
        </div>
      </ModalShell>
    </div>
  );
};

export default AdminApprovalsView;
