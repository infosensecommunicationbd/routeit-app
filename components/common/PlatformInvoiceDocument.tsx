import React from 'react';
import type { Invoice } from '../../services/platformBilling';
import { formatCentsAsCurrency } from '../../utils/money';

/**
 * A subscription invoice laid out as a document: the platform as issuer, the
 * merchant as bill-to, the period, the lines, the totals, and how to pay.
 *
 * Shared by the merchant's billing tab and the admin console, and sized for
 * an A4 / Letter page so the browser's Print → Save as PDF produces the file
 * a bookkeeper expects. Everything shown comes from the invoice payload —
 * both parties are snapshots the server took when it issued the invoice, so
 * this never reads live settings.
 */
export interface PlatformInvoiceDocumentProps {
  invoice: Invoice;
}

const formatDate = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

const joinAddress = (parts: Array<string | null | undefined>): string[] =>
  parts.map((p) => (p ?? '').trim()).filter((p) => p.length > 0);

const PlatformInvoiceDocument: React.FC<PlatformInvoiceDocumentProps> = ({ invoice }) => {
  const issuer = invoice.issuer;
  const billTo = invoice.bill_to;
  const money = (cents: number) => formatCentsAsCurrency(cents, invoice.currency);

  const issuerAddress = issuer
    ? joinAddress([
      issuer.address_line1,
      issuer.address_line2,
      [issuer.city, issuer.region, issuer.postal_code].filter(Boolean).join(', '),
      issuer.country,
    ])
    : [];

  const stamp = invoice.status === 'paid'
    ? { label: 'Paid', cls: 'border-emerald-500 text-emerald-600' }
    : invoice.status === 'void'
      ? { label: 'Void', cls: 'border-slate-400 text-slate-500' }
      : invoice.status === 'uncollectible'
        ? { label: 'Written off', cls: 'border-rose-400 text-rose-500' }
        : invoice.is_overdue
          ? { label: 'Overdue', cls: 'border-rose-500 text-rose-600' }
          : null;

  return (
    <article className="mx-auto w-full max-w-[210mm] bg-white p-8 text-[13px] leading-relaxed text-slate-800 shadow-sm print:max-w-none print:p-0 print:shadow-none sm:p-12">
      {/* Header */}
      <header className="flex flex-col gap-6 border-b border-slate-200 pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-2xl font-black tracking-tight text-slate-900">{issuer?.trade_name || 'Routeit'}</p>
          {issuer?.legal_name && issuer.legal_name !== issuer.trade_name && (
            <p className="text-[12px] text-slate-500">{issuer.legal_name}</p>
          )}
          <div className="mt-3 space-y-0.5 text-[12px] text-slate-600">
            {issuerAddress.map((line) => <p key={line}>{line}</p>)}
            {issuer?.email && <p>{issuer.email}</p>}
            {issuer?.phone && <p>{issuer.phone}</p>}
            {issuer?.website && <p>{issuer.website}</p>}
            {issuer?.tax_id && <p>Tax ID {issuer.tax_id}</p>}
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">Invoice</p>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900">{invoice.number}</p>
          <dl className="mt-3 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-[12px] sm:justify-end">
            <dt className="text-slate-500">Issued</dt>
            <dd className="font-semibold text-slate-800">{formatDate(invoice.issued_at ?? invoice.created_at)}</dd>
            <dt className="text-slate-500">Due</dt>
            <dd className={`font-semibold ${invoice.is_overdue ? 'text-rose-600' : 'text-slate-800'}`}>{formatDate(invoice.due_at)}</dd>
            {invoice.paid_at && (
              <>
                <dt className="text-slate-500">Paid</dt>
                <dd className="font-semibold text-emerald-700">{formatDate(invoice.paid_at)}</dd>
              </>
            )}
          </dl>
          {stamp && (
            <span className={`mt-3 inline-block rounded border-2 px-3 py-1 text-[12px] font-black uppercase tracking-[0.2em] ${stamp.cls}`}>
              {stamp.label}
            </span>
          )}
        </div>
      </header>

      {/* Parties */}
      <section className="grid grid-cols-1 gap-6 border-b border-slate-200 py-6 sm:grid-cols-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Bill to</p>
          <p className="mt-1 text-[14px] font-bold text-slate-900">{billTo?.name || invoice.merchant_name || invoice.tenant_id}</p>
          {billTo?.business_name && billTo.business_name !== billTo.name && (
            <p className="text-[12px] text-slate-500">{billTo.business_name}</p>
          )}
          <div className="mt-2 space-y-0.5 text-[12px] text-slate-600">
            {billTo?.address && billTo.address.split('\n').map((line, i) => <p key={`${i}-${line}`}>{line}</p>)}
            {billTo?.country && <p>{billTo.country}</p>}
            {billTo?.email && <p>{billTo.email}</p>}
            {billTo?.phone && <p>{billTo.phone}</p>}
            {billTo?.tax_id && <p>Tax ID {billTo.tax_id}</p>}
            {billTo?.tenant_code && <p className="text-slate-400">Account {billTo.tenant_code}</p>}
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Billing period</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-900">
            {invoice.period_start ? `${formatDate(invoice.period_start)} – ${formatDate(invoice.period_end)}` : 'One-off'}
          </p>
          {issuer?.terms_days !== undefined && issuer?.terms_days !== null && (
            <p className="mt-2 text-[12px] text-slate-500">Payment terms: {issuer.terms_days} days</p>
          )}
          <p className="text-[12px] text-slate-500">Currency: {invoice.currency}</p>
        </div>
      </section>

      {/* Lines */}
      <section className="py-6">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="border-b-2 border-slate-900 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th className="py-2 pr-3">Description</th>
              <th className="py-2 px-3 text-right">Qty</th>
              <th className="py-2 px-3 text-right">Unit</th>
              <th className="py-2 pl-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.line_items.map((line, index) => (
              <tr key={`${index}-${line.description}`} className="border-b border-slate-100">
                <td className="py-3 pr-3 text-slate-800">{line.description}</td>
                <td className="py-3 px-3 text-right text-slate-600">{line.quantity}</td>
                <td className="py-3 px-3 text-right text-slate-600">{money(line.unit_cents)}</td>
                <td className={`py-3 pl-3 text-right font-semibold ${line.amount_cents < 0 ? 'text-emerald-700' : 'text-slate-900'}`}>
                  {money(line.amount_cents)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 ml-auto w-full max-w-xs space-y-1.5 text-[13px]">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>{money(invoice.subtotal_cents)}</span>
          </div>
          {invoice.discount_cents > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Discount</span>
              <span>−{money(invoice.discount_cents)}</span>
            </div>
          )}
          {invoice.credit_cents > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Credit</span>
              <span>−{money(invoice.credit_cents)}</span>
            </div>
          )}
          <div className="flex justify-between border-t-2 border-slate-900 pt-2 text-[15px] font-black text-slate-900">
            <span>{invoice.status === 'paid' ? 'Total paid' : 'Total due'}</span>
            <span>{money(invoice.total_cents)}</span>
          </div>
          {invoice.payment_reference && (
            <p className="text-right text-[11px] text-slate-500">Payment reference {invoice.payment_reference}</p>
          )}
        </div>
      </section>

      {/* Payment and notes */}
      {(issuer?.payment_instructions || invoice.notes) && (
        <section className="space-y-3 border-t border-slate-200 pt-5 text-[12px] text-slate-600">
          {issuer?.payment_instructions && invoice.status !== 'paid' && invoice.status !== 'void' && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">How to pay</p>
              <p className="mt-1 whitespace-pre-line">{issuer.payment_instructions}</p>
            </div>
          )}
          {invoice.notes && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Notes</p>
              <p className="mt-1 whitespace-pre-line">{invoice.notes}</p>
            </div>
          )}
        </section>
      )}

      {issuer?.footer_note && (
        <footer className="mt-8 border-t border-slate-100 pt-4 text-center text-[11px] text-slate-400">
          {issuer.footer_note}
        </footer>
      )}
    </article>
  );
};

export default PlatformInvoiceDocument;
