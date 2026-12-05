import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import ModalShell from '../../components/common/ModalShell';
import AdminPageHeader from './components/AdminPageHeader';
import { ADMIN_TIMES_CAPTION, formatAdminDateTime } from './formatters';
import { formatCentsAsCurrency } from '../../utils/money';
import { adminCan } from '../../services/platformAdmin';
import {
  fetchInvoices,
  updateInvoice,
  INVOICE_STATUS_STYLES,
  type Invoice,
  type InvoicesPayload,
} from '../../services/platformBilling';

const formatDate = (iso: string | null): string => formatAdminDateTime(iso);

const AdminInvoicesView: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<InvoicesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState(searchParams.get('status') ?? '');
  const [overdueOnly, setOverdueOnly] = useState(searchParams.get('overdue') === '1');
  const [payTarget, setPayTarget] = useState<Invoice | null>(null);
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const canManage = adminCan('platform.billing.manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchInvoices({ status: status || undefined, overdue: overdueOnly, page }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load invoices.');
    } finally {
      setLoading(false);
    }
  }, [status, overdueOnly, page]);

  useEffect(() => {
    void load();
  }, [load]);

  // Keep the URL in step so an overdue link from the revenue page survives a
  // reload and can be shared with whoever chases payment.
  useEffect(() => {
    const next = new URLSearchParams();
    if (status) next.set('status', status);
    if (overdueOnly) next.set('overdue', '1');
    setSearchParams(next, { replace: true });
  }, [status, overdueOnly, setSearchParams]);

  const runAction = async (invoice: Invoice, action: 'issue' | 'void' | 'uncollectible') => {
    setBusy(true);
    setActionError('');
    try {
      const updated = await updateInvoice(invoice.id, { action });
      setData((prev) =>
        prev ? { ...prev, invoices: prev.invoices.map((row) => (row.id === updated.id ? updated : row)) } : prev,
      );
      setNotice(`Invoice ${updated.number} ${action === 'issue' ? 'issued' : action === 'void' ? 'voided' : 'written off'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  };

  const recordPayment = async () => {
    if (!payTarget) return;
    setBusy(true);
    setActionError('');
    try {
      const updated = await updateInvoice(payTarget.id, {
        action: 'mark_paid',
        payment_reference: reference.trim() || null,
      });
      setData((prev) =>
        prev ? { ...prev, invoices: prev.invoices.map((row) => (row.id === updated.id ? updated : row)) } : prev,
      );
      setNotice(`Payment recorded for ${updated.number}.`);
      setPayTarget(null);
      setReference('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not record the payment.');
    } finally {
      setBusy(false);
    }
  };

  const invoices = data?.invoices ?? [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Revenue"
        title="Invoices"
        caption={ADMIN_TIMES_CAPTION}
        description="Subscription charges raised against merchants. Payment is recorded here by an admin — card collection is not wired up yet."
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

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-5 py-3">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] font-medium text-slate-700 focus:border-slate-900 focus:outline-none"
          >
            <option value="">All statuses</option>
            {(data?.statuses ?? []).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => {
                setOverdueOnly(e.target.checked);
                setPage(1);
              }}
              className="rounded border-slate-300"
            />
            Overdue only
          </label>
        </div>

        {loading ? (
          <div className="p-8">
            <InlineLoader message="Loading invoices…" />
          </div>
        ) : invoices.length === 0 ? (
          <div className="p-8">
            <EmptyState
              message="No invoices yet."
              hint="Invoices are raised from a merchant's subscription once they are on a plan."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Invoice</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Merchant</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Status</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Total</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Due</th>
                  {canManage && <th className="px-4 py-3" />}
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">
                      <Link
                        to={`/admin/invoice/${invoice.id}`}
                        target="_blank"
                        rel="noopener"
                        className="font-mono text-[13px] font-semibold text-slate-900 hover:text-[#2548AB] hover:underline"
                        title="Open the invoice document"
                      >
                        {invoice.number}
                      </Link>
                      {invoice.period_start && (
                        <div className="text-[11px] text-slate-400">
                          {formatDate(invoice.period_start)} – {formatDate(invoice.period_end)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[13px] text-slate-700">
                      {invoice.merchant_name ?? <span className="font-mono text-slate-400">{invoice.tenant_id}</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${INVOICE_STATUS_STYLES[invoice.status]}`}
                      >
                        {invoice.status_label}
                      </span>
                      {invoice.is_overdue && (
                        <div className="mt-0.5 text-[11px] font-semibold text-rose-600">Overdue</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-900">
                      {formatCentsAsCurrency(invoice.total_cents, invoice.currency)}
                      {invoice.discount_cents > 0 && (
                        <div className="text-[11px] text-emerald-600">
                          −{formatCentsAsCurrency(invoice.discount_cents, invoice.currency)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-[12px] text-slate-500">
                      {invoice.status === 'paid' ? `Paid ${formatDate(invoice.paid_at)}` : formatDate(invoice.due_at)}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap justify-end gap-2">
                          {invoice.status === 'draft' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void runAction(invoice, 'issue')}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-400 disabled:opacity-40"
                            >
                              Issue
                            </button>
                          )}
                          {(invoice.status === 'draft' || invoice.status === 'open') && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setPayTarget(invoice);
                                  setReference('');
                                  setActionError('');
                                }}
                                className="rounded-lg border border-emerald-200 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:border-emerald-400 disabled:opacity-40"
                              >
                                Record payment
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void runAction(invoice, 'void')}
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 transition hover:border-slate-400 disabled:opacity-40"
                              >
                                Void
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {data && data.meta.last_page > 1 && (
        <div className="flex items-center justify-between gap-3 text-[12px] font-medium text-slate-600">
          <span>
            Page {data.meta.current_page} of {data.meta.last_page} · {data.meta.total} invoices
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold transition hover:border-slate-400 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= data.meta.last_page || loading}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold transition hover:border-slate-400 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      <ModalShell
        open={payTarget !== null}
        title={payTarget ? `Record payment for ${payTarget.number}` : ''}
        subtitle={
          payTarget
            ? `${formatCentsAsCurrency(payTarget.total_cents, payTarget.currency)} from ${payTarget.merchant_name ?? payTarget.tenant_id}`
            : undefined
        }
        isBusy={busy}
        onClose={() => setPayTarget(null)}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPayTarget(null)}
              disabled={busy}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void recordPayment()}
              disabled={busy}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700 disabled:opacity-50"
            >
              {busy ? 'Recording…' : 'Record payment'}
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
            <label htmlFor="payment-reference" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Payment reference
            </label>
            <input
              id="payment-reference"
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Bank reference, transfer id, cheque number…"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Optional, but it is what makes this record reconcilable later.
            </p>
          </div>
        </div>
      </ModalShell>
    </div>
  );
};

export default AdminInvoicesView;
