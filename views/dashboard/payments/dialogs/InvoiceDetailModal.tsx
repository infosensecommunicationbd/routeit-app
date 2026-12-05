import React from 'react';
import type { Invoice } from '../../../../data/mockDashboardData';
import { downloadCsv } from '../../../../utils/exportCsv';
import { formatMoney } from '../../../../utils/money';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import {
  IconReceipt,
  IconClose,
  IconDownload,
  IconPrinter,
  IconTrash,
  formatDate,
  getStatusColor,
  getStatusDot,
  getStatusLabel,
} from '../constants';

interface InvoiceDetailModalProps {
  selectedInvoice: Invoice | null;
  onClose: () => void;
  onDelete: () => void;
}

export const InvoiceDetailModal: React.FC<InvoiceDetailModalProps> = ({
  selectedInvoice,
  onClose,
  onDelete,
}) => {
  // Trash-icon delete waits for confirmation in the shared ConfirmDialog so a
  // stray click can't move the invoice to trash. Declared before the early
  // return to keep the hook order stable.
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  if (!selectedInvoice) return null;

  const currency = selectedInvoice.currency;
  // Foot the totals: prefer the server subtotal; fall back to summing line items
  // for legacy/mock rows that carry no `subtotal`.
  const subtotal =
    selectedInvoice.subtotal ?? selectedInvoice.items.reduce((s, item) => s + item.amount, 0);
  const shipping = selectedInvoice.shippingFee ?? 0;
  const total = selectedInvoice.amount;
  // Anything the total carries beyond subtotal + shipping (tax, discounts,
  // rounding). Rounded to cents so float noise doesn't surface a phantom row.
  const adjustments = Math.round((total - subtotal - shipping) * 100) / 100;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div
        className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal header with company branding */}
        <div className="bg-linear-to-r from-[#2548AB] to-[#3b6de0] rounded-t-2xl px-8 py-6">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-lg flex items-center justify-center">
                  <IconReceipt className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white">{selectedInvoice.invoiceNumber}</h2>
                  <p className="text-blue-200 text-[12px]">Routeit inc.</p>
                </div>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
            >
              <IconClose className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>

        {/* Invoice meta */}
        <div className="px-8 py-5 border-b border-gray-100">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-[11px] text-gray-500 tracking-wider font-medium">Issue date</p>
              <p className="text-[12px] font-semibold text-gray-900 mt-0.5">{formatDate(selectedInvoice.date)}</p>
            </div>
            <div>
              <p className="text-[11px] text-gray-500 tracking-wider font-medium">Due date</p>
              <p className="text-[12px] font-semibold text-gray-900 mt-0.5">{formatDate(selectedInvoice.dueDate)}</p>
            </div>
            <div>
              <p className="text-[11px] text-gray-500 tracking-wider font-medium">Status</p>
              <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full mt-0.5 ${getStatusColor(selectedInvoice.status)}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${getStatusDot(selectedInvoice.status)}`} />
                {getStatusLabel(selectedInvoice.status)}
              </span>
            </div>
            {selectedInvoice.paymentMethod && (
              <div>
                <p className="text-[11px] text-gray-500 tracking-wider font-medium">Payment method</p>
                <p className="text-[12px] font-semibold text-gray-900 mt-0.5">{selectedInvoice.paymentMethod}</p>
              </div>
            )}
          </div>
        </div>

        {/* Line items Table */}
        <div className="px-8 py-5">
          <h4 className="text-[11px] font-semibold text-gray-600 tracking-wider mb-3">Line items</h4>
          <div className="rounded-xl border border-gray-200 overflow-hidden">
            <div className="routeit-table-scroll">
              <table className="routeit-table min-w-[640px]">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-gray-500 tracking-wider">Description</th>
                    <th className="text-center px-4 py-3 text-[11px] font-semibold text-gray-500 tracking-wider">Qty</th>
                    <th className="text-right px-4 py-3 text-[11px] font-semibold text-gray-500 tracking-wider">Rate</th>
                    <th className="text-right px-4 py-3 text-[11px] font-semibold text-gray-500 tracking-wider">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {selectedInvoice.items.map((item, i) => (
                    <tr key={i} className="hover:bg-gray-50/50">
                      <td className="px-4 py-3 text-[12px] text-gray-900 break-words">{item.description}</td>
                      <td className="px-4 py-3 text-[12px] text-gray-500 text-center tabular-nums">{item.quantity}</td>
                      <td className="px-4 py-3 text-[12px] text-gray-500 text-right tabular-nums">{formatMoney(item.rate, currency)}</td>
                      <td className="px-4 py-3 text-[12px] font-semibold text-gray-900 text-right tabular-nums">{formatMoney(item.amount, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals */}
          <div className="mt-4 flex justify-end">
            <div className="w-64 space-y-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-gray-500">Subtotal</span>
                <span className="text-gray-700 font-medium tabular-nums">{formatMoney(subtotal, currency)}</span>
              </div>
              {shipping > 0 && (
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-gray-500">Shipping</span>
                  <span className="text-gray-700 font-medium tabular-nums">{formatMoney(shipping, currency)}</span>
                </div>
              )}
              {adjustments !== 0 && (
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-gray-500">Adjustments / tax</span>
                  <span className="text-gray-700 font-medium tabular-nums">{formatMoney(adjustments, currency)}</span>
                </div>
              )}
              <div className="border-t border-gray-200 pt-2 flex items-center justify-between">
                <span className="text-[12px] font-bold text-gray-900">Total due</span>
                <span className="text-lg font-bold text-gray-900 tabular-nums">{formatMoney(total, currency)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="px-8 py-5 bg-gray-50 border-t border-gray-100 rounded-b-2xl flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            onClick={() => {
              const headers = ['Description', 'Qty', 'Rate', 'Amount'];
              const rows = selectedInvoice.items.map(item => [item.description, item.quantity, item.rate, item.amount]);
              downloadCsv(headers, rows, `${selectedInvoice.invoiceNumber}.csv`);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-[12px] font-medium text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors shadow-sm flex-1 sm:flex-initial"
          >
            <IconDownload className="w-4 h-4" />
            Download CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-[12px] font-medium text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors shadow-sm flex-1 sm:flex-initial"
          >
            <IconPrinter className="w-4 h-4" />
            Print
          </button>
          <button
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-[12px] font-medium text-red-600 bg-white border border-red-200 rounded-xl hover:bg-red-50 transition-colors shadow-sm flex-1 sm:flex-initial sm:ml-auto"
          >
            <IconTrash className="w-4 h-4" />
            Delete invoice
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this invoice?"
        message={`Invoice "${selectedInvoice.invoiceNumber}" moves to trash.`}
        confirmLabel="Delete invoice"
        variant="danger"
        onConfirm={() => { setConfirmDelete(false); onDelete(); }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
};
