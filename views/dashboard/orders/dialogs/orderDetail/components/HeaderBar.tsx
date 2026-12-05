import React, { useState } from 'react';
import ConfirmDialog from '../../../../../../components/common/ConfirmDialog';
import type { DummyOrder } from '../../../types';
import { DELIVERY_TYPE_LABELS } from '../../../constants';
import { formatMoney } from '../../../../../../utils/money';
import { StatusBadge } from '../../../components/StatusBadge';
import { StorePickupBadge } from '../../../components/StorePickupBadge';
import { isStorePickupOrder } from '../../../fulfillment';
import { canEditOrderContent } from '../../../../../../services/orderStatus';

interface HeaderBarProps {
  order: DummyOrder;
  currency: string;
  canPrintLabel: boolean;
  onClose: () => void;
  /** Open the full edit wizard for this order. */
  /* Omitted when the role cannot edit / create orders — hidden. */
  onEdit?: () => void;
  onDuplicate?: (order: DummyOrder) => void;
  /** Publish this draft (drafts only) — the one always-visible publish
   *  affordance on the details page; the right-rail draft card repeats it
   *  but that rail is hidden below the xl breakpoint. */
  onPublish?: () => void;
  onPrint: (order: DummyOrder) => void;
  onPrintLabel?: (order: DummyOrder) => void;
  /** Open the Add-support-ticket modal pre-filled with this order's info. */
  onSupport?: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  order,
  currency,
  canPrintLabel,
  onClose,
  onEdit,
  onDuplicate,
  onPublish,
  onPrint,
  onPrintLabel,
  onSupport,
}) => {
  // Duplicate immediately POSTs a brand-new order (see
  // OrderDetailPage.handleDuplicate), so a single stray click on an icon-only
  // button silently creates a real, dispatchable order the merchant then has to
  // hunt down and cancel. Gate it behind a confirm. The other header actions
  // (edit / print / close) don't mutate anything, so they stay one-click.
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);

  return (
    <>
    <div className="border-b border-gray-100 bg-white/95 px-5 lg:px-6 py-3.5 flex items-center justify-between shrink-0 shadow-sm">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-gray-400 transition-all hover:bg-gray-100 hover:text-gray-600"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-semibold text-gray-900" data-no-sentence-case="true">{order.orderNumber}</h2>
            <StatusBadge status={order.status} />
            {isStorePickupOrder(order) && <StorePickupBadge />}
          </div>
          {/* Subline shows delivery type + total. Creation date used to
           *  also live here, but the dedicated "Created" row in the
           *  Order information section below already stamps it — so
           *  the subline kept duplicating the same value. */}
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-[11px] text-gray-500">{DELIVERY_TYPE_LABELS[order.deliveryType] ?? order.deliveryType ?? '-'}</span>
            <span className="text-gray-300">&middot;</span>
            <span className="text-[11px] font-semibold text-gray-700">{formatMoney(order.total, currency)}</span>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {order.status === 'draft' && onPublish && (
          <button
            onClick={onPublish}
            className="px-3.5 py-2 text-[12px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f] transition-all shadow-sm"
          >
            Publish order
          </button>
        )}
        {/* Content edits stop once a driver has the parcel — see
            canEditOrderContent. Notes and tags stay editable below. */}
        {onEdit && canEditOrderContent(order.status) && (
          <button onClick={onEdit} className="p-2.5 text-[#2548AB] border border-[#2548AB]/20 rounded-lg hover:bg-[#2548AB]/5 transition-all" title="Edit" aria-label="Edit order">
            <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>
          </button>
        )}
        {onDuplicate && (
        <button onClick={() => setConfirmDuplicate(true)} className="p-2.5 text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition-all" title="Duplicate" aria-label="Duplicate order">
          <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
        </button>
        )}
        <button onClick={() => onPrint(order)} className="p-2.5 text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition-all" title="Print invoice" aria-label="Print invoice">
          <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
        </button>
        {canPrintLabel && onPrintLabel && (
          <button onClick={() => onPrintLabel(order)} className="p-2.5 text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition-all" title="Print shipping label" aria-label="Print shipping label">
            <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" /></svg>
          </button>
        )}
        {onSupport && (
          <button onClick={onSupport} className="p-2.5 text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition-all" title="Report issue" aria-label="Report issue with this order">
            {/* Same chat-bubble glyph as the sidebar Support nav item
                (DashboardLayout), so "support" reads as one icon everywhere. */}
            <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h8M8 14h5m-9 6l3.11-3.11a2 2 0 011.414-.586H19a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2h.586a2 2 0 011.414.586L10 20z" /></svg>
          </button>
        )}
        <div className="w-px h-6 bg-gray-200 mx-0.5" />
        <button onClick={() => { onClose(); }} aria-label="Close" className="p-2.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
    </div>

    <ConfirmDialog
      open={confirmDuplicate}
      title="Duplicate this order?"
      message={
        <>
          This immediately creates a new order copying the items, customer and
          delivery details from <span data-no-sentence-case="true" className="font-semibold">{order.orderNumber}</span>.
          The new order gets its own order number and is placed straight away.
          This order is not changed.
        </>
      }
      confirmLabel="Duplicate order"
      cancelLabel="Cancel"
      variant="primary"
      onConfirm={() => { setConfirmDuplicate(false); onDuplicate?.(order); }}
      onCancel={() => setConfirmDuplicate(false)}
    />
    </>
  );
};
