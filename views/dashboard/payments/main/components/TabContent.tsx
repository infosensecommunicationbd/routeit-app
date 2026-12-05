import React from 'react';
import type { Invoice } from '../../../../../data/mockDashboardData';
import InlineLoader from '../../../../../components/common/InlineLoader';
import EmptyState from '../../../../../components/common/EmptyState';
import { OverviewTab } from '../../components/OverviewTab';
import { InvoicesTab } from '../../components/InvoicesTab';
import { PaymentMethodsTab, type PaymentMethod as PaymentMethodVM } from '../../components/PaymentMethodsTab';
import { RefundsTab } from '../../components/RefundsTab';
import type { PaymentsTabId } from './TabNavigation';

interface RefundRow {
  id: string;
  orderId: string;
  amount: number;
  reason: string;
  status: string;
  requestedAt: Date;
}

interface TabContentProps {
  activeTab: PaymentsTabId;
  // Invoices
  invoices: Invoice[];
  invoicesLoading: boolean;
  invoicesError: string | null;
  setSelectedInvoice: React.Dispatch<React.SetStateAction<Invoice | null>>;
  // Overview totals
  totalPaid: number;
  setActiveTab: (id: PaymentsTabId) => void;
  // Payment methods
  paymentMethodsLoading: boolean;
  paymentMethodsError: string | null;
  paymentMethodRows: PaymentMethodVM[];
  showRemoveConfirm: string | null;
  onSetDefault: (id: string) => void;
  onRemoveMethod: (id: string) => void;
  onAddMethod: () => void;
  loadPaymentMethods: () => void;
  // Refunds
  refundsLoading: boolean;
  refundsError: string | null;
  refundRows: RefundRow[];
  loadRefunds: () => void;
}

export const TabContent: React.FC<TabContentProps> = ({
  activeTab,
  invoices,
  invoicesLoading,
  invoicesError,
  setSelectedInvoice,
  totalPaid,
  setActiveTab,
  paymentMethodsLoading,
  paymentMethodsError,
  paymentMethodRows,
  showRemoveConfirm,
  onSetDefault,
  onRemoveMethod,
  onAddMethod,
  loadPaymentMethods,
  refundsLoading,
  refundsError,
  refundRows,
  loadRefunds,
}) => {
  return (
    <div>
      {activeTab === 'overview' && (
        invoicesLoading ? (
          <InlineLoader message="Loading payments overview…" />
        ) : invoicesError ? (
          <EmptyState
            message="We couldn't load your invoices"
            hint={invoicesError}
          />
        ) : (
          <OverviewTab
            invoices={invoices}
            totalPaid={totalPaid}
            setActiveTab={setActiveTab}
            setSelectedInvoice={setSelectedInvoice}
          />
        )
      )}
      {activeTab === 'invoices' && (
        invoicesLoading ? (
          <InlineLoader message="Loading invoices…" />
        ) : invoicesError ? (
          <EmptyState
            message="We couldn't load your invoices"
            hint={invoicesError}
          />
        ) : invoices.length === 0 ? (
          <EmptyState
            message="No invoices yet"
            hint="Invoices will appear here as soon as orders are completed or you create one manually."
          />
        ) : (
          <InvoicesTab
            invoices={invoices}
            setSelectedInvoice={setSelectedInvoice}
          />
        )
      )}
      {activeTab === 'methods' && (
        paymentMethodsLoading ? (
          <InlineLoader message="Loading payment methods…" />
        ) : paymentMethodsError ? (
          <EmptyState
            message="We couldn't load your payment methods"
            hint={paymentMethodsError}
          />
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-end">
              <button
                onClick={() => void loadPaymentMethods()}
                className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-medium text-gray-600 hover:bg-gray-50 transition-colors"
              >
                Refresh
              </button>
            </div>
            <PaymentMethodsTab
              paymentMethods={paymentMethodRows}
              showRemoveConfirm={showRemoveConfirm}
              onSetDefault={onSetDefault}
              onRemoveMethod={onRemoveMethod}
              onAddMethod={onAddMethod}
            />
          </div>
        )
      )}
      {activeTab === 'refunds' && (
        refundsLoading ? (
          <InlineLoader message="Loading refunds…" />
        ) : refundsError ? (
          <EmptyState
            message="We couldn't load your refunds"
            hint={refundsError}
          />
        ) : refundRows.length === 0 ? (
          <div className="space-y-4">
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => void loadRefunds()}
                className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-medium text-gray-600 hover:bg-gray-50 transition-colors"
              >
                Refresh
              </button>
            </div>
            <EmptyState
              message="No refunds yet"
              hint="Approved or pending refund requests will appear here."
            />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-end">
              <button
                onClick={() => void loadRefunds()}
                className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-medium text-gray-600 hover:bg-gray-50 transition-colors"
              >
                Refresh
              </button>
            </div>
            <RefundsTab
              localRefunds={refundRows}
            />
          </div>
        )
      )}
    </div>
  );
};
