import React, { useEffect, useRef, useState } from 'react';
import type { Customer } from '../../../../data/mockDashboardData';
import type { CustomerType } from '../../../../services/customers';
import { downloadCsv } from '../../../../utils/exportCsv';
import { formatDate, formatRelativeDate, CUSTOMER_TYPE_META } from '../components/CustomerColumns';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';

interface BulkActionsBarProps {
  selectedCustomers: Customer[];
  clearSelection: () => void;
  /** Resolves `false` when the delete failed so the confirm dialog stays
   *  open and surfaces `deleteError`; any other value closes it. */
  onDelete?: () => Promise<boolean | void> | boolean | void;
  isDeleting?: boolean;
  /** Last bulk-delete error message, rendered inside the confirm dialog. */
  deleteError?: string | null;
  /** Clears `deleteError` — called when the dialog opens or is cancelled. */
  onClearDeleteError?: () => void;
  onPlaceOrder?: (customer: Customer) => void;
  /** Resolves `false` when every real update failed so the type menu stays
   *  open and surfaces an inline error; any other value closes it. */
  onChangeType?: (ids: string[], type: CustomerType) => Promise<boolean | void> | boolean | void;
  /** When true, the bar is being shown over a Trash list — only the
   *  destructive "Delete forever" action is available; the active-list
   *  actions (Place order / Send email / Send SMS / Change type / Export)
   *  are hidden. Matches the Orders / Print page Trash bar UX. */
  trashView?: boolean;
}

// Label + dot color come from the shared CUSTOMER_TYPE_META so this menu never
// drifts from the table badges / CustomersView type filters.
const TYPE_OPTIONS: { value: CustomerType; label: string; dot: string }[] =
  (['new', 'regular', 'vip'] as CustomerType[]).map((value) => ({
    value,
    label: CUSTOMER_TYPE_META[value].label,
    dot: CUSTOMER_TYPE_META[value].dotColor,
  }));

export const BulkActionsBar: React.FC<BulkActionsBarProps> = ({
  selectedCustomers,
  clearSelection,
  onDelete,
  isDeleting = false,
  deleteError = null,
  onClearDeleteError,
  onPlaceOrder,
  onChangeType,
  trashView = false,
}) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [typeMenuOpen, setTypeMenuOpen] = useState(false);
  const [isChangingType, setIsChangingType] = useState(false);
  const [changeTypeError, setChangeTypeError] = useState<string | null>(null);
  const typeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!typeMenuOpen) return;
    const handler = (e: MouseEvent) => {
      if (typeMenuRef.current && !typeMenuRef.current.contains(e.target as Node)) {
        setTypeMenuOpen(false);
        setChangeTypeError(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [typeMenuOpen]);

  const selectedCount = selectedCustomers.length;
  if (selectedCount === 0) return null;

  const handleConfirmDelete = async () => {
    if (!onDelete) return;
    const result = await onDelete();
    // Keep the dialog open on failure (onDelete resolves `false`) so the
    // surfaced error is readable and the user can retry.
    if (result !== false) setConfirmOpen(false);
  };

  const openConfirm = () => {
    onClearDeleteError?.();
    setConfirmOpen(true);
  };

  const cancelConfirm = () => {
    setConfirmOpen(false);
    onClearDeleteError?.();
  };

  const handleSendEmail = () => {
    const emails = selectedCustomers.map(c => c.email).filter(Boolean);
    if (emails.length === 0) return;
    window.location.href = `mailto:${emails.join(',')}`;
  };

  const handleSendSms = () => {
    const phones = selectedCustomers.map(c => c.phone).filter(Boolean);
    if (phones.length === 0) return;
    window.location.href = `sms:${phones.join(',')}`;
  };

  const handleExport = () => {
    const headers = ['Name', 'Email', 'Phone', 'Type', 'Status', 'Total orders', 'Total spent', 'Joined', 'Last order'];
    const rows = selectedCustomers.map(c => [
      c.name,
      c.email,
      c.phone,
      c.type,
      c.status,
      c.totalOrders,
      c.totalSpent.toFixed(2),
      formatDate(c.joinedDate),
      formatRelativeDate(c.lastOrderDate),
    ]);
    downloadCsv(headers, rows, `customers-export-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const handleChangeType = async (type: CustomerType) => {
    if (!onChangeType) return;
    setIsChangingType(true);
    setChangeTypeError(null);
    try {
      const result = await onChangeType(selectedCustomers.map(c => c.id), type);
      // A `false` result means every real update failed — keep the menu open
      // and surface the error inline (mirrors the bulk-delete error pattern)
      // instead of silently closing as if the change had succeeded.
      if (result === false) {
        setChangeTypeError('Could not update the selected customers. Please try again.');
        return;
      }
      setTypeMenuOpen(false);
    } catch {
      setChangeTypeError('Could not update the selected customers. Please try again.');
    } finally {
      setIsChangingType(false);
    }
  };

  const canPlaceOrder = selectedCount === 1 && !!onPlaceOrder;
  const emailCount = selectedCustomers.filter(c => c.email).length;
  const smsCount = selectedCustomers.filter(c => c.phone).length;

  return (
    <>
      <div className="bg-[#2548AB] text-white rounded-xl px-4 py-2.5 mb-4 flex items-center gap-3 flex-wrap shadow-lg">
        <span className="text-[12px] font-semibold">{selectedCount} customer{selectedCount !== 1 ? 's' : ''} selected</span>
        <div className="hidden sm:block w-px h-5 bg-white/20" />

        {!trashView && (
          <>
            <button
              onClick={() => canPlaceOrder && onPlaceOrder!(selectedCustomers[0])}
              disabled={!canPlaceOrder}
              title={selectedCount > 1 ? 'Select a single customer to place an order' : undefined}
              className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Place order
            </button>

            <button
              onClick={handleSendEmail}
              disabled={emailCount === 0}
              title={emailCount === 0 ? 'None of the selected customers have an email' : `Email ${emailCount} customer${emailCount !== 1 ? 's' : ''}`}
              className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Send email
            </button>

            <button
              onClick={handleSendSms}
              disabled={smsCount === 0}
              title={smsCount === 0 ? 'None of the selected customers have a phone' : `SMS ${smsCount} customer${smsCount !== 1 ? 's' : ''}`}
              className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Send SMS
            </button>

            <div className="relative" ref={typeMenuRef}>
              <button
                onClick={() => { setChangeTypeError(null); setTypeMenuOpen(v => !v); }}
                disabled={!onChangeType || isChangingType}
                className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
              >
                {isChangingType ? 'Updating…' : 'Change type'}
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
              </button>
              {typeMenuOpen && (
                <div className="absolute top-full left-0 mt-1 w-36 bg-white rounded-lg shadow-2xl border border-gray-100 overflow-hidden z-50">
                  {TYPE_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => handleChangeType(opt.value)}
                      disabled={isChangingType}
                      className="w-full px-3 py-2 text-[11px] text-left text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-2 disabled:opacity-50"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${opt.dot}`} />
                      {opt.label}
                    </button>
                  ))}
                  {changeTypeError && (
                    <p className="px-3 py-2 text-[11px] font-medium text-red-600 border-t border-gray-100">{changeTypeError}</p>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={handleExport}
              className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors"
            >
              Export
            </button>
          </>
        )}

        <button
          onClick={openConfirm}
          disabled={isDeleting}
          className="px-3 py-1 text-[11px] font-medium bg-rose-500/80 rounded-lg hover:bg-rose-500 transition-colors disabled:opacity-50"
        >
          {isDeleting ? (trashView ? 'Deleting…' : 'Archiving…') : trashView ? 'Delete forever' : 'Archive'}
        </button>

        <div className="flex-1" />
        <button
          onClick={clearSelection}
          className="rounded-lg border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/20"
        >
          Clear selection
        </button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        variant="danger"
        title={
          trashView
            ? `Permanently delete ${selectedCount} customer${selectedCount !== 1 ? 's' : ''}?`
            : `Archive ${selectedCount} customer${selectedCount !== 1 ? 's' : ''}?`
        }
        message={
          trashView
            ? 'This cannot be undone.'
            : `This archives ${selectedCount === 1 ? 'this customer' : 'these customers'} and disables their account${selectedCount === 1 ? '' : 's'}, so they can't sign in or place new orders. You can restore ${selectedCount === 1 ? 'it' : 'them'} anytime.`
        }
        confirmLabel={trashView ? 'Delete forever' : 'Archive'}
        error={deleteError}
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={cancelConfirm}
      />
    </>
  );
};
