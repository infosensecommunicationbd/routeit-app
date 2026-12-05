import React from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../../../../../../components/common/EmptyState';
import { INVOICE_STATUS_STYLES, type Invoice } from '../../../../../../services/platformBilling';
import { formatCentsAsCurrency } from '../../../../../../utils/money';
import { formatDate } from '../helpers';

interface InvoicesTableProps {
  invoices: Invoice[];
}

/**
 * What the platform has billed this merchant. Read-only: payment is
 * recorded by Routeit, and the reference shows once it has been.
 */
export const InvoicesTable: React.FC<InvoicesTableProps> = ({ invoices }) => (
  <section>
    <div className="mb-3">
      <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Invoices from Routeit</h3>
      <p className="text-[12px] text-gray-500 dark:text-slate-400">Your subscription invoices. These are separate from the invoices you send your own customers.</p>
    </div>
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
      {invoices.length === 0 ? (
        <EmptyState message="No invoices yet." hint="Your first invoice appears here once your trial ends or your plan is billed." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-[12px]">
            <thead className="bg-gray-50 text-left text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:bg-slate-800/60 dark:text-slate-500">
              <tr>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Due</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
              {invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td className="px-4 py-3 font-semibold text-gray-800 dark:text-slate-200">
                    {/* The document opens in its own tab so Print / Save as
                        PDF never leaves the settings page behind. */}
                    <Link
                      to={`/billing/invoice/${invoice.id}`}
                      target="_blank"
                      rel="noopener"
                      className="text-[#2548AB] hover:underline dark:text-blue-300"
                      // An identifier, not prose: "AMWHIE3V-0004" read as
                      // "Amwhie3v-0004" once sentence-cased.
                      data-no-sentence-case="true"
                    >
                      {invoice.number}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-slate-300">
                    {invoice.period_start ? `${formatDate(invoice.period_start)} – ${formatDate(invoice.period_end)}` : '—'}
                  </td>
                  <td className={`px-4 py-3 ${invoice.is_overdue ? 'font-semibold text-rose-600' : 'text-gray-600 dark:text-slate-300'}`}>
                    {formatDate(invoice.due_at)}
                    {invoice.is_overdue && ' · overdue'}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-gray-900 dark:text-white">
                    {formatCentsAsCurrency(invoice.total_cents, invoice.currency)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${INVOICE_STATUS_STYLES[invoice.status]}`}>
                      {invoice.status_label}
                    </span>
                    {invoice.paid_at && (
                      <span className="ml-2 text-[11px] text-gray-400 dark:text-slate-500">paid {formatDate(invoice.paid_at)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  </section>
);
