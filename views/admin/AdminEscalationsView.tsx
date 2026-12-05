import React, { useCallback, useEffect, useState } from 'react';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import AdminPageHeader from './components/AdminPageHeader';
import DegradedNotice from './components/DegradedNotice';
import { formatCentsAsCurrency } from '../../utils/money';
import {
  fetchRefundQueue,
  fetchVerificationQueue,
  type RefundQueue,
  type VerificationQueue,
} from '../../services/trustSafety';

type Tab = 'refunds' | 'verification';

import { formatAdminDateTime } from './formatters';

const formatDate = (iso: string | null): string => formatAdminDateTime(iso);

/** How long something has been sitting. The number that matters in a queue. */
const waitingFor = (iso: string | null): string => {
  if (!iso) return '';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (Number.isNaN(days) || days < 0) return '';
  if (days === 0) return 'today';
  return `${days}d waiting`;
};

const AdminEscalationsView: React.FC = () => {
  const [tab, setTab] = useState<Tab>('refunds');
  const [refunds, setRefunds] = useState<RefundQueue | null>(null);
  const [verification, setVerification] = useState<VerificationQueue | null>(null);
  const [refundStatus, setRefundStatus] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'refunds') {
        setRefunds(await fetchRefundQueue(refundStatus));
      } else {
        setVerification(await fetchVerificationQueue());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the queue.');
    } finally {
      setLoading(false);
    }
  }, [tab, refundStatus]);

  useEffect(() => {
    void load();
  }, [load]);

  const degraded = tab === 'refunds' ? refunds?.degraded : verification?.degraded;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Operations"
        title="Escalations"
        description="Refunds and driver verification across every merchant. These are read-only — merchants resolve their own, and this is where the platform sees what they have not."
        actions={
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 p-0.5">
            {(['refunds', 'verification'] as Tab[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setTab(option)}
                aria-pressed={tab === option}
                className={`rounded-md px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
                  tab === option ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        }
      />

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[13px] font-medium text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="text-[12px] font-semibold underline">
            Retry
          </button>
        </div>
      )}

      <DegradedNotice degraded={degraded} />

      {tab === 'refunds' ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
            <h3 className="text-sm font-bold text-slate-900">Refund requests</h3>
            <select
              value={refundStatus}
              onChange={(e) => setRefundStatus(e.target.value)}
              aria-label="Filter refunds by status"
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] font-medium text-slate-700 focus:border-slate-900 focus:outline-none"
            >
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="all">All</option>
            </select>
          </div>

          {loading ? (
            <div className="p-8">
              <InlineLoader message="Gathering refunds from every merchant…" />
            </div>
          ) : (refunds?.refunds.length ?? 0) === 0 ? (
            <div className="p-8">
              <EmptyState
                message={refundStatus === 'pending' ? 'No refunds waiting.' : 'No refunds match this filter.'}
                hint={refundStatus === 'pending' ? 'Merchants are keeping up.' : undefined}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left">
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Merchant</th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Order</th>
                    <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Amount</th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Reason</th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Origin</th>
                    <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Raised</th>
                  </tr>
                </thead>
                <tbody>
                  {(refunds?.refunds ?? []).map((refund) => (
                    <tr key={`${refund.tenant_id}-${refund.id}`} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-3">
                        <span className="font-semibold text-slate-900">{refund.merchant_name}</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[12px] text-slate-500">#{refund.order_id}</td>
                      <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-900">
                        {formatCentsAsCurrency(refund.amount_cents, refund.currency)}
                      </td>
                      <td className="px-4 py-3 text-[13px] text-slate-700">
                        {refund.reason}
                        {refund.notes && <div className="text-[11px] text-slate-400">{refund.notes}</div>}
                      </td>
                      <td className="px-4 py-3">
                        {/* A customer-initiated request the merchant has not
                            actioned is the one that escalates. */}
                        {refund.requested_by_customer ? (
                          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                            Customer
                          </span>
                        ) : (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Merchant
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-[12px] text-slate-500">
                        {formatDate(refund.created_at)}
                        <div className="text-[11px] text-amber-600">{waitingFor(refund.created_at)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-4">
          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
              <InlineLoader message="Gathering verification queues…" />
            </div>
          ) : (
            <>
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 px-5 py-3">
                  <h3 className="text-sm font-bold text-slate-900">Vehicles awaiting review</h3>
                  <p className="mt-0.5 text-[12px] text-slate-500">A pending vehicle stops the driver driving.</p>
                </div>
                {(verification?.drivers.length ?? 0) === 0 ? (
                  <div className="p-8">
                    <EmptyState message="No vehicles waiting for review." />
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {(verification?.drivers ?? []).map((driver) => (
                      <li key={`${driver.tenant_id}-${driver.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-slate-900">{driver.name}</p>
                          <p className="text-[12px] text-slate-500">
                            {driver.merchant_name}
                            {driver.vehicle_model && <span> · {driver.vehicle_model}</span>}
                            {driver.vehicle_plate && <span className="font-mono"> · {driver.vehicle_plate}</span>}
                          </p>
                        </div>
                        <span className="text-[11px] text-amber-600">{waitingFor(driver.created_at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 px-5 py-3">
                  <h3 className="text-sm font-bold text-slate-900">Payout destinations awaiting verification</h3>
                  <p className="mt-0.5 text-[12px] text-slate-500">
                    An unverified account stops the driver being paid. Account numbers are masked to their last four
                    digits — the rest never leaves the merchant's database.
                  </p>
                </div>
                {(verification?.bank_accounts.length ?? 0) === 0 ? (
                  <div className="p-8">
                    <EmptyState message="No payout destinations waiting." />
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {(verification?.bank_accounts ?? []).map((account) => (
                      <li key={`${account.tenant_id}-${account.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                        <div className="min-w-0">
                          <p className="font-mono text-[13px] font-semibold text-slate-900">{account.masked}</p>
                          <p className="text-[12px] text-slate-500">
                            {account.merchant_name} · driver #{account.driver_id}
                            {account.type && <span> · {account.type}</span>}
                          </p>
                        </div>
                        <span className="text-[11px] text-amber-600">{waitingFor(account.created_at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminEscalationsView;
