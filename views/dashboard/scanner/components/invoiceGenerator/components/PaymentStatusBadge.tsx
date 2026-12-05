import React from 'react';
import type { InvoicePaymentStatus } from '../../../../../../services/invoices';

/** Paid / Due / Cancelled pill for the invoices table. The status itself is derived by the API. */
const STYLES: Record<InvoicePaymentStatus, { label: string; className: string }> = {
  paid: { label: 'Paid', className: 'bg-emerald-50 text-emerald-700' },
  due: { label: 'Due', className: 'bg-amber-50 text-amber-700' },
  cancelled: { label: 'Cancelled', className: 'bg-gray-100 text-gray-500' },
};

const PaymentStatusBadge: React.FC<{ status?: InvoicePaymentStatus }> = ({ status }) => {
  const style = STYLES[status ?? 'due'];
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${style.className}`}>
      {style.label}
    </span>
  );
};

export default PaymentStatusBadge;
