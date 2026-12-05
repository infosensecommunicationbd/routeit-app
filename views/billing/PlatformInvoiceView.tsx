import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import InlineLoader from '../../components/common/InlineLoader';
import PlatformInvoiceDocument from '../../components/common/PlatformInvoiceDocument';
import { fetchInvoice, type Invoice } from '../../services/platformBilling';
import { fetchMerchantInvoice } from '../../services/merchantBilling';

/**
 * A subscription invoice on its own page: no sidebar, no console chrome, so
 * the browser's Print (and Save as PDF) gets the document and nothing else.
 *
 * One view for both readers. The merchant reaches it from Plan & billing and
 * may only open their own invoices (the API enforces that); the platform
 * admin reaches it from the invoices list. The toolbar is hidden in print.
 */
export interface PlatformInvoiceViewProps {
  audience: 'merchant' | 'admin';
}

const PlatformInvoiceView: React.FC<PlatformInvoiceViewProps> = ({ audience }) => {
  const { id } = useParams<{ id: string }>();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const invoiceId = Number(id);
    if (!Number.isInteger(invoiceId) || invoiceId <= 0) {
      setError('That invoice link is not valid.');
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    (audience === 'admin' ? fetchInvoice(invoiceId) : fetchMerchantInvoice(invoiceId))
      .then((result) => { if (!cancelled) setInvoice(result); })
      .catch((err: unknown) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load the invoice.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [audience, id]);

  useEffect(() => {
    if (invoice) document.title = `Invoice ${invoice.number}`;
  }, [invoice]);

  const backTo = audience === 'admin' ? '/admin/invoices' : '/dashboard/settings?tab=billing';

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white">
      <div className="mx-auto flex w-full max-w-[210mm] items-center justify-between gap-3 px-4 py-4 print:hidden">
        <Link to={backTo} className="text-[12px] font-semibold text-slate-600 hover:text-slate-900">
          ← Back to {audience === 'admin' ? 'invoices' : 'plan & billing'}
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          disabled={!invoice}
          className="rounded-lg bg-[#2548AB] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[#1e3b8f] disabled:opacity-50"
        >
          Print or save as PDF
        </button>
      </div>

      <div className="px-4 pb-10 print:p-0">
        {loading ? (
          <div className="mx-auto max-w-[210mm] rounded-xl bg-white p-10">
            <InlineLoader message="Loading invoice…" />
          </div>
        ) : error || !invoice ? (
          <div className="mx-auto max-w-[210mm] rounded-xl border border-rose-200 bg-rose-50 p-6 text-[13px] text-rose-700">
            {error || 'Invoice not found.'}
          </div>
        ) : (
          <PlatformInvoiceDocument invoice={invoice} />
        )}
      </div>
    </div>
  );
};

export default PlatformInvoiceView;
